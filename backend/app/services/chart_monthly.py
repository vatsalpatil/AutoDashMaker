"""Drivers for the standard AI-built KPI card: a monthly SUM in a CTE, latest month against the month before.

    WITH base AS (SELECT CAST(DATE_TRUNC('MONTH', d) AS DATE) AS month, SUM(<row expression>) AS total
                  FROM one_table WHERE ... GROUP BY 1),
         max_month AS (SELECT MAX(month) AS cur_month FROM base)
    SELECT ... AS value, ... AS prev_value FROM base, max_month

Both months are recomputed from the table and must equal the card's own value and prev_value, else unavailable.
"""
from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any

from sqlglot import expressions as exp

from ..core.security import quote_ident
from .engine import engine
from .why import attribute, dimensions, rows_of

D = "duckdb"
_MONTH = re.compile(r"""^(?:CAST\()?DATE_TRUNC\('MONTH', (?:"([^"]+)"|(\w+))\)(?: AS DATE\))?$""", re.I)
_SHAPE = "only the monthly KPI card form of a multi-step query is supported"


class Unavailable(ValueError):
    """Why drivers can't be derived reliably (the message is shown to the user)."""


def _bare(node: exp.Expression) -> str:
    """SQL of a condition or expression without table qualifiers (the period queries have no alias)."""
    node = node.copy()
    for c in node.find_all(exp.Column):
        c.set("table", None)
    return node.sql(dialect=D)


def _parts(tree: exp.Expression, table: str) -> tuple[str, str, str]:
    """(date column, row expression, WHERE) of the card's monthly base step."""
    ctes = tree.args["with_"].expressions
    if not isinstance(tree, exp.Select) or len(ctes) != 2 or len(list(tree.find_all(exp.Select))) != 3:
        raise Unavailable(_SHAPE)
    base, latest = ctes[0].this, ctes[1].this
    source = base.args.get("from_")
    source = source.this if source else None
    if (not isinstance(source, exp.Table) or source.name.lower() != table.lower() or base.args.get("joins")
            or any(base.args.get(k) for k in ("having", "qualify", "distinct", "limit", "offset", "order"))
            or source.args.get("pivots") or source.args.get("sample")
            or base.find(exp.Window, exp.Filter, exp.TableSample, exp.Unnest, exp.Explode)):
        raise Unavailable(_SHAPE)
    if len(base.expressions) != 2 or not base.args.get("group"):
        raise Unavailable(_SHAPE)
    month, total = (e.unalias() for e in base.expressions)
    match = _MONTH.match(_bare(month))
    if not match or not isinstance(total, exp.Sum) or total.find(exp.Distinct) or total.this.find(exp.AggFunc):
        raise Unavailable(_SHAPE)
    peak = latest.expressions[0].unalias() if len(latest.expressions) == 1 else None
    reads = {t.name for t in latest.find_all(exp.Table)} | {t.name for t in tree.args["from_"].find_all(exp.Table)}
    if (not isinstance(peak, exp.Max) or latest.args.get("where") or reads != {ctes[0].alias}
            or tree.args.get("where") or tree.args.get("group")):
        raise Unavailable(_SHAPE)
    where = base.args.get("where")
    return match[1] or match[2], _bare(total.this), _bare(where.this) if where else ""


def drivers(sql: str, tree: exp.Expression, ds: dict) -> dict[str, Any]:
    table = ds["physical_name"]
    date_column, row, where = _parts(tree, table)
    card = engine.execute(sql)["rows"]
    if len(card) != 1 or not {"value", "prev_value"} <= set(card[0]):
        raise Unavailable("the card has no value and prev_value to check against")

    day = f"CAST({quote_ident(date_column)} AS DATE)"
    keep = f" AND ({where})" if where else ""
    latest = rows_of(f"SELECT MAX({day}) AS d FROM {table}" + (f" WHERE {where}" if where else ""))[0]["d"]
    if latest is None:
        raise Unavailable("no data")
    latest = date.fromisoformat(str(latest)[:10])
    start = latest.replace(day=1)
    prev_end = start - timedelta(days=1)
    prev_start = prev_end.replace(day=1)
    current = f"{day} BETWEEN '{start}' AND '{latest}'{keep}"
    before = f"{day} BETWEEN '{prev_start}' AND '{prev_end}'{keep}"

    measure = f"SUM({row})"
    (n1, s1), (n0, s0) = [
        (int(r["n"]), float(r["s"] or 0)) for r in
        (rows_of(f"SELECT COUNT({row}) AS n, {measure} AS s FROM {table} WHERE {c}")[0] for c in (current, before))]
    for mine, shown in ((s1, card[0]["value"]), (s0, card[0]["prev_value"])):
        if abs(mine - float(shown or 0)) > 0.0051 + abs(mine) * 1e-9:
            raise Unavailable("the recomputed months do not match the numbers on the card")
    if not n0:
        raise Unavailable("there is no data for the month before")

    used = {c.name for c in tree.args["with_"].expressions[0].this.expressions[1].find_all(exp.Column)}
    period = {"current": f"{start} → {latest}", "previous": f"{prev_start} → {prev_end}"}
    result = attribute(table, measure, current, before, dimensions(engine.describe_table(table), used | {date_column}),
                       measure, period)
    result["delta"] = round(result["current"] - result["previous"], 2)   # exactly what the card's two numbers imply
    volume = round((n1 - n0) * (s0 / n0), 2)
    return {"available": True, "grain": "month", **result,
            "volume_price": {"volume": volume, "price": round(result["delta"] - volume, 2)}}
