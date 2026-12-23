"""MCP helpers that do a whole job in one call: build a laid-out dashboard, and check that every chart on it works."""
from __future__ import annotations

from typing import Any

from ..chart_suggest import encode, suggest_chart

WIDE = ("line", "area", "composed", "table")


def width(chart: dict) -> str:
    """kpi | wide (a full row) | half."""
    if chart["type"] == "kpi":
        return "kpi"
    if chart["type"] in WIDE or chart.get("rows", 0) > 8:
        return "wide"
    return "half"


def layout(charts: list[dict]) -> list[dict]:
    """12-column positions with no holes: numbers in rows of up to 4, wide charts alone, half charts in pairs (a lone one fills the row)."""
    out: list[dict] = [{} for _ in charts]
    y, i = 0, 0
    while i < len(charts):
        kind = width(charts[i])
        j = i
        while j < len(charts) and width(charts[j]) == kind:
            j += 1
        run = list(range(i, j))
        if kind == "kpi":
            per = 3 if len(run) in (3, 5, 6, 9) else min(4, len(run))
        else:
            per = 1 if kind == "wide" else 2
        for start in range(0, len(run), per):
            row = run[start:start + per]
            h = 2 if kind == "kpi" else max(min(5 + charts[k].get("rows", 0) // 5, 10) if charts[k]["type"] == "table" else 4 for k in row)
            for n, k in enumerate(row):
                out[k] = {"x": n * (12 // len(row)), "y": y, "w": 12 // len(row), "h": h}
            y += h
        i = j
    return out


async def pick_spec(api: Any, sql: str, spec: dict) -> tuple[dict, int]:
    """Fill in whatever the caller left out of the chart spec, from the query's real result. Returns (spec, row count)."""
    res = await api.post("/api/queries/run", {"sql": sql, "row_limit": 200, "save": False})
    cols, rows = res.get("columns") or [], res.get("rows") or []
    if not rows:
        raise ValueError("the query returned no rows; check filters and text values")
    if not spec.get("type") or not spec.get("encoding"):
        picked = suggest_chart(cols, rows, sql)
        if spec.get("type"):
            picked = {"type": spec["type"], "encoding": encode(spec["type"], cols, rows), "options": {}}
        spec = {**picked, **{k: v for k, v in spec.items() if v}}
    names = [c["name"] if isinstance(c, dict) else c for c in cols]
    enc = spec.get("encoding") or {}
    used = [v for key in ("x", "y", "color", "ys") for v in (enc.get(key) if isinstance(enc.get(key), list) else [enc.get(key)]) if v]
    missing = [v for v in used if v not in names]
    if missing:
        raise ValueError(f"encoding names columns the query does not return: {missing}; it returns {names}")
    return spec, len(rows)


async def build_dashboard(api: Any, a: dict) -> dict:
    """Create a dashboard with all its pages and charts. A chart that fails is reported and skipped, never saved broken."""
    pages = a["pages"]
    if not pages or not any(p.get("charts") for p in pages):
        raise ValueError("pages must hold at least one chart")
    ids = [p.get("id") or f"page{i + 1}" for i, p in enumerate(pages)]
    made = await api.post("/api/dashboards", {"name": a["name"], "description": a.get("description") or "",
                                              "pages": [{"id": pid, "name": p.get("name") or pid} for pid, p in zip(ids, pages)]})
    errors, added = [], 0
    for pid, page in zip(ids, pages):
        ready = []
        for c in page.get("charts") or []:
            try:
                given = {"type": c.get("type"), "encoding": c.get("encoding"), "options": c.get("options")}
                spec, rows = await pick_spec(api, c["sql"], {k: v for k, v in given.items() if v})
                ready.append({"name": c["name"], "sql": c["sql"], "spec": spec, "type": spec["type"], "rows": rows})
            except Exception as e:  # one bad chart must not lose the rest
                errors.append({"page": pid, "chart": c.get("name"), "error": str(e)[:300]})
        for c, pos in zip(ready, layout(ready)):
            try:
                await api.post(f"/api/dashboards/{made['id']}/widgets/new",
                               {"name": c["name"], "sql": c["sql"], "spec": c["spec"], "page": pid, "position": pos})
                added += 1
            except Exception as e:
                errors.append({"page": pid, "chart": c["name"], "error": str(e)[:300]})
    return {"dashboard_id": made["id"], "charts_added": added, "errors": errors,
            "url": f"{api.public_url}/dashboards/{made['id']}"}


async def check_dashboard(api: Any, a: dict) -> dict:
    """Run every chart on a dashboard; list the ones that fail or show nothing."""
    d = await api.get(f"/api/dashboards/{a['dashboard_id']}")
    problems, checked = [], 0
    for w in d.get("widgets") or []:
        cid = w.get("chart_id")
        if not cid:
            continue
        checked += 1
        try:
            if not (await api.get(f"/api/charts/{cid}/data")).get("row_count"):
                problems.append({"widget_id": w["id"], "chart_id": cid, "problem": "returns no rows"})
        except Exception as e:
            problems.append({"widget_id": w["id"], "chart_id": cid, "problem": str(e)[:300]})
    return {"checked": checked, "problems": problems}
