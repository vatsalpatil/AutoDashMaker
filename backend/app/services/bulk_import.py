"""Add many tables of a connected source in one go, filed into folders."""
from __future__ import annotations

from typing import Any

from ..connectors import ConnectorError, get_connector
from ..core.store import store
from . import dataset_meta
from .ingest import ingest_source

LINKABLE = ("mysql", "postgres", "sqlite")   # can be queried live: adding them copies nothing
MAX_TABLES = 200


def object_path(source_type: str, name: str) -> list[str]:
    """Folders a table sits in, then its own name ('catalog.schema.table' -> 3 parts)."""
    if source_type in ("postgres", "mysql", "databricks"):
        return name.split(".")
    if source_type == "s3":   # 'exports/2026/orders.csv' -> exports, 2026, orders; a folder table is named after its folder
        parts = name.split("/**/")[0].split("/")
        return parts if "/**/" in name else [*parts[:-1], parts[-1].split(".")[0]]
    if source_type == "powerbi" and "/" in name:
        return name.rsplit("/", 1)
    return [name]


def import_tables(src: dict, tables: list[str] | None = None, folder: str | None = None,
                  mode: str | None = None, folder_by_schema: bool = False) -> dict[str, Any]:
    """`tables` empty = every table the source lists. Already-added tables are skipped; one failing table
    does not stop the rest. `mode` link (databases, instant, nothing copied) or copy."""
    mode = mode or ("link" if src["type"] in LINKABLE else "copy")
    if mode == "link" and src["type"] not in LINKABLE:
        raise ConnectorError("only PostgreSQL, MySQL and SQLite tables can be linked live; use mode 'copy'")
    folder = dataset_meta.clean_folder(folder)
    names = tables or [t["name"] for t in get_connector(src["type"], src["config"]).discover()]
    have = {d.get("source_object") or d["name"] for d in store.list("datasets", order=None) if d.get("source_id") == src["id"]}
    todo = [n for n in dict.fromkeys(names) if n not in have]
    out: dict[str, Any] = {"imported": [], "skipped": [n for n in names if n in have], "errors": [],
                           "not_attempted": todo[MAX_TABLES:]}
    for name in todo[:MAX_TABLES]:
        *parents, leaf = object_path(src["type"], name)
        try:
            where = dataset_meta.clean_folder("/".join([folder or "", *(parents if folder_by_schema else [])]))
            wanted = dataset_meta.unique_name(leaf)
            if mode == "link":
                from .remote import link_source
                ds = link_source(src, name, wanted)
            else:
                ds = ingest_source(src, wanted, discover_name=name)
            if where:
                dataset_meta.apply(ds["id"], folder=where)
        except (ConnectorError, dataset_meta.MetaError) as e:
            out["errors"].append({"table": name, "error": str(e)[:300]})
            continue
        out["imported"].append({"table": name, "dataset_id": ds["id"], "name": ds["name"], "folder": where, "rows": ds.get("row_count")})
    return out
