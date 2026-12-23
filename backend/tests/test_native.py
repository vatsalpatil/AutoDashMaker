"""Rust module + Rust-backed libraries behave exactly like the Python code they replace.
Run: backend/.venv/Scripts/python.exe tests/test_native.py"""
from helpers import isolated
isolated()

import json
import os
import tempfile
import zipfile
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import duckdb
from fastapi.encoders import jsonable_encoder

from app.connectors.files import FileConnector
from app.core import fastjson, native
from app.core.config import settings

records = [
    {"id": 1, "user": {"name": "Zoë", "geo": {"lat": 18.5}}, "tags": ["a", "b"], "empty": {}, "none": None, "ok": True},
    {"user": {"name": "B"}, "id": 2, "tags": []},
]
expected = [native.flatten(r, "_") for r in records]
got = [json.loads(line) for line in native.flat_ndjson(records, "_").splitlines()]
assert got == expected, got
assert [list(r) for r in got] == [list(r) for r in expected], "column order must match"
assert list(expected[0]) == ["id", "user_name", "user_geo_lat", "tags", "empty", "none", "ok"]
assert native.flat_ndjson([{"big": 2 ** 70}], ".").strip() == b'{"big": 1180591620717411303424}', "huge ints use the Python path"
if not native.AVAILABLE:
    print("note: dashtor_native not built, only the Python path was checked")

# fast replies carry the same JSON as FastAPI's own encoder
row = {"d": date(2024, 1, 2), "t": datetime(2024, 1, 2, 3, 4, 5, 600000), "z": datetime(2024, 1, 2, tzinfo=timezone.utc),
       "money": Decimal("12.50"), "whole": Decimal("7"), "span": timedelta(seconds=90), "raw": b"hi", "map": {1: "x"}, "f": 1.5}
for payload in ({"rows": (row,)}, {"rows": [{"huge": 2 ** 70}]}):
    assert json.loads(fastjson.respond(payload).body) == json.loads(json.dumps(jsonable_encoder(payload)))


# spreadsheet formats only calamine reads (a minimal .ods built by hand), and the extensions the upload box accepts
def ods(path: str) -> None:
    cell = lambda v: (f'<table:table-cell office:value-type="float" office:value="{v}"/>' if isinstance(v, int)
                      else f'<table:table-cell office:value-type="string"><text:p>{v}</text:p></table:table-cell>')
    body = "".join(f"<table:table-row>{''.join(map(cell, r))}</table:table-row>" for r in [["city", "n"], ["Pune", 3], ["Surat", 4]])
    ns = " ".join(f'xmlns:{k}="urn:oasis:names:tc:opendocument:xmlns:{k}:1.0"' for k in ("office", "table", "text"))
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("mimetype", "application/vnd.oasis.opendocument.spreadsheet")
        z.writestr("content.xml", f'<office:document-content {ns}><office:body><office:spreadsheet>'
                                  f'<table:table table:name="S">{body}</table:table></office:spreadsheet></office:body></office:document-content>')
        z.writestr("META-INF/manifest.xml", '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>')


folder = tempfile.mkdtemp()
settings.upload_dir = folder
files = {"a.ods": None, "b.jsonl": '{"city":"Pune","n":3}\n{"city":"Surat","n":4}\n', "c.txt": "city,n\nPune,3\nSurat,4\n"}
con = duckdb.connect()
for name, text in files.items():
    path = os.path.join(folder, name)
    if text is None:
        ods(path)
    else:
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    out = FileConnector({"path": path}).ingest(name, "t", con)
    assert out["row_count"] == 2 and [c["name"] for c in out["columns"]] == ["city", "n"], (name, out)
    assert con.execute("SELECT sum(n) FROM t").fetchone()[0] == 7, name
print("test_native OK")

# the @fast_json routes still parse their bodies and reply over real HTTP
from fastapi.testclient import TestClient

from Main import app

with TestClient(app) as http:
    r = http.post("/api/queries/run", json={"sql": "SELECT 1.50::DECIMAL(5,2) AS m, DATE '2024-01-02' AS d", "save": False})
    assert r.status_code == 200 and r.json()["rows"] == [{"m": 1.5, "d": "2024-01-02"}], r.text
    r = http.post("/api/queries/run-cell", json={"cells": [{"name": "one", "sql": "SELECT 1 AS n"}], "index": 0})
    assert r.status_code == 200 and r.json()["rows"] == [{"n": 1}] and r.json()["chained"] is False, r.text
    ds = http.post("/api/studio/records-to-dataset", json={"name": "nested", "records": [{"a": {"b": 1}, "t": [1]}]})
    assert ds.status_code == 200, ds.text
    r = http.get(f"/api/datasets/{ds.json()['id']}/preview")
    assert r.status_code == 200 and r.json()["rows"] == [{"a_b": 1, "t": "[1]"}], r.text
print("test_native HTTP OK")
