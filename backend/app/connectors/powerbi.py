"""Power BI connector: semantic models in a workspace, read with DAX through the Power BI REST API.

Sign-in is a service principal (tenant ID + client ID + secret) or a pasted access token. The API returns at most
100,000 rows / 1,000,000 values per query; a bigger table is refused instead of being imported cut short.
"""
from __future__ import annotations

import re
from typing import Any
from urllib.parse import quote

from ..core.netguard import safe_client
from .base import ConnectorError, DataConnector, http_retry
from .tabular import load_rows

API = "https://api.powerbi.com/v1.0/myorg"
MAX_ROWS, MAX_VALUES = 100_000, 1_000_000
_MODEL_CAP = 25
_INTERNAL = ("LocalDateTable_", "DateTableTemplate_")


class PowerBIConnector(DataConnector):
    def _token(self, client) -> str:
        c = self.config
        if c.get("access_token"):
            return str(c["access_token"]).strip().removeprefix("Bearer ").strip()
        tenant_id = str(c.get("tenant_id", "")).strip()
        if not (re.fullmatch(r"[A-Za-z0-9.-]+", tenant_id) and c.get("client_id") and c.get("client_secret")):
            raise ConnectorError("enter a tenant ID, client ID and client secret (or paste an access token)")
        resp = http_retry(lambda: client.post(
            f"https://login.microsoftonline.com/{tenant_id}/oauth2/v2.0/token",
            data={"grant_type": "client_credentials", "client_id": c["client_id"], "client_secret": c["client_secret"],
                  "scope": "https://analysis.windows.net/powerbi/api/.default"}))
        if resp.status_code >= 400:
            raise ConnectorError(f"Microsoft sign-in failed: {resp.json().get('error_description', resp.text)[:250]}")
        return resp.json()["access_token"]

    def _base(self) -> str:
        workspace = str(self.config.get("workspace_id") or "").strip()
        return f"{API}/groups/{quote(workspace, safe='')}" if workspace else API

    def _api(self, client, token: str, method: str, path: str, **kwargs) -> dict:
        resp = http_retry(lambda: client.request(method, self._base() + path,
                                                 headers={"Authorization": f"Bearer {token}"}, **kwargs))
        if resp.status_code >= 400:
            hint = {401: "sign-in rejected or expired", 403: "no access to this workspace or model",
                    404: "not found (check the workspace ID)"}.get(resp.status_code, resp.text[:250])
            raise ConnectorError(f"Power BI said {resp.status_code}: {hint}")
        return resp.json()

    def _dax(self, client, token: str, model_id: str, query: str) -> list[dict]:
        out = self._api(client, token, "POST", f"/datasets/{quote(model_id, safe='')}/executeQueries",
                        json={"queries": [{"query": query}], "serializerSettings": {"includeNulls": True}})
        result = (out.get("results") or [{}])[0]
        error = result.get("error") or out.get("error")
        if error:
            raise ConnectorError(f"Power BI query failed: {str(error.get('message') or error.get('code'))[:250]}")
        return (result.get("tables") or [{}])[0].get("rows") or []

    def _models(self, client, token: str) -> list[dict]:
        return self._api(client, token, "GET", "/datasets").get("value") or []

    def test_connection(self) -> dict[str, Any]:
        try:
            with safe_client(timeout=60) as client:
                count = len(self._models(client, self._token(client)))
            return {"ok": True, "detail": f"connected: {count} semantic model{'' if count == 1 else 's'}"}
        except Exception as e:
            return {"ok": False, "detail": str(ConnectorError(e))}

    def discover(self) -> list[dict[str, Any]]:
        try:
            with safe_client(timeout=60) as client:
                token = self._token(client)
                items: list[dict[str, Any]] = []
                failure: ConnectorError | None = None
                for model in self._models(client, token)[:_MODEL_CAP]:
                    try:
                        stats = self._dax(client, token, model["id"], "EVALUATE COLUMNSTATISTICS()")
                    except ConnectorError as e:   # e.g. a push dataset, or no Build permission on this one
                        failure = e
                        continue
                    for table in dict.fromkeys(r.get("[Table Name]") for r in stats):
                        if table and not table.startswith(_INTERNAL):
                            items.append({"name": f"{model['name']}/{table}", "kind": "table"})
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e
        if failure and not items:
            raise failure
        return items

    def ingest(self, name: str, target_table: str, analytics_con) -> dict[str, Any]:
        try:
            with safe_client(timeout=300) as client:
                token = self._token(client)
                match = next((m for m in self._models(client, token) if name.startswith(m["name"] + "/")), None)
                if not match:
                    raise ConnectorError(f"no semantic model in this workspace matches '{name}'")
                table = name[len(match["name"]) + 1:].replace("'", "''")
                raw = self._dax(client, token, match["id"], f"EVALUATE '{table}'")
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e
        if raw and len(raw) >= min(MAX_ROWS, MAX_VALUES // len(raw[0])):
            raise ConnectorError(f"'{name}' is bigger than the Power BI API can return ({len(raw):,} rows came back). "
                                 "Export it to Excel/CSV from Power BI, or connect to the database behind the model.")
        # keys arrive as Table[Column]
        rows = ({k[k.find("[") + 1:-1] if k.endswith("]") else k: v for k, v in r.items()} for r in raw)
        return load_rows(analytics_con, target_table, rows)
