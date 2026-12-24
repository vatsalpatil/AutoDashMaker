"""Excel / ODS workbooks: list the sheets of a file being added, and import several of them as separate datasets."""
from __future__ import annotations

import re
import tempfile
from pathlib import Path
from typing import Any, BinaryIO

from ..connectors.base import ConnectorError
from ..connectors.files import FileConnector
from ..core import tenant
from ..core.store import store
from . import dataset_meta, quota
from .ingest import ingest_source


def sheet_names(filename: str, stream: BinaryIO) -> list[str]:
    """Sheets of an uploaded workbook ([] for any other file type). The temporary copy is removed at once."""
    ext = Path(filename).suffix.lower()
    if ext not in FileConnector.WORKBOOKS:
        return []
    cap = quota._limit("max_upload_mb") * 1_000_000 if quota.enforced() else None
    with tempfile.TemporaryDirectory(dir=tenant.upload_dir()) as tmp:   # inside the user's folder: path confinement
        path = Path(tmp) / f"inspect{ext}"
        written = 0
        with path.open("wb") as f:
            while chunk := stream.read(1_000_000):
                written += len(chunk)
                if cap and written > cap:
                    raise ConnectorError(f"File is larger than the {quota._limit('max_upload_mb')} MB limit.")
                f.write(chunk)
        return FileConnector({"path": str(path)}).sheets()


def _unique(wanted: str) -> str:
    taken = {d["name"].lower() for d in store.list("datasets", order=None)}
    name, n = wanted[:dataset_meta.MAX_NAME], 1
    while name.lower() in taken:
        n += 1
        name = f"{wanted[:dataset_meta.MAX_NAME - 4]}_{n}"
    return name


def import_sheets(src: dict, base: str, sheets: list[str], folder: str | None) -> dict[str, Any]:
    """One dataset per chosen sheet. Returns the first one plus `datasets` and per-sheet `errors`;
    raises only when nothing could be imported."""
    known = FileConnector(src["config"]).sheets()
    missing = [s for s in sheets if s not in known]
    if missing:
        raise ConnectorError(f"no sheet called '{missing[0]}' in this file")
    folder = dataset_meta.clean_folder(folder)
    done: list[dict] = []
    errors: list[str] = []
    for sheet in sheets:
        wanted = base if len(sheets) == 1 else f"{base}_{re.sub(r'[^0-9A-Za-z]+', '_', sheet).strip('_') or 'sheet'}"
        try:
            ds = ingest_source(src, _unique(wanted), discover_name=sheet)
        except ConnectorError as e:   # e.g. an empty sheet: the others still import
            errors.append(f"{sheet}: {e}")
            continue
        done.append(dataset_meta.apply(ds["id"], folder=folder) if folder else ds)
    if not done:
        raise ConnectorError("; ".join(errors)[:600])
    return {**done[0], "datasets": done, "errors": errors}
