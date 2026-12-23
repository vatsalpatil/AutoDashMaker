"""Incoming webhooks: another app POSTs JSON rows to a secret URL and they are appended to a dataset.

The secret is shown once and only its hash is stored. Rows are kept as NDJSON behind a normal file source, so the
dataset refreshes, profiles and queries like any other.
"""
from __future__ import annotations

import hashlib
import secrets
import threading
import time
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

from ..connectors import ConnectorError
from ..core import tenant
from ..core.native import flat_ndjson
from ..core.store import store
from .ingest import ingest_source, new_source, refresh_dataset

PREFIX = "dhk_"
MAX_BODY = 1_000_000
MAX_ROWS_PER_PUSH = 1000
MAX_FILE = 50_000_000
PER_MIN = 60
_calls: dict[str, list[float]] = {}
_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)


class HookError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status, self.detail = status, detail


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> str:
    return PREFIX + secrets.token_urlsafe(32)


def find(token: str) -> dict[str, Any]:
    with tenant.all_workspaces():
        rows = store.execute("SELECT * FROM hooks WHERE token_hash = ?", [digest(token)])
    if not rows:
        raise HookError(404, "unknown webhook")
    hook = rows[0]
    now = time.monotonic()
    recent = [t for t in _calls.get(hook["id"], []) if t > now - 60]
    if len(recent) >= PER_MIN:
        raise HookError(429, f"at most {PER_MIN} requests a minute")
    _calls[hook["id"]] = [*recent, now]
    return hook


def push(hook: dict[str, Any], records: list[dict[str, Any]]) -> dict[str, Any]:
    """Append the rows and rebuild the dataset (runs inside the hook owner's workspace)."""
    if not records or len(records) > MAX_ROWS_PER_PUSH or not all(isinstance(r, dict) for r in records):
        raise HookError(400, f"send one JSON object or a list of 1 to {MAX_ROWS_PER_PUSH} objects")
    lines = flat_ndjson(records, "_").rstrip(b"\n") + b"\n"
    with _locks[hook["id"]]:
        hook = store.get("hooks", hook["id"])
        if hook.get("dataset_id") and not store.get("datasets", hook["dataset_id"]):
            raise HookError(410, "this webhook's dataset was deleted; create a new webhook")
        path = tenant.upload_dir() / (hook.get("file_name") or f"hook_{uuid.uuid4().hex[:12]}.json")
        path.parent.mkdir(parents=True, exist_ok=True)
        size = path.stat().st_size if path.exists() else 0
        if size + len(lines) > MAX_FILE:
            raise HookError(413, "this webhook is full (50 MB); create a new one")
        with open(path, "ab") as f:
            f.write(lines)
        try:
            if hook.get("dataset_id"):
                ds = refresh_dataset(hook["dataset_id"])
            else:
                with new_source({"name": hook["name"], "type": "file", "config": {"path": str(path)}}) as src:
                    ds = ingest_source(src, hook["name"])
        except Exception as e:   # a row that breaks the import must not poison every later push
            with open(path, "rb+") as f:
                f.truncate(size)
            if isinstance(e, ConnectorError):
                raise HookError(400, str(e)) from e
            raise
        store.update("hooks", hook["id"], {"dataset_id": ds["id"], "file_name": path.name, "last_at": datetime.now(timezone.utc)})
    return {"ok": True, "received": len(records), "total_rows": ds["row_count"]}
