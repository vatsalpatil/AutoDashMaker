"""MCP tools for bringing data in and keeping it tidy: connect, import many tables, folders, push rows."""
from __future__ import annotations

from . import source_types
from .schema import BOOL, OBJ, OBJS, STR, STRS, Api, S

DATA_GUIDE = """
Bringing data in (do this in as few calls as possible):
a) describe_source_types (no argument lists every source: databases, cloud storage, Razorpay, Stripe, HubSpot, GitHub,
   WooCommerce, Databricks, Power BI, APIs, Google Sheets…; with a type it gives the fields and where the user finds them).
b) Ask the user only for the missing values (or read them from their project's .env). Say you are sending them to
   Dashtor and prefer a read-only key. Never invent credentials. A user who would rather not paste a secret into chat
   can use the in-app link that describe_source_types returns.
c) connect_source once with import true (all tables) or a list of table names, and a folder: it checks the fields,
   tests, saves and imports in one call. Running it again with the same name updates that source, no duplicate.
d) The data is only on the user's machine or private network: read the rows with your own tool and send them with
   upload_rows (one call per table, a few thousand rows each).
Folders: any path like 'Project/Sales/Raw'. organize_datasets moves or renames many at once, rename_folder a whole
folder. Look at list_datasets first and follow the folder structure the user already has."""


async def _describe_types(api: Api, a: dict) -> dict:
    return source_types.describe(str(a.get("type") or "").strip().lower(), api.public_url)


async def _connect(api: Api, a: dict) -> dict:
    kind, config = str(a["type"]).strip().lower(), dict(a.get("config") or {})
    if kind == "database" or (kind in ("postgres", "mysql") and "url" in config):
        if "url" in config:
            config["connection_url"] = config.pop("url")
    elif kind not in source_types.SOURCE_TYPES:
        return {"saved": False, "error": source_types.describe(kind, api.public_url)}
    if "connection_url" not in config:
        missing = source_types.missing_fields(kind, config)
        if missing:
            return {"saved": False, "missing": missing, "help": source_types.describe(kind, api.public_url)}
    body = {"name": a["name"], "type": kind, "config": config}
    same = next((s for s in await api.get("/api/sources") if s["name"] == a["name"] and s["type"] == kind), None)
    if same:
        body["source_id"] = same["id"]
    check = await api.post("/api/sources/test", body)
    if not check.get("ok"):
        return {"saved": False, "error": check.get("detail") or check, "help": source_types.describe(kind, api.public_url)}
    src = await (api.request("PATCH", f"/api/sources/{same['id']}", body) if same else api.post("/api/sources", body))
    out = {"saved": True, "updated_existing": bool(same), "source": {k: src[k] for k in ("id", "name", "type")},
           "tables": (await api.get(f"/api/sources/{src['id']}/discover")).get("items")}
    wanted = a.get("import")
    if wanted:
        options = {k: a[k] for k in ("folder", "folder_by_schema", "mode") if a.get(k)}
        if isinstance(wanted, list):
            options["tables"] = wanted
        out["import"] = await api.post(f"/api/sources/{src['id']}/import", options)
    return out


async def _upload_rows(api: Api, a: dict) -> dict:
    return await api.post("/api/studio/records-to-dataset",
                          {"name": a["name"], "records": a["rows"], "folder": a.get("folder")})


DATA_TOOLS = [
    ("describe_source_types", "Every data source Dashtor can connect, and for one type its fields, where the user finds "
     "them and an in-app link. Call before connect_source.", S({"type": STR}), _describe_types, True),
    ("connect_source", "Connect any data source in one call: checks the fields, tests, saves (or updates the same name) "
     "and lists its tables. import: true for every table, or a list of names; folder like 'Project/Sales'.",
     S({"name": STR, "type": STR, "config": OBJ, "import": {"type": ["boolean", "array"], "items": STR},
        "folder": STR, "folder_by_schema": BOOL, "mode": STR}, ("name", "type", "config")), _connect, False),
    ("list_source_tables", "List the tables a saved source offers.", S({"source_id": STR}, ("source_id",)),
     lambda api, a: api.get(f"/api/sources/{a['source_id']}/discover"), True),
    ("import_tables", "Add tables of a source as datasets, many in one call (omit tables = all of them). folder like "
     "'Project/Sales'; folder_by_schema adds a subfolder per schema; mode link (live, databases only) or copy.",
     S({"source_id": STR, "tables": STRS, "folder": STR, "folder_by_schema": BOOL, "mode": STR}, ("source_id",)),
     lambda api, a: api.post(f"/api/sources/{a['source_id']}/import",
                             {k: a[k] for k in ("tables", "folder", "folder_by_schema", "mode") if a.get(k)}), False),
    ("upload_rows", "Create a dataset from JSON rows you already have (for databases Dashtor can't reach).",
     S({"name": STR, "rows": OBJS, "folder": STR}, ("name", "rows")), _upload_rows, False),
    ("organize_datasets", "Move, rename or describe many datasets: moves [{dataset: id or name, folder?, name?, "
     "description?}]. folder '' = top level.",
     S({"moves": OBJS}, ("moves",)), lambda api, a: api.post("/api/datasets/organize", {"moves": a["moves"]}), False),
    ("rename_folder", "Rename or move a folder and everything in it (new_name '' = move contents to the top).",
     S({"folder": STR, "new_name": STR}, ("folder",)),
     lambda api, a: api.post("/api/datasets/folders/rename", {"folder": a["folder"], "new_name": a.get("new_name")}), False),
]
