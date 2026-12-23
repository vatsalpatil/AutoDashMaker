"""Incoming webhooks: secret never stored, rows append to one dataset, bad bodies and deleted datasets are refused."""
from helpers import isolated
isolated()

from fastapi.testclient import TestClient

from Main import app
from app.core.store import store

with TestClient(app) as c:
    h = c.post("/api/webhooks", json={"name": "orders in"}).json()
    token = h["path"].rsplit("/", 1)[1]
    assert token not in str(c.get("/api/webhooks").json()) and token not in str(store.list("hooks"))
    r = c.post(h["path"], json={"id": 1, "who": {"city": "Pune"}})
    assert r.status_code == 200 and r.json()["total_rows"] == 1, r.text
    r = c.post(h["path"], json=[{"id": 2}, {"id": 3, "extra": "x"}])
    assert r.status_code == 200 and r.json()["total_rows"] == 3, r.text
    assert c.post(h["path"], content=b"nope").status_code == 400
    assert c.post(h["path"], json=[1, 2]).status_code == 400
    assert c.post("/api/hooks/dhk_wrong", json={}).status_code == 404
    store.delete("datasets", c.get("/api/webhooks").json()[0]["dataset_id"])
    assert c.post(h["path"], json={"id": 4}).status_code == 410
print("test_hooks OK")
