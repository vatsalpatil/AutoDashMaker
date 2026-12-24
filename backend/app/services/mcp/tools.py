"""The tools the user's own AI sees over MCP. Each one is a thin call into the normal REST API (see server.py `Api`),
so every rule that guards the app (read-only SQL, workspace isolation, quotas, audit) applies unchanged.
`call_api` + `list_api_endpoints` reach everything else the app can do."""
from __future__ import annotations

from typing import Any, Awaitable, Callable

from .build import build_dashboard, check_dashboard, pick_spec

GUIDE = """Dashtor = Source -> Dataset -> Query (DuckDB SQL) -> Chart -> Dashboard -> Share/Present.
Typical flow:
1. list_datasets (or connect_source + list_source_tables + import_table to bring new data in).
2. describe_dataset to learn the table name and columns; the SQL table name is the dataset's `physical_name`.
3. run_sql to explore (read-only DuckDB SQL; SELECT/WITH only).
4. build_dashboard with every page and chart at once (give the SQL; chart type/encoding are optional, picked automatically),
   then check_dashboard. create_dashboard + add_chart are for small additions.
   Chart types: bar line area composed scatter pie funnel treemap radar kpi histogram waterfall boxplot gauge progress
   sankey sunburst ranked table. encoding = {x: <column>, y: <column or [columns]>, color?: <column>}.

DuckDB SQL recipes for harder questions:
- this period vs last: SUM(v) FILTER (WHERE d >= DATE '2026-11-01') AS current_v, SUM(v) FILTER (WHERE d >= DATE '2026-10-01' AND d < DATE '2026-11-01') AS previous_v
- monthly: STRFTIME(d, '%Y-%m') AS month ... GROUP BY 1 ORDER BY 1
- running total: SUM(SUM(v)) OVER (ORDER BY month); share: 100.0 * SUM(v) / SUM(SUM(v)) OVER ()
- top N per group: QUALIFY ROW_NUMBER() OVER (PARTITION BY g ORDER BY SUM(v) DESC) <= 3
- wide to long: UNPIVOT t ON a, b INTO NAME metric VALUE v; safe ratio: x / NULLIF(y, 0)
How to represent: one number -> kpi (options showDelta, previousColumn); trend -> line/area; two measures of one dimension
-> bar with encoding.ys and options.dualAxis; this vs last by group -> ranked (color = previous); two dimensions -> pivot
(x rows, color columns, y value); many columns -> table (options.dataBars). Show amount and quantity together when both exist.

5. add_text for notes/headlines; update_widget / update_chart to polish; open_in_app or share_dashboard to present.
Anything else (alerts, reports, semantic metrics, quality, data tests, transforms, query builder...):
list_api_endpoints(filter) then call_api(method, path, body)."""

S = lambda props, req=(): {"type": "object", "properties": props, "required": list(req)}  # noqa: E731
STR, INT, OBJ = {"type": "string"}, {"type": "integer"}, {"type": "object"}
Api = Any  # server.Api (avoid an import cycle)


async def _add_chart(api: Api, a: dict) -> Any:
    spec, _ = await pick_spec(api, a["sql"], {k: v for k, v in (a.get("spec") or {}).items() if v})
    body = {"name": a["name"], "sql": a["sql"], "spec": spec, "page": a.get("page") or "main", "position": a.get("position")}
    return await api.post(f"/api/dashboards/{a['dashboard_id']}/widgets/new", body)


async def _share(api: Api, a: dict) -> Any:
    s = await api.post(f"/api/dashboards/{a['dashboard_id']}/shares", {"days": a.get("days", 30)})
    return {**s, "url": f"{api.public_url}/s/{s['token']}"}


async def _describe(api: Api, a: dict) -> Any:
    d = a["dataset_id"]
    return {"dataset": await api.get(f"/api/datasets/{d}"), "schema": await api.get(f"/api/datasets/{d}/schema"),
            "preview": await api.get(f"/api/datasets/{d}/preview", {"limit": 10})}


def _dataset_list(rows: Any) -> Any:  # the full rows are huge (quality, config...); the AI needs the essentials
    keep = ("id", "name", "physical_name", "table_name", "row_count", "source_id", "mode", "refreshed_at")
    return [{k: r.get(k) for k in keep if k in r} for r in rows] if isinstance(rows, list) else rows


Handler = Callable[[Api, dict], Awaitable[Any]]
TOOLS: list[tuple[str, str, dict, Handler, bool]] = [   # name, description, input schema, handler, read_only
    ("guide", "How Dashtor works and the recommended tool flow. Call this first.", S({}),
     lambda api, a: _const(GUIDE), True),
    ("list_sources", "List connected data sources (databases, files, APIs).", S({}),
     lambda api, a: api.get("/api/sources"), True),
    ("connect_source", "Connect a new data source. type: postgres | mysql | sqlite | rest | graphql | url | gsheets | databricks | powerbi | file. "
     "config holds the connection fields (e.g. host, port, database, user, password; url for rest; host, warehouse_id, token, catalog for databricks; tenant_id, client_id, client_secret, workspace_id for powerbi).",
     S({"name": STR, "type": STR, "config": OBJ}, ("name", "type")),
     lambda api, a: api.post("/api/sources", {"name": a["name"], "type": a["type"], "config": a.get("config") or {}}), False),
    ("list_source_tables", "List the tables/endpoints a source offers (to import).", S({"source_id": STR}, ("source_id",)),
     lambda api, a: api.get(f"/api/sources/{a['source_id']}/discover"), True),
    ("import_table", "Import a table from a source as a dataset. mode: copy (import rows) | link (query live).",
     S({"source_id": STR, "name": STR, "dataset_name": STR, "mode": STR}, ("source_id", "name")),
     lambda api, a: api.post("/api/datasets/ingest", {k: a[k] for k in ("source_id", "name", "dataset_name", "mode") if a.get(k)}), False),
    ("list_datasets", "List datasets (queryable tables) with their SQL table names.", S({}),
     lambda api, a: api.get("/api/datasets", transform=_dataset_list), True),
    ("describe_dataset", "Columns, types and 10 sample rows of one dataset.", S({"dataset_id": STR}, ("dataset_id",)),
     _describe, True),
    ("run_sql", "Run a read-only DuckDB SQL query over the datasets. Returns columns + rows.",
     S({"sql": STR, "row_limit": INT}, ("sql",)),
     lambda api, a: api.post("/api/queries/run", {"sql": a["sql"], "row_limit": min(int(a.get("row_limit") or 200), 2000), "save": False}), True),
    ("list_dashboards", "List dashboards.", S({}), lambda api, a: api.get("/api/dashboards"), True),
    ("get_dashboard", "A dashboard with its pages and widgets.", S({"dashboard_id": STR}, ("dashboard_id",)),
     lambda api, a: api.get(f"/api/dashboards/{a['dashboard_id']}"), True),
    ("create_dashboard", "Create an empty dashboard. pages: optional [{id, name}].",
     S({"name": STR, "description": STR, "pages": {"type": "array", "items": OBJ}}, ("name",)),
     lambda api, a: api.post("/api/dashboards", {k: a[k] for k in ("name", "description", "pages") if a.get(k)}), False),
    ("add_chart", "Add a chart to a dashboard from SQL. spec {type, encoding, options} is optional; omitted parts are chosen "
     "from the result. The SQL is run first, so a broken chart is never saved.",
     S({"dashboard_id": STR, "name": STR, "sql": STR, "spec": OBJ, "page": STR, "position": OBJ}, ("dashboard_id", "name", "sql")),
     _add_chart, False),
    ("build_dashboard", "Best way to make a dashboard: all pages and charts in one call, laid out with no gaps. "
     "pages: [{name, charts: [{name, sql, type?, encoding?, options?}]}]. Put number cards (type kpi) first, then trends, "
     "then breakdowns, then detail tables.",
     S({"name": STR, "description": STR, "pages": {"type": "array", "items": OBJ}}, ("name", "pages")), build_dashboard, False),
    ("check_dashboard", "Run every chart on a dashboard and list those that fail or show nothing. Call after building or editing.",
     S({"dashboard_id": STR}, ("dashboard_id",)), check_dashboard, True),
    ("add_text", "Add a markdown text/note widget to a dashboard.",
     S({"dashboard_id": STR, "title": STR, "markdown": STR, "page": STR}, ("dashboard_id", "markdown")),
     lambda api, a: api.post(f"/api/dashboards/{a['dashboard_id']}/widgets", {
         "kind": "text", "title": a.get("title") or "", "settings": {"content": a["markdown"]}, "page": a.get("page") or "main",
         "position": {"x": 0, "y": 1000, "w": 12, "h": 3}}), False),   # y past the end: the grid compacts it up to the bottom
    ("remove_widget", "Remove a widget from a dashboard.", S({"dashboard_id": STR, "widget_id": STR}, ("dashboard_id", "widget_id")),
     lambda api, a: api.request("DELETE", f"/api/dashboards/{a['dashboard_id']}/widgets/{a['widget_id']}"), False),
    ("update_widget", "Move, resize, retitle or restyle a dashboard widget. position {x, y, w, h} on a 12-column grid; "
     "settings are merged (e.g. colours, legend, number format).",
     S({"dashboard_id": STR, "widget_id": STR, "title": STR, "position": OBJ, "settings": OBJ, "page": STR}, ("dashboard_id", "widget_id")),
     lambda api, a: api.request("PATCH", f"/api/dashboards/{a['dashboard_id']}/widgets/{a['widget_id']}",
                                {k: a[k] for k in ("title", "position", "settings", "page") if a.get(k) is not None}), False),
    ("update_chart", "Change a chart's name or spec {type, encoding, options} (the chart_id is on the widget).",
     S({"chart_id": STR, "name": STR, "spec": OBJ}, ("chart_id",)),
     lambda api, a: api.request("PATCH", f"/api/charts/{a['chart_id']}", {k: a[k] for k in ("name", "spec") if a.get(k)}), False),
    ("open_in_app", "Links for the user to open a dashboard in Dashtor (view and edit layout).",
     S({"dashboard_id": STR}, ("dashboard_id",)),
     lambda api, a: _const({"view": f"{api.public_url}/dashboards/{a['dashboard_id']}",
                            "edit_layout": f"{api.public_url}/dashboards/{a['dashboard_id']}/layout"}), True),
    ("share_dashboard", "Create a public read-only link to present a dashboard. days: expiry (0 = never).",
     S({"dashboard_id": STR, "days": INT}, ("dashboard_id",)), _share, False),
    ("list_api_endpoints", "Search every Dashtor API endpoint (method, path, summary). filter: words to match, e.g. 'alert'.",
     S({"filter": STR}), lambda api, a: _const(api.endpoints(a.get("filter", ""))), True),
    ("call_api", "Call any Dashtor API endpoint as the user. path starts with /api/. body = JSON for POST/PUT/PATCH; "
     "query = URL parameters.", S({"method": STR, "path": STR, "body": OBJ, "query": OBJ}, ("method", "path")),
     lambda api, a: api.request(a["method"], a["path"], a.get("body"), a.get("query")), False),
]


async def _const(v: Any) -> Any:
    return v
