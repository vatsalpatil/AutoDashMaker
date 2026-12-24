"""How fast, and with how much Python memory, API rows become a DuckDB table.

    backend/.venv/Scripts/python.exe Scripts/bench_ingest.py [rows]

Compares writing the temp NDJSON file with json vs orjson vs the Rust flattener, and holding every page in a list
vs streaming pages. Synthetic data, nothing outside the temp folder is touched."""
from __future__ import annotations

import json
import sys
import tempfile
import time
import tracemalloc
from pathlib import Path

import duckdb
import orjson

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.core.native import flat_ndjson  # noqa: E402

PAGE = 1000


def pages(total: int):
    for start in range(0, total, PAGE):
        yield [{"id": i, "status": "paid", "amount": i % 997 + 0.5, "email": f"c{i}@example.com",
                "created": "2026-12-01T10:00:00Z", "customer": {"city": "Pune", "tags": ["a", "b"]}}
               for i in range(start, min(start + PAGE, total))]


def run(label: str, write, total: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "rows.ndjson"
        tracemalloc.start()
        t0 = time.perf_counter()
        with path.open("wb") as f:
            write(f, total)
        wrote = time.perf_counter() - t0
        peak = tracemalloc.get_traced_memory()[1] / 1e6
        tracemalloc.stop()
        duckdb.connect().execute(f"CREATE TABLE t AS SELECT * FROM read_json_auto('{path.as_posix()}')")
        total_s = time.perf_counter() - t0
    print(f"{label:34} write {wrote * 1000:7.0f} ms   total {total_s * 1000:7.0f} ms   peak Python memory {peak:6.0f} MB")


def all_in_memory(f, total):
    rows = [r for page in pages(total) for r in page]
    f.write(flat_ndjson(rows, "_"))


def streamed_json(f, total):
    for page in pages(total):
        for row in page:
            f.write((json.dumps(row, default=str) + "\n").encode())


def streamed_orjson(f, total):
    for page in pages(total):
        for row in page:
            f.write(orjson.dumps(row, default=str, option=orjson.OPT_APPEND_NEWLINE))


def streamed_rust(f, total):
    for page in pages(total):
        f.write(flat_ndjson(page, "_"))


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 200_000
    print(f"{n:,} rows (times include generating the rows)")
    run("all pages in memory + Rust flatten", all_in_memory, n)
    run("streamed + json", streamed_json, n)
    run("streamed + orjson (tabular.py)", streamed_orjson, n)
    run("streamed + Rust flatten per page", streamed_rust, n)
