"""Workbook sheets, Databricks and Power BI end to end against fake APIs (no real service is contacted).

Run: METADATA_DB/ANALYTICS_DB/UPLOAD_DIR pointed at a temp folder (Scripts/verify.py does this)."""
import io
import json
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402
from openpyxl import Workbook  # noqa: E402

from Main import app  # noqa: E402
from app.connectors import databricks, powerbi  # noqa: E402

api = TestClient(app)


def fake(module, handler):
    module.safe_client = lambda **kw: httpx.Client(transport=httpx.MockTransport(handler))


def ok(resp):
    assert resp.status_code == 200, (resp.status_code, resp.text)
    return resp.json()


def rows(dataset):
    return ok(api.get(f"/api/datasets/{dataset['id']}/preview"))["rows"]


def test_workbook():
    wb = Workbook()
    wb.active.title = "Orders"
    wb.active.append(["id", "total"])
    wb.active.append([1, 10.5])
    second = wb.create_sheet("Store's")
    second.append(["city"])
    second.append(["Pune"])
    wb.create_sheet("Blank")
    data = io.BytesIO()
    wb.save(data)
    files = {"file": ("shop.xlsx", data.getvalue())}
    assert ok(api.post("/api/sources/inspect", files=files))["sheets"] == ["Orders", "Store's", "Blank"]
    out = ok(api.post("/api/datasets/upload", files=files, data={"sheets": json.dumps(["Orders", "Store's"]), "folder": "Shop"}))
    assert [d["name"] for d in out["datasets"]] == ["shop_Orders", "shop_Store_s"] and not out["errors"]
    assert all(d["folder"] == "Shop" for d in out["datasets"])
    second_ds = out["datasets"][1]
    assert rows(second_ds) == [{"city": "Pune"}]
    ok(api.patch(f"/api/datasets/{second_ds['id']}", json={"name": "cities"}))
    ok(api.post(f"/api/datasets/{second_ds['id']}/refresh"))   # a rename keeps pointing at the same sheet
    assert rows(second_ds) == [{"city": "Pune"}]
    items = ok(api.get(f"/api/sources/{second_ds['source_id']}/discover"))["items"]
    assert [i["kind"] for i in items] == ["sheet"] * 3
    assert api.post("/api/datasets/upload", files=files, data={"sheets": '["Nope"]'}).status_code == 400


def test_databricks():
    cols = [{"name": "id", "type_name": "LONG"}, {"name": "price", "type_name": "DECIMAL", "type_text": "DECIMAL(10,2)"},
            {"name": "at", "type_name": "TIMESTAMP"}]

    def handler(req: httpx.Request):
        if req.url.host == "files.example.com":
            assert "authorization" not in req.headers, "token leaked to the storage link"
            return httpx.Response(200, json=[["2", None, None]])
        assert req.headers["authorization"] == "Bearer secret-token"
        if req.url.path.endswith("/chunks/1"):
            return httpx.Response(200, json={"external_links": [{"external_link": "https://files.example.com/1"}]})
        sql = json.loads(req.content)["statement"]
        done = {"statement_id": "s", "status": {"state": "SUCCEEDED"}}
        if "information_schema" in sql:
            return httpx.Response(200, json={**done, "result": {"data_array": [["main", "sales", "orders"]]}})
        if sql == "SELECT * FROM `main`.`sales`.`orders`":
            return httpx.Response(200, json={**done, "manifest": {"schema": {"columns": cols}},
                                             "result": {"data_array": [["1", "9.50", "2026-01-02T03:04:05.000Z"]],
                                                        "next_chunk_internal_link": "/api/2.0/sql/statements/s/result/chunks/1"}})
        return httpx.Response(200, json=done)

    fake(databricks, handler)
    body = {"name": "lake", "type": "databricks", "config": {"host": "https://adb.example.com/", "token": "secret-token",
                                                            "warehouse_id": "/sql/1.0/warehouses/abc"}}
    assert ok(api.post("/api/sources/test", json=body))["ok"]
    src = ok(api.post("/api/sources", json=body))
    assert "secret-token" not in json.dumps(src)
    assert ok(api.get(f"/api/sources/{src['id']}/discover"))["items"] == [
        {"name": "main.sales.orders", "kind": "table"}]
    ds = ok(api.post("/api/datasets/ingest", json={"source_id": src["id"], "name": "main.sales.orders", "dataset_name": "orders"}))
    assert ds["row_count"] == 2
    ds = ok(api.get(f"/api/datasets/{ds['id']}"))
    assert [c["dtype"] for c in ds["columns"]] == ["BIGINT", "DECIMAL(10,2)", "TIMESTAMP"]
    assert str(rows(ds)[0]["at"]).startswith("2026-01-02")
    ok(api.post(f"/api/datasets/{ds['id']}/refresh"))


def test_powerbi():
    def handler(req: httpx.Request):
        if req.url.host == "login.microsoftonline.com":
            return httpx.Response(200, json={"access_token": "t"})
        assert req.url.path.startswith("/v1.0/myorg/groups/ws1/")
        if req.url.path.endswith("/datasets"):
            return httpx.Response(200, json={"value": [{"id": "m1", "name": "Sales model"}]})
        query = json.loads(req.content)["queries"][0]["query"]
        if "COLUMNSTATISTICS" in query:
            data = [{"[Table Name]": t, "[Column Name]": "x"} for t in ("Sales", "LocalDateTable_1")]
        else:
            assert query == "EVALUATE 'Sales'"
            data = [{"Sales[region]": "West", "Sales[amount]": 5}, {"Sales[region]": "East", "Sales[amount]": None}]
        return httpx.Response(200, json={"results": [{"tables": [{"rows": data}]}]})

    fake(powerbi, handler)
    src = ok(api.post("/api/sources", json={"name": "bi", "type": "powerbi", "config": {
        "tenant_id": "contoso.com", "client_id": "c", "client_secret": "hush", "workspace_id": "ws1"}}))
    assert "hush" not in json.dumps(src)
    items = ok(api.get(f"/api/sources/{src['id']}/discover"))["items"]
    assert [i["name"] for i in items] == ["Sales model/Sales"]
    ds = ok(api.post("/api/datasets/ingest", json={"source_id": src["id"], "name": "Sales model/Sales", "dataset_name": "pbi_sales"}))
    ds = ok(api.get(f"/api/datasets/{ds['id']}"))
    assert ds["row_count"] == 2 and sorted(c["name"] for c in ds["columns"]) == ["amount", "region"]
    assert api.post("/api/sources/test", json={"name": "x", "type": "powerbi", "config": {}}).json()["ok"] is False


def test_health_pages():
    page = ok(api.get("/api/sources/health?check=false&files=false&limit=1&offset=1"))
    assert page["total"] == 2 and [s["name"] for s in page["sources"]] == ["lake"]


if __name__ == "__main__":
    test_workbook()
    test_databricks()
    test_powerbi()
    test_health_pages()
    print("sources: OK")
