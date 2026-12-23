"""A failed import leaves no stray source or file behind. Run: backend/.venv/Scripts/python.exe tests/test_import_cleanup.py"""
from helpers import isolated
isolated()

from fastapi.testclient import TestClient

from Main import app
from app.connectors.base import ConnectorError
from app.core import tenant
from app.core.store import store
from app.services import quota


def left_behind() -> tuple[int, int]:
    folder = tenant.upload_dir()
    return len(store.list("datasources")), len(list(folder.glob("*"))) if folder.is_dir() else 0


with TestClient(app) as http:
    before = left_behind()
    r = http.post("/api/datasets/upload", files={"file": ("broken.xls", b"not a spreadsheet")})
    assert r.status_code >= 400, r.text
    assert left_behind()[0] == before[0], "upload left a source"

    real = quota.check_dataset_count
    quota.check_dataset_count = lambda: (_ for _ in ()).throw(ConnectorError("Dataset limit reached"))
    before = left_behind()
    r = http.post("/api/studio/records-to-dataset", json={"name": "x", "records": [{"a": 1}]})
    quota.check_dataset_count = real
    assert r.status_code == 400 and left_behind() == before, (r.text, before, left_behind())
print("test_import_cleanup OK")
