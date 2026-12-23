"""File connector: CSV / Excel / Parquet / JSON, read via DuckDB."""
from __future__ import annotations

from pathlib import Path
from typing import Any

from .base import DataConnector, ConnectorError
from ..core.netguard import NetworkBlocked, confine_path


class FileConnector(DataConnector):
    READERS = {
        ".csv": "read_csv_auto('{path}')",
        ".tsv": "read_csv_auto('{path}', delim='\\t')",
        ".parquet": "read_parquet('{path}')",
        ".json": "read_json_auto('{path}')",
        ".ndjson": "read_json_auto('{path}')",
        ".xlsx": "read_xlsx('{path}')",
        ".txt": "read_csv_auto('{path}')",
        ".jsonl": "read_json_auto('{path}')",
    }
    # spreadsheet formats DuckDB cannot read; loaded with calamine (Rust, via fastexcel)
    CALAMINE = (".xls", ".xlsb", ".ods")

    def _reader(self, path: Path) -> str:
        ext = path.suffix.lower()
        if ext not in self.READERS:
            raise ConnectorError(f"Unsupported file type: {ext}")
        return self.READERS[ext].format(path=str(path).replace("\\", "/"))

    def _path(self) -> Path:
        try:
            return confine_path(self.config["path"])
        except NetworkBlocked as e:
            raise ConnectorError(str(e)) from e

    def test_connection(self) -> dict[str, Any]:
        p = self._path()
        ok = p.exists()
        return {"ok": ok, "detail": f"{p.name} found" if ok else f"{p.name} is not stored any more"}   # never show server paths

    def discover(self) -> list[dict[str, Any]]:
        p = self._path()
        return [{"name": p.stem, "kind": p.suffix.lstrip(".").lower()}] if p.exists() else []

    def _load_calamine(self, path: Path, target_table: str, con) -> None:
        """First sheet, header row first (same as .xlsx)."""
        import polars as pl
        try:
            sheet = pl.read_excel(path, engine="calamine")
        except Exception as e:
            raise ConnectorError(f"Could not read {path.name}: {str(e)[:200]}") from e
        con.register("_sheet", sheet)
        try:
            con.execute(f"CREATE OR REPLACE TABLE {target_table} AS SELECT * FROM _sheet")
        finally:
            con.unregister("_sheet")

    def ingest(self, name: str, target_table: str, analytics_con) -> dict[str, Any]:
        path = self._path()
        if not path.exists():
            raise ConnectorError(f"{path.name} is not stored any more: Dashtor keeps the imported data, not the uploaded "
                                 "original. To update this dataset, upload the new version of the file.")
        if path.suffix.lower() in self.CALAMINE:
            self._load_calamine(path, target_table, analytics_con)
        else:
            analytics_con.execute(f"CREATE OR REPLACE TABLE {target_table} AS SELECT * FROM {self._reader(path)}")
        info = analytics_con.execute(f"PRAGMA table_info('{target_table}')").fetchall()
        count = analytics_con.execute(f"SELECT COUNT(*) FROM {target_table}").fetchone()[0]
        return {
            "row_count": count,
            "columns": [{"name": r[1], "dtype": r[2]} for r in info],
        }
