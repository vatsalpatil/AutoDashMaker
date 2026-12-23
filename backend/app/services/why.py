"""The "Why?" engine — change attribution (§66–67).

Compares a metric between two periods and breaks the change down by every
categorical dimension, ranking the largest contributors. Language is
deliberately non-causal: "associated with", "largest observed contributor".
"""
from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from ..core.security import quote_ident
from .engine import engine


def _numeric(s: str) -> bool:
    return any(t in s.upper() for t in ("INT", "DOUBLE", "FLOAT", "DECIMAL", "NUMERIC", "REAL", "HUGEINT"))


def _temporal(s: str) -> bool:
    return any(t in s.upper() for t in ("DATE", "TIME"))


def why_changed(dataset: dict[str, Any], date_column: str, metric_column: str,
                days: int = 30, agg: str = "SUM", where: str = "") -> dict[str, Any]:
    """`where` is an SQL condition (the chart's own filters) applied to every figure."""
    table = dataset["physical_name"]
    schema = engine.describe_table(table)
    cols = {c["name"]: c for c in schema["columns"]}

    if date_column not in cols or not _temporal(cols[date_column]["dtype"]):
        raise ValueError(f"'{date_column}' is not a date/timestamp column")
    if metric_column not in cols or not _numeric(cols[metric_column]["dtype"]):
        raise ValueError(f"'{metric_column}' is not a numeric column")

    day = f"CAST({quote_ident(date_column)} AS DATE)"   # a timestamp on the last day still belongs to that day
    measure = f"{agg}({quote_ident(metric_column)})"
    keep = f" AND ({where})" if where else ""
    max_date = rows_of(f"SELECT MAX({day}) AS d FROM {table}" + (f" WHERE {where}" if where else ""))[0]["d"]
    if max_date is None:
        raise ValueError("no data")
    max_date = date.fromisoformat(str(max_date)[:10])
    cur_start = max_date - timedelta(days=days - 1)
    prev_start = cur_start - timedelta(days=days)
    prev_end = cur_start - timedelta(days=1)
    current = f"{day} BETWEEN '{cur_start}' AND '{max_date}'{keep}"
    before = f"{day} BETWEEN '{prev_start}' AND '{prev_end}'{keep}"

    dims = dimensions(schema, {date_column, metric_column})
    period = {"current": f"{cur_start} → {max_date}", "previous": f"{prev_start} → {prev_end}"}
    return attribute(table, measure, current, before, dims, f"{agg}({metric_column})", period)


def dimensions(schema: dict[str, Any], exclude: set[str]) -> list[str]:
    """Text columns with few enough values to break a change down by."""
    dims = [c["name"] for c in schema["columns"]
            if c["name"] not in exclude and not _numeric(c["dtype"]) and not _temporal(c["dtype"])
            and 1 < c["distinct_count"] <= 50]
    named = {d[:-5].lower() for d in dims if d.lower().endswith("_name")}
    # product_id next to product_name is the same breakdown twice; keep the readable one
    return [d for d in dims if not (d.lower().endswith("_id") and d[:-3].lower() in named)]


def rows_of(sql: str) -> list[dict]:
    return engine.execute(sql)["rows"]   # validate_readonly + query timeout


def attribute(table: str, measure: str, current: str, before: str, dims: list[str], metric: str,
              period: dict[str, str]) -> dict[str, Any]:
    """The change in `measure` between the rows matching `current` and `before`, broken down by each dimension."""
    total = float(rows_of(f"SELECT {measure} AS v FROM {table} WHERE {current}")[0]["v"] or 0)
    previous = float(rows_of(f"SELECT {measure} AS v FROM {table} WHERE {before}")[0]["v"] or 0)

    breakdowns = []
    for dim in dims:
        rows = rows_of(f"""
            WITH cur AS (
                SELECT {quote_ident(dim)} AS k, {measure} AS v FROM {table} WHERE {current} GROUP BY 1
            ), prev AS (
                SELECT {quote_ident(dim)} AS k, {measure} AS v FROM {table} WHERE {before} GROUP BY 1
            )
            SELECT COALESCE(c.k, p.k) AS value,
                   COALESCE(c.v, 0) AS current_val, COALESCE(p.v, 0) AS previous_val,
                   COALESCE(c.v, 0) - COALESCE(p.v, 0) AS delta
            FROM cur c FULL OUTER JOIN prev p ON c.k IS NOT DISTINCT FROM p.k
            ORDER BY ABS(delta) DESC LIMIT 5
        """)
        total_delta = sum(abs(r["delta"]) for r in rows) or 1
        breakdowns.append({
            "dimension": dim,
            "contributors": [
                {"value": r["value"], "current": round(float(r["current_val"]), 2), "previous": round(float(r["previous_val"]), 2),
                 "delta": round(float(r["delta"]), 2), "share_pct": round(float(abs(r["delta"]) / total_delta) * 100, 1)}
                for r in rows
            ],
        })

    delta = total - previous
    pct = (delta / abs(previous) * 100) if previous else None
    top = None
    if breakdowns and breakdowns[0]["contributors"]:
        c = breakdowns[0]["contributors"][0]
        top = (f"Largest observed contributor: {breakdowns[0]['dimension']} = "
               f"'{c['value']}' (Δ {c['delta']:+,.2f}, associated with "
               f"{c['share_pct']:.0f}% of the movement in that dimension)")

    return {
        "metric": metric,
        "period": period,
        "current": round(total, 2),
        "previous": round(previous, 2),
        "delta": round(delta, 2),
        "delta_pct": round(pct, 1) if pct is not None else None,
        "direction": "up" if delta > 0 else "down" if delta < 0 else "flat",
        "headline": top,
        "breakdowns": breakdowns,
        "caveat": "These are observed associations, not proven causation.",
    }
