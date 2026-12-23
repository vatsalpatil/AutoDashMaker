"""Facts and change drivers for a saved chart (GET /api/charts/{id}/facts and /drivers).

Deterministic, parsed from the chart's saved SQL. Drivers are only offered when the query is simple enough that the
same number can be recomputed per period (one table, one SUM/COUNT/AVG of one column, its WHERE applied verbatim);
anything else says why it is unavailable instead of showing a different number.
"""
from __future__ import annotations

from typing import Any

import sqlglot
from sqlglot import expressions as exp
from sqlglot.tokens import TokenType

from ..core.security import quote_ident
from ..core.store import store
from . import chart_monthly, names, sql_params
from .chart_monthly import Unavailable
from .engine import engine
from .semantic import metrics_used
from .why import why_changed

D = "duckdb"


def _norm(sql: str) -> str:
    """SQL as tokens: ignores whitespace, comments, case and a trailing `;`, but keeps string literals exactly."""
    try:
        tokens = sqlglot.tokenize(sql or "", read=D)
    except Exception:  # noqa: BLE001 - unreadable SQL only matches itself
        return (sql or "").strip()
    return " ".join(f"'{t.text}'" if t.token_type == TokenType.STRING else t.text.lower()
                    for t in tokens if t.token_type != TokenType.SEMICOLON)


def _parse(sql: str) -> exp.Expression | None:
    try:
        return sqlglot.parse_one(names.resolve(sql_params.render(sql)), dialect=D)
    except Exception:  # noqa: BLE001
        return None


def _context(chart: dict) -> tuple[str, exp.Expression | None, dict | None]:
    """The chart's saved SQL, its parse tree and its dataset (by id, else by the table the SQL reads)."""
    q = store.get("queries", chart["query_id"]) if chart.get("query_id") else None
    sql = (q or {}).get("sql") or ""
    tree = _parse(sql) if sql else None
    ds_id = chart.get("dataset_id") or (q or {}).get("dataset_id")
    ds = store.get("datasets", ds_id) if ds_id else None
    if not ds and tree is not None:
        read = {t.name.lower() for t in tree.find_all(exp.Table)}
        found = [d for d in store.list("datasets", order=None) if str(d.get("physical_name")).lower() in read]
        ds = found[0] if len(found) == 1 else None
    return sql, tree, ds


def _date_column(ds: dict | None, tree: exp.Expression | None) -> str | None:
    """The dataset's only date column, or the only one the query selects/groups by; None when it is a guess."""
    if not ds:
        return None
    cols = store.list("columns_meta", where="dataset_id = ?", params=[ds["id"]], order=None)
    dates = [c["name"] for c in cols if str(c.get("dtype")).upper().startswith(("DATE", "TIMESTAMP"))]
    if len(dates) == 1:
        return dates[0]
    used = {c.name.lower() for c in tree.find_all(exp.Column) if not c.find_ancestor(exp.Where)} if tree else set()
    named = [d for d in dates if d.lower() in used]
    return named[0] if len(named) == 1 else None


def facts(chart: dict) -> dict[str, Any]:
    sql, tree, ds = _context(chart)
    column = _date_column(ds, tree)
    as_of = None
    if column:
        try:
            col = quote_ident(column)
            rows = engine.execute(f"SELECT CAST(MAX({col}) AS DATE) AS d FROM {ds['physical_name']}")["rows"]
            as_of = str(rows[0]["d"])[:10] if rows and rows[0]["d"] is not None else None
        except Exception:  # noqa: BLE001 - a missing table must not break the card
            as_of = None
    norm = _norm(sql)
    return {
        "verified": bool(norm) and any(_norm(v.get("sql")) == norm for v in store.list("verified_queries", order=None)),
        "metrics": [{"name": m["name"], "label": m["label"]} for m in metrics_used(sql, ds["id"] if ds else None)] if sql else [],
        "as_of": as_of,
        "date_column": column,
    }


def _measure(tree: exp.Expression, ds: dict) -> tuple[str, str]:
    """(agg, column) of a query whose total can be recomputed faithfully; raises Unavailable otherwise."""
    if not isinstance(tree, exp.Select) or len(list(tree.find_all(exp.Select))) != 1 or tree.args.get("with_"):
        raise Unavailable("the query uses subqueries, CTEs or set operations")
    tables = list(tree.find_all(exp.Table))
    if tree.args.get("joins") or len(tables) != 1:
        raise Unavailable("the query reads more than one table")
    if tables[0].name.lower() != str(ds["physical_name"]).lower():
        raise Unavailable("the query does not read the chart's dataset")
    if (tree.args.get("having") or tree.args.get("qualify") or tree.args.get("distinct") or tables[0].args.get("pivots")
            or tree.find(exp.Window, exp.Filter, exp.TableSample, exp.Unnest, exp.Explode)):
        raise Unavailable("the query uses HAVING, DISTINCT, window, FILTER or sampling clauses")
    if tree.args.get("offset") or (tree.args.get("limit") and tree.args.get("group")):
        raise Unavailable("the chart shows only the top rows, so it has no single total")
    aggs = {a.sql(dialect=D): a for a in tree.find_all(exp.AggFunc)}
    if len(aggs) != 1:
        raise Unavailable("the query needs exactly one SUM, COUNT or AVG")
    agg = next(iter(aggs.values()))
    if not isinstance(agg, (exp.Sum, exp.Count, exp.Avg)) or not isinstance(agg.this, exp.Column) or agg.expressions:
        raise Unavailable("only SUM, COUNT or AVG of one plain column is supported")

    def bare(e: exp.Expression) -> exp.Expression:
        e = e.this if isinstance(e, exp.Alias) else e
        return e.this if isinstance(e, exp.Round) else e

    if any(p.find(exp.AggFunc) and bare(p) != agg for p in tree.expressions) or not any(bare(p) == agg for p in tree.expressions):
        raise Unavailable("the chart calculates further on top of the aggregate")
    return type(agg).__name__.upper(), agg.this.name


def _filters(tree: exp.Expression, date_column: str) -> str:
    where = tree.args.get("where")
    if not where:
        return ""
    cond = where.this.copy()
    for c in cond.find_all(exp.Column):
        if c.name.lower() == date_column.lower():
            raise Unavailable("the query already filters by date, which would distort a period comparison")
        c.set("table", None)   # the period queries read the table without its alias
    return cond.sql(dialect=D)


def _volume_price(table: str, date_column: str, column: str, where: str, result: dict) -> dict[str, float] | None:
    """Split a SUM change into volume (row count) and price (average per row); the two add up to `delta`."""
    col, day = quote_ident(column), f"CAST({quote_ident(date_column)} AS DATE)"
    stats = []
    for period in ("previous", "current"):
        start, end = result["period"][period].split(" → ")
        sql = (f"SELECT COUNT({col}) AS n, SUM({col}) AS s FROM {table} WHERE {day} BETWEEN '{start}' AND '{end}'"
               + (f" AND ({where})" if where else ""))
        r = engine.execute(sql)["rows"][0]
        stats.append((int(r["n"]), float(r["s"] or 0)))
    (n0, s0), (n1, _) = stats
    if not n0 or not n1:
        return None
    volume = round((n1 - n0) * (s0 / n0), 2)
    return {"volume": volume, "price": round(result["delta"] - volume, 2)}


def drivers(chart: dict, days: int = 30) -> dict[str, Any]:
    sql, tree, ds = _context(chart)
    try:
        if tree is None:
            raise Unavailable("the chart has no readable query")
        if not ds:
            raise Unavailable("the chart's dataset is unknown")
        if tree.args.get("with_"):   # the AI KPI card (latest month vs the month before); `days` does not apply
            return chart_monthly.drivers(sql, tree, ds)
        date_column = _date_column(ds, tree)
        if not date_column:
            raise Unavailable("there is no single date column to compare periods on")
        agg, column = _measure(tree, ds)
        cols = store.list("columns_meta", where="dataset_id = ?", params=[ds["id"]], order=None)
        column = next((c["name"] for c in cols if c["name"].lower() == column.lower()), column)
        where = _filters(tree, date_column)
        result = why_changed(ds, date_column, column, days, agg, where)
        split = _volume_price(ds["physical_name"], date_column, column, where, result) if agg == "SUM" else None
    except ValueError as e:   # Unavailable, plus why_changed's own "not numeric" / "no data"
        return {"available": False, "reason": str(e)}
    except Exception:  # noqa: BLE001 - e.g. a filter that names a column the table no longer has
        return {"available": False, "reason": "the period comparison could not be run on this data"}
    return {"available": True, **result, "volume_price": split}
