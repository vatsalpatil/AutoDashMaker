"""MCP tools for bringing data in and keeping it tidy: connect, import many tables, folders, push rows."""
from __future__ import annotations

from .schema import BOOL, OBJ, OBJS, STR, STRS, Api, S

DATA_GUIDE = """
Bringing data in (do this in as few calls as possible):
a) You know the user's database connection (e.g. from their project's .env or their database tool): call
   connect_source with type 'database' and config {url: 'postgresql://…' or 'mysql://…'}. It tests the connection,
   saves it and returns the tables. Tell the user you are sending these credentials to Dashtor first, and prefer a
   read-only database user. Never invent credentials.
b) Then import_tables once with every table you need (or none = all), a folder, and folder_by_schema if useful.
   Databases are linked live by default (instant, always current); mode 'copy' stores the rows.
c) The database is only on the user's machine or private network (Dashtor cannot reach localhost): read the rows
   with your own database tool and send them with upload_rows (one call per table, a few thousand rows each).
Folders: any path like 'Project/Sales/Raw'. organize_datasets moves or renames many at once, rename_folder a whole
folder. Look at list_datasets first and follow the folder structure the user already has."""


async def _connect(api: Api, a: dict) -> dict:
    body = {"name": a["name"], "type": a["type"], "config": a.get("config") or {}}
    if "url" in body["config"] and body["type"] in ("database", "postgres", "mysql"):
        body["config"] = {**body["config"], "connection_url": body["config"].pop("url")}
    check = await api.post("/api/sources/test", body)
    if not check.get("ok"):
        return {"saved": False, "error": check.get("detail") or check}
    src = await api.post("/api/sources", body)
    return {"saved": True, "source": src, "tables": (await api.get(f"/api/sources/{src['id']}/discover")).get("items")}


async def _upload_rows(api: Api, a: dict) -> dict:
    return await api.post("/api/studio/records-to-dataset",
                          {"name": a["name"], "records": a["rows"], "folder": a.get("folder")})


DATA_TOOLS = [
    ("connect_source", "Connect a data source: tests it first, saves it only if it works, returns its tables. "
     "type database (config {url}) | postgres | mysql (host, port, database, user, password, ssl_mode) | databricks "
     "(host, warehouse_id, token, catalog) | powerbi (tenant_id, client_id, client_secret, workspace_id) | rest "
     "(url, method, headers) | graphql (url, query) | url | gsheets (url) | sqlite (path) | s3 (url s3://bucket/folder, "
     "access_key, secret_key, endpoint, region) | razorpay (key_id, key_secret) | stripe (api_key) | hubspot (token) | "
     "github (token, repo) | woocommerce (store_url, consumer_key, consumer_secret).",
     S({"name": STR, "type": STR, "config": OBJ}, ("name", "type", "config")), _connect, False),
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
