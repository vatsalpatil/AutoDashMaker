"""Data source CRUD + connection testing + discovery."""
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeout
from typing import Any

import uuid
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile
from pydantic import BaseModel

from ..connectors import get_connector, ConnectorError
from ..connectors.tls import CERT_EXTENSIONS, MAX_CERT_BYTES, cert_dir
from ..core.secret_fields import public_source, restore
from ..core.store import store
from ..services import audit, bulk_import, source_config, workbooks
from ..core import tenant

router = APIRouter(prefix="/api/sources", tags=["sources"])


class SourceIn(BaseModel):
    name: str
    type: str  # file | postgres | rest
    config: dict[str, Any] = {}
    source_id: str | None = None   # set when testing an edited source: masked secrets come from the stored config


def _prepared(body: SourceIn, stored: dict | None = None) -> tuple[str, dict]:
    """(type, config) ready to use: masked secrets restored, a connection URL split into fields, the type checked."""
    try:
        kind, config = source_config.normalize(body.type, restore(body.config, stored))
    except ConnectorError as e:
        raise HTTPException(400, str(e))
    _known_type(kind)
    return kind, config


class ImportIn(BaseModel):
    tables: list[str] | None = None   # empty = every table
    folder: str | None = None
    mode: str | None = None           # link | copy (default: link where possible)
    folder_by_schema: bool = False


def _known_type(t: str) -> None:
    from ..connectors.registry import CONNECTOR_TYPES
    if t not in CONNECTOR_TYPES:
        raise HTTPException(400, f"unsupported source type '{t}'; one of: {', '.join(CONNECTOR_TYPES)}")


@router.get("")
def list_sources():
    return [public_source(s) for s in store.list("datasources")]


@router.post("")
def create_source(body: SourceIn):
    kind, config = _prepared(body)
    src = store.insert("datasources", {"name": body.name, "type": kind, "config": config})
    audit.record("source.create", entity_type="source", entity_id=src["id"], detail=f"{body.name} ({kind})")
    return public_source(src)


@router.post("/files")
async def upload_cert(file: UploadFile):
    """Store a certificate/key file (.pem, .crt, .key …) for a database connection and return its server path."""
    name = Path((file.filename or "").replace("\\", "/")).name
    if Path(name).suffix.lower() not in CERT_EXTENSIONS:
        raise HTTPException(400, f"unsupported file type; allowed: {', '.join(sorted(CERT_EXTENSIONS))}")
    data = await file.read(MAX_CERT_BYTES + 1)
    if not data or len(data) > MAX_CERT_BYTES:
        raise HTTPException(400, "certificate file is empty or larger than 64 KB")
    safe = "".join(ch if ch.isalnum() or ch in "._-" else "_" for ch in name)
    dest = cert_dir() / f"{uuid.uuid4().hex[:8]}_{safe}"
    dest.write_bytes(data)
    audit.record("source.cert", detail=f"uploaded {name}")
    return {"path": str(dest), "name": name}


@router.post("/inspect")
def inspect_file(file: UploadFile):
    """Sheet names of a workbook about to be uploaded, so the user can pick which become datasets. Nothing is kept."""
    try:
        return {"sheets": workbooks.sheet_names(file.filename or "", file.file)}
    except ConnectorError as e:
        raise HTTPException(400, str(e))


def _stored_upload(src: dict, datasets: list[dict]) -> str | None:
    """For an uploaded file whose original is gone: a note when every dataset from it is safely stored, else None."""
    if src.get("type") != "file":
        return None
    from ..services import columnar
    mine = [d for d in datasets if d.get("source_id") == src["id"] and d.get("physical_name")]
    if mine and all(columnar.parquet_path(d["physical_name"]).exists() for d in mine):
        path = (src.get("config") or {}).get("path") if isinstance(src.get("config"), dict) else None
        from pathlib import Path
        if not path or not Path(path).exists():
            return "Stored in Dashtor (the uploaded original is not kept)"
    return None


@router.get("/health")
def sources_health(check: bool = True, files: bool = True, limit: int | None = None, offset: int = 0):
    """One-glance connectivity view: live-tests the sources (in parallel, 10s cap each) and joins them with their
    datasets' freshness / last refresh error. `limit`/`offset` test one page only; `files=false` leaves out uploads."""
    sources = [s for s in store.list("datasources", order="name") if files or s["type"] != "file"]
    total = len(sources)
    if limit is not None:
        sources = sources[max(offset, 0):max(offset, 0) + max(limit, 0)]
    datasets = store.list("datasets", order=None)

    def probe(src: dict) -> dict[str, Any]:
        t0 = time.perf_counter()
        stored = _stored_upload(src, datasets)
        if stored:   # hosted mode deletes uploaded originals after import (D24): the data lives in Dashtor's own copy
            return {"ok": True, "detail": stored, "latency_ms": 0.0}
        try:
            res = get_connector(src["type"], src["config"]).test_connection()
        except Exception as e:
            res = {"ok": False, "detail": str(e)[:300]}
        return {**res, "latency_ms": round((time.perf_counter() - t0) * 1000, 1)}

    results: dict[str, dict[str, Any]] = {}
    if check and sources:
        pool = ThreadPoolExecutor(max_workers=4)
        run_probe = tenant.bind(probe)  # worker threads don't inherit the caller's workspace
        futures = {s["id"]: pool.submit(run_probe, s) for s in sources}
        for sid, fut in futures.items():
            try:
                results[sid] = fut.result(timeout=10)
            except FuturesTimeout:
                results[sid] = {"ok": False, "detail": "timed out after 10s", "latency_ms": 10000.0}
        pool.shutdown(wait=False)

    out = []
    for s in sources:
        dss = [d for d in datasets if d.get("source_id") == s["id"]]
        errors = [d["last_refresh_error"] for d in dss if d.get("last_refresh_error")]
        out.append({
            "id": s["id"], "name": s["name"], "type": s["type"],
            "connection": results.get(s["id"]),  # None when check=false
            "dataset_count": len(dss),
            "auto_refresh_datasets": sum(1 for d in dss if d.get("auto_refresh")),
            "last_refresh_error": errors[0] if errors else None,
        })
    return {"sources": out, "total": total}


@router.post("/test")
def test_connection(body: SourceIn):
    stored = store.get("datasources", body.source_id) if body.source_id else None
    return get_connector(*_prepared(body, (stored or {}).get("config"))).test_connection()


@router.get("/{source_id}/discover")
def discover(source_id: str):
    src = store.get("datasources", source_id)
    if not src:
        raise HTTPException(404, "source not found")
    try:
        return {"items": get_connector(src["type"], src["config"]).discover()}
    except ConnectorError as e:
        raise HTTPException(400, str(e))


@router.post("/{source_id}/import")
def import_tables(source_id: str, body: ImportIn):
    """Add many (or all) of a source's tables as datasets in one call, filed into folders."""
    src = store.get("datasources", source_id)
    if not src:
        raise HTTPException(404, "source not found")
    try:
        return bulk_import.import_tables(src, body.tables, body.folder, body.mode, body.folder_by_schema)
    except (ConnectorError, ValueError) as e:
        raise HTTPException(400, str(e))


@router.patch("/{source_id}")
def update_source(source_id: str, body: SourceIn):
    """Edit a source — including rotating credentials."""
    src = store.get("datasources", source_id)
    if not src:
        raise HTTPException(404, "source not found")
    _, config = _prepared(body, src.get("config"))
    store.update("datasources", source_id, {"name": body.name, "config": config})
    from ..services.remote import invalidate  # linked datasets read the source's config on every query
    invalidate()
    audit.record("source.update", entity_type="source", entity_id=source_id, detail=body.name)
    return public_source(store.get("datasources", source_id))


@router.post("/{source_id}/test-saved")
def test_saved(source_id: str):
    """Re-test a saved source with its current credentials."""
    src = store.get("datasources", source_id)
    if not src:
        raise HTTPException(404, "source not found")
    return get_connector(src["type"], src["config"]).test_connection()


@router.delete("/{source_id}")
def delete_source(source_id: str):
    store.delete("datasources", source_id)
    audit.record("source.delete", entity_type="source", entity_id=source_id)
    return {"ok": True}
