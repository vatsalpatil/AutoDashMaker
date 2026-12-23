"""Drivers for the AI-built monthly KPI card: matches the card's own numbers, honours filters, refuses otherwise."""
from helpers import isolated, make_dataset
isolated()

from app.core.store import store
from app.routers.charts import drivers

# Jan completed: 2 rows, profit 10+20=30. Feb completed: 3 rows, 30 each=90. March is cut off; cancelled rows ignored.
ds = make_dataset("sales", """SELECT CAST(d AS DATE) AS order_date, CAST('2024-01-01' AS DATE) AS ship_date, status, region,
    quantity, unit_price, discount, unit_cost FROM (VALUES
    ('2024-01-10', 'Completed', 'N', 1, 20.0, 0.0, 10.0), ('2024-01-31', 'Completed', 'S', 2, 20.0, 0.0, 10.0),
    ('2024-01-12', 'Cancelled', 'N', 9, 20.0, 0.0, 10.0), ('2024-02-01', 'Completed', 'N', 3, 20.0, 0.0, 10.0),
    ('2024-02-11', 'Completed', 'S', 3, 20.0, 0.0, 10.0), ('2024-02-29', 'Completed', 'S', 3, 20.0, 0.0, 10.0),
    ('2024-03-02', 'Completed', 'S', 50, 20.0, 0.0, 10.0))
    t(d, status, region, quantity, unit_price, discount, unit_cost)""")
T = ds["physical_name"]
CUT = " AND order_date < CAST('2024-03-01' AS DATE)"
CARD = (f"WITH base AS (SELECT CAST(DATE_TRUNC('MONTH', order_date) AS DATE) AS month, "
        f"SUM(quantity * (unit_price * (1 - discount) - unit_cost)) AS total FROM {T} WHERE status = 'Completed'{CUT} GROUP BY 1), "
        "max_month AS (SELECT MAX(month) AS cur_month FROM base) "
        "SELECT ROUND(COALESCE(SUM(CASE WHEN b.month = m.cur_month THEN b.total END),0),2) AS value, "
        "ROUND(COALESCE(SUM(CASE WHEN b.month = m.cur_month - INTERVAL '1' MONTH THEN b.total END),0),2) AS prev_value, "
        "MAX(m.cur_month) AS period FROM base AS b, max_month AS m LIMIT 10000")


def run(sql: str) -> dict:
    q = store.insert("queries", {"name": "q", "sql": sql, "dataset_id": ds["id"]})
    c = store.insert("charts", {"name": "c", "query_id": q["id"], "dataset_id": ds["id"], "spec": {}})
    return drivers(c["id"])


d = run(CARD)
assert d["available"] is True, d
assert (d["current"], d["previous"], d["delta"], d["grain"]) == (90.0, 30.0, 60.0, "month"), d
assert d["period"] == {"current": "2024-02-01 → 2024-02-29", "previous": "2024-01-01 → 2024-01-31"}, d
assert d["volume_price"] == {"volume": 15.0, "price": 45.0}, d
region = next(b for b in d["breakdowns"] if b["dimension"] == "region")
assert sum(x["delta"] for x in region["contributors"]) == 60.0, region

# without the period column / LIMIT, and a plain column instead of an expression
plain = CARD.replace(", MAX(m.cur_month) AS period", "").replace(" LIMIT 10000", "")
assert run(plain)["available"] is True
assert run(CARD.replace("quantity * (unit_price * (1 - discount) - unit_cost)", "quantity"))["current"] == 9.0
assert run(CARD.replace(CUT, ""))["current"] == 500.0

for bad in (CARD.replace("AS value", "AS v"),                                   # nothing to check against
            CARD.replace("THEN b.total END),0),2) AS value", "THEN b.total END),0)*2,2) AS value"),  # card differs
            CARD.replace("INTERVAL '1' MONTH", "INTERVAL '2' MONTH"),           # compares another month
            CARD.replace("'MONTH'", "'YEAR'"),
            CARD.replace("SUM(quantity *", "AVG(quantity *"),
            CARD.replace("GROUP BY 1)", "GROUP BY 1 HAVING SUM(quantity) > 0)")):
    out = run(bad)
    assert out["available"] is False and out["reason"], (bad, out)
print("test_chart_monthly OK")
