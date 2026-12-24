"""Rows fetched over an HTTP API -> a DuckDB table, via a temporary NDJSON file (memory stays low for big tables)."""
from __future__ import annotations

import json
import tempfile
from pathlib import Path
from typing import Any, Iterable

from .base import ConnectorError


def _lit(text: str) -> str:
    return "'" + text.replace("'", "''") + "'"


def ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def load_rows(con, table: str, rows: Iterable[dict[str, Any]], types: list[tuple[str, str]] | None = None) -> dict[str, Any]:
    """Create `table` from row dicts and return the ingest result. `types` = [(column, DuckDB type)] casts text values
    (a value that does not fit becomes NULL); without it DuckDB infers the types from all rows."""
    tmp = tempfile.NamedTemporaryFile("w", suffix=".ndjson", delete=False, encoding="utf-8")
    path = Path(tmp.name)
    try:
        written = 0
        with tmp:
            for row in rows:
                tmp.write(json.dumps(row, default=str) + "\n")
                written += 1
        source = f"read_json({_lit(path.as_posix())}, format='newline_delimited'"
        if types:
            if written:
                cols = ", ".join(f"{_lit(n)}: 'VARCHAR'" for n, _ in types)
                select = ", ".join(f"TRY_CAST({ident(n)} AS {t}) AS {ident(n)}" for n, t in types)
                con.execute(f"CREATE OR REPLACE TABLE {table} AS SELECT {select} FROM {source}, columns={{{cols}}})")
            else:
                con.execute(f"CREATE OR REPLACE TABLE {table} ({', '.join(f'{ident(n)} {t}' for n, t in types)})")
        elif written:
            con.execute(f"CREATE OR REPLACE TABLE {table} AS SELECT * FROM {source}, sample_size=-1, maximum_object_size=33554432)")
        else:
            raise ConnectorError("the table is empty, so there are no columns to import")
    finally:
        path.unlink(missing_ok=True)
    info = con.execute(f"PRAGMA table_info('{table}')").fetchall()
    count = con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
    return {"row_count": count, "columns": [{"name": r[1], "dtype": r[2]} for r in info]}
