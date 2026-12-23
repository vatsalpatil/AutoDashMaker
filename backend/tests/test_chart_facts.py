"""Chart facts and drivers: verified/metrics/as_of, faithful WHERE, volume+price adds up, refusals, workspace scope."""
from helpers import isolated, make_dataset
isolated()

from fastapi import HTTPException

from app.core import tenant
from app.core.store import store
from app.routers.charts import drivers, facts

# previous 30 days: 2 completed rows (10 + 20); current 30 days: 3 completed rows (30 each). Cancelled rows must be ignored.
ds = make_dataset("sales", """SELECT CAST(d AS TIMESTAMP) AS order_date, status, region, amount FROM (VALUES
    ('2024-01-10 00:00', 'Completed', 'N', 10.0), ('2024-01-11 00:00', 'Completed', 'S', 20.0),
    ('2024-01-12 00:00', 'Cancelled', 'N', 500.0), ('2024-02-10 00:00', 'Completed', 'N', 30.0),
    ('2024-02-11 00:00', 'Completed', 'S', 30.0), ('2024-03-01 18:00', 'Completed', NULL, 30.0),
    ('2024-03-01 09:00', 'Cancelled', 'S', 900.0)) t(d, status, region, amount)""")
T = ds["physical_name"]
BASE = f"SELECT region, SUM(amount) AS total FROM {T} WHERE status = 'Completed' GROUP BY 1"


def chart(sql: str) -> str:
    q = store.insert("queries", {"name": "q", "sql": sql, "dataset_id": ds["id"]})
    return store.insert("charts", {"name": "c", "query_id": q["id"], "dataset_id": ds["id"], "spec": {}})["id"]


c = chart(BASE)
assert facts(c) == {"verified": False, "metrics": [], "as_of": "2024-03-01", "date_column": "order_date"}

store.insert("verified_queries", {"question": "?", "sql": BASE.lower().replace("'completed'", "'Completed'").replace(" from ", "\n  FROM ") + ";"})
store.insert("metrics", {"name": "revenue", "label": "Revenue", "expression": "SUM( amount )", "dataset_id": ds["id"]})
f = facts(c)
assert f["verified"] is True and f["metrics"] == [{"name": "revenue", "label": "Revenue"}], f
assert facts(chart(BASE.replace("'Completed'", "'completed'")))["verified"] is False   # literals are not case-folded

d = drivers(c)
assert d["available"] is True, d
assert (d["current"], d["previous"], d["delta"]) == (90.0, 30.0, 60.0), d
assert d["volume_price"] == {"volume": 15.0, "price": 45.0}, d
region = next(b for b in d["breakdowns"] if b["dimension"] == "region")
assert sum(x["delta"] for x in region["contributors"]) == 60.0, region

assert drivers(chart(f"SELECT AVG(s.amount) FROM {T} s WHERE s.status = 'Completed'"))["volume_price"] is None
n = drivers(chart(f"SELECT COUNT(amount) FROM {T}"))
assert n["available"] and (n["current"], n["previous"]) == (4, 3), n

for bad in (f"SELECT COUNT(*) FROM {T}",
            f"SELECT SUM(amount) - SUM(amount) FROM {T}",
            f"SELECT SUM(amount) / 1000 FROM {T}",
            f"SELECT COUNT(DISTINCT amount) FROM {T}",
            f"SELECT SUM(amount) FROM {T} WHERE order_date >= '2024-02-01'",
            f"SELECT region, SUM(amount) FROM {T} GROUP BY 1 ORDER BY 2 DESC LIMIT 1",
            f"SELECT SUM(amount) FROM (SELECT * FROM {T}) x"):
    out = drivers(chart(bad))
    assert out["available"] is False and out["reason"], (bad, out)
assert drivers(c, days=365)["available"] is True

from fastapi.testclient import TestClient
from Main import app

api = TestClient(app)
assert api.get(f"/api/charts/{c}/facts").json() == facts(c)
assert api.get(f"/api/charts/{c}/drivers?days=30").json()["delta"] == 60.0
assert api.get(f"/api/charts/{c}/drivers?days=0").status_code == 422
assert api.get("/api/charts/nope/facts").status_code == 404

with tenant.use("ws_other"):   # another workspace cannot see the chart
    for route in (facts, drivers):
        try:
            route(c)
            raise AssertionError("chart leaked across workspaces")
        except HTTPException as e:
            assert e.status_code == 404
print("test_chart_facts OK")
