"""Databricks connector over the SQL Statement Execution REST API (a SQL warehouse + an access token; no driver needed)."""
from __future__ import annotations

import re
import time
from typing import Any, Iterator

from ..core.config import settings
from ..core.netguard import safe_client
from .base import ConnectorError, DataConnector, http_retry
from .tabular import load_rows

_TYPES = {"BYTE": "BIGINT", "SHORT": "BIGINT", "INT": "BIGINT", "LONG": "BIGINT", "FLOAT": "DOUBLE", "DOUBLE": "DOUBLE",
          "BOOLEAN": "BOOLEAN", "DATE": "DATE", "TIMESTAMP": "TIMESTAMP"}
_LIST_CAP = 5000
_WAIT_SECONDS = 900


def _q(name: str) -> str:
    return "`" + name.replace("`", "``") + "`"


def _duck_type(col: dict) -> str:
    if col.get("type_name") == "DECIMAL":
        m = re.match(r"(?i)decimal\((\d+),\s*(\d+)\)", col.get("type_text", ""))
        return f"DECIMAL({m[1]},{m[2]})" if m else "DOUBLE"
    return _TYPES.get(col.get("type_name", ""), "VARCHAR")   # strings, and nested types as their JSON text


class DatabricksConnector(DataConnector):
    def _host(self) -> str:
        host = re.sub(r"^https?://", "", str(self.config.get("host", "")).strip()).split("/")[0]
        if not host:
            raise ConnectorError("enter the workspace hostname, e.g. adb-123.4.azuredatabricks.net")
        return host

    def _warehouse(self) -> str:
        """A warehouse id, or the whole 'HTTP path' (/sql/1.0/warehouses/<id>) copied from Databricks."""
        value = str(self.config.get("warehouse_id") or "").strip().rstrip("/").split("/")[-1]
        if not value:
            raise ConnectorError("enter the SQL warehouse ID or its HTTP path")
        return value

    def _api(self, client, method: str, url: str, **kwargs) -> dict:
        headers = {"Authorization": f"Bearer {self.config.get('token', '')}"}
        resp = http_retry(lambda: client.request(method, f"https://{self._host()}{url}", headers=headers, **kwargs))
        if resp.status_code >= 400:
            try:
                detail = resp.json().get("message") or resp.text
            except ValueError:
                detail = resp.text
            raise ConnectorError(f"Databricks said {resp.status_code}: {detail[:300]}")
        return resp.json()

    def _run(self, client, statement: str, row_limit: int | None = None) -> tuple[list[dict], Iterator[list]]:
        """Execute one statement; returns (column descriptions, row iterator). Big results arrive as download links."""
        body: dict[str, Any] = {"warehouse_id": self._warehouse(), "statement": statement, "wait_timeout": "30s",
                                "on_wait_timeout": "CONTINUE", "disposition": "EXTERNAL_LINKS", "format": "JSON_ARRAY"}
        if row_limit:
            body["row_limit"] = row_limit
        out = self._api(client, "POST", "/api/2.0/sql/statements", json=body)
        deadline = time.monotonic() + _WAIT_SECONDS
        while out.get("status", {}).get("state") in ("PENDING", "RUNNING"):
            if time.monotonic() > deadline:
                raise ConnectorError("the Databricks query took too long and was abandoned")
            time.sleep(1)
            out = self._api(client, "GET", f"/api/2.0/sql/statements/{out['statement_id']}")
        status = out.get("status", {})
        if status.get("state") != "SUCCEEDED":
            raise ConnectorError((status.get("error") or {}).get("message") or f"query {status.get('state', 'failed').lower()}")
        columns = out.get("manifest", {}).get("schema", {}).get("columns", [])
        return columns, self._rows(client, out.get("result") or {})

    def _rows(self, client, chunk: dict) -> Iterator[list]:
        while chunk:
            nxt = chunk.get("next_chunk_internal_link")
            yield from chunk.get("data_array") or []
            for link in chunk.get("external_links") or []:
                # pre-signed storage URL: the access token must NOT be sent along
                resp = http_retry(lambda: client.get(link["external_link"], headers=link.get("http_headers") or {}))
                if resp.status_code >= 400:
                    raise ConnectorError(f"downloading the result failed ({resp.status_code})")
                yield from resp.json()
                nxt = link.get("next_chunk_internal_link") or nxt
            chunk = self._api(client, "GET", nxt) if nxt else {}

    def _query(self, statement: str) -> list[list]:
        with safe_client(timeout=120) as client:
            return list(self._run(client, statement, _LIST_CAP)[1])

    def test_connection(self) -> dict[str, Any]:
        try:
            self._query("SELECT 1")
            return {"ok": True, "detail": "connected"}
        except Exception as e:
            return {"ok": False, "detail": str(ConnectorError(e))}

    def discover(self) -> list[dict[str, Any]]:
        catalog = str(self.config.get("catalog") or "").strip()
        schema = str(self.config.get("schema") or "").strip()
        try:
            if catalog == "hive_metastore":   # the legacy metastore has no information_schema
                schema = schema or "default"
                found = [(catalog, schema, r[1]) for r in self._query(f"SHOW TABLES IN hive_metastore.{_q(schema)}")]
            else:
                where = "table_schema <> 'information_schema'"
                if schema:
                    where += " AND table_schema = '" + schema.replace("\\", "\\\\").replace("'", "\\'") + "'"
                source = f"{_q(catalog)}.information_schema.tables" if catalog else "system.information_schema.tables"
                found = self._query(f"SELECT table_catalog, table_schema, table_name FROM {source} WHERE {where} "
                                    f"ORDER BY 1, 2, 3 LIMIT {_LIST_CAP}")
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e
        return [{"name": f"{c}.{s}.{t}", "kind": "table"} for c, s, t in found]

    def ingest(self, name: str, target_table: str, analytics_con) -> dict[str, Any]:
        parts = name.split(".")
        if len(parts) != 3:
            raise ConnectorError("table names look like catalog.schema.table")
        # hosted accounts have a row limit: fetch one more than it, so the quota check rejects instead of truncating
        limit = settings.max_rows_per_dataset + 1 if settings.auth_enabled else None
        try:
            with safe_client(timeout=300) as client:
                columns, rows = self._run(client, f"SELECT * FROM {'.'.join(map(_q, parts))}", limit)
                names = [c["name"] for c in columns]
                return load_rows(analytics_con, target_table, (dict(zip(names, r)) for r in rows),
                                 [(c["name"], _duck_type(c)) for c in columns])
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e
