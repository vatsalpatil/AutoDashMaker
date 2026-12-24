"""Business apps (payments, CRM, shop, developer): each list the app offers is a table (specs: app_specs.py).

Pages are streamed into the import one at a time, so a large account does not sit in memory."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Iterator
from urllib.parse import urlsplit

from ..core.config import settings
from ..core.native import flatten
from ..core.netguard import safe_client
from .app_specs import APPS, Table, tables_for
from .base import ConnectorError, DataConnector, http_retry
from .tabular import load_rows

PAGE = 100
MAX_PAGES = 10_000   # a million records


class AppConnector(DataConnector):
    def __init__(self, app: str, config: dict[str, Any]):
        super().__init__(config)
        self.app = APPS[app]

    def _get(self, client, url: str, params: dict | None) -> tuple[Any, str | None]:
        resp = http_retry(lambda: client.get(url, params=params, **self.app.auth(self.config)))
        if resp.status_code >= 300:
            raise ConnectorError(f"{self.app.label} said {resp.status_code}: {resp.text[:250]}")
        try:
            return resp.json(), (resp.links.get("next") or {}).get("url")
        except ValueError as e:
            raise ConnectorError(f"{self.app.label} did not answer with JSON") from e

    def _records(self, client, table: Table, size: int = 0) -> Iterator[dict]:
        base = self.app.base(self.config)
        url = base + table.path.format(repo=self.config.get("repo", "").strip().strip("/"))
        pager, params, size = self.app.pager, dict(table.params), size or PAGE
        if pager == "skip":
            params.update(count=size, skip=0)
        elif pager in ("after_id", "after_cursor"):
            params["limit"] = size
        else:
            params["per_page"] = size
        if pager == "page":
            params["page"] = 1
        for _ in range(MAX_PAGES):
            data, link = self._get(client, url, params)
            rows = data if table.records is None else (data or {}).get(table.records)
            if not isinstance(rows, list):
                raise ConnectorError(f"unexpected reply from {self.app.label}: no list of records")
            yield from rows
            if not rows:
                return
            if pager == "skip":
                if len(rows) < size:
                    return
                params["skip"] += len(rows)
            elif pager == "page":
                if len(rows) < size:
                    return
                params["page"] += 1
            elif pager == "after_id":
                if not data.get("has_more"):
                    return
                params["starting_after"] = rows[-1]["id"]
            elif pager == "after_cursor":
                cursor = ((data.get("paging") or {}).get("next") or {}).get("after")
                if not cursor:
                    return
                params["after"] = cursor
            else:   # link header
                if not link:
                    return
                if urlsplit(link)[:2] != urlsplit(base)[:2]:   # never send the key to another host
                    raise ConnectorError("the next page points to another host; stopped")
                url, params = link, None
        raise ConnectorError(f"more than {MAX_PAGES} pages; this table is too large to copy")

    def _row(self, record: dict) -> dict:
        if self.app.lift and isinstance(record.get(self.app.lift), dict):
            record = {**{k: v for k, v in record.items() if k != self.app.lift}, **record[self.app.lift]}
        row = flatten(record, "_")
        for key in self.app.epoch:
            if isinstance(row.get(key), int):
                row[key] = datetime.fromtimestamp(row[key], timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        for key in self.app.numeric:
            try:
                row[key] = float(row[key]) if row.get(key) not in (None, "") else None
            except (KeyError, ValueError):
                pass
        return row

    def test_connection(self) -> dict[str, Any]:
        try:
            with safe_client(timeout=30) as client:
                next(self._records(client, self.app.tables[self.app.check], size=1), None)
            return {"ok": True, "detail": f"connected to {self.app.label}"}
        except Exception as e:
            return {"ok": False, "detail": str(ConnectorError(e))}

    def discover(self) -> list[dict[str, Any]]:
        return [{"name": name, "kind": "table"} for name in tables_for(self.app, self.config)]

    def ingest(self, name: str, target_table: str, analytics_con) -> dict[str, Any]:
        table = tables_for(self.app, self.config).get(name)
        if not table:
            raise ConnectorError(f"{self.app.label} has no table '{name}' here")
        # hosted accounts have a row limit: read one past it so the quota check rejects instead of truncating
        cap = settings.max_rows_per_dataset + 1 if settings.auth_enabled else None
        try:
            with safe_client(timeout=60) as client:
                def rows():
                    for i, record in enumerate(self._records(client, table)):
                        if cap and i >= cap:
                            return
                        yield self._row(record)
                return load_rows(analytics_con, target_table, rows())
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e
