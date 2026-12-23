"""One query engine per workspace, all of them under one memory budget.

Each workspace has its own DuckDB file and instance, so a user's SQL can only ever see their own tables. An open
instance keeps a buffer cache up to its memory limit, so only `duckdb_max_open` stay open and each gets an equal share of
`duckdb_total_memory_limit`. Closing frees the memory; the engine object stays and reopens on its next use."""
from __future__ import annotations

import re
import threading
import time
from pathlib import Path
from typing import Any, Callable

import duckdb

from ..core import tenant
from ..core.config import settings

_UNITS = {"KB": 1 / 1024, "MB": 1, "GB": 1024, "TB": 1024 * 1024}


def _megabytes(text: str) -> float | None:
    m = re.fullmatch(r"\s*([\d.]+)\s*([KMGT])I?B\s*", text, re.IGNORECASE)
    return float(m.group(1)) * _UNITS[f"{m.group(2).upper()}B"] if m else None


def memory_share() -> str:
    """The memory limit of one workspace's instance: its own cap, but never more than its part of the total."""
    own, total = _megabytes(settings.duckdb_memory_limit), _megabytes(settings.duckdb_total_memory_limit)
    if own is None or total is None:
        return settings.duckdb_memory_limit
    return f"{int(min(own, total / max(settings.duckdb_max_open, 1)))}MB"


class WorkspaceEngines:
    """`engine` as the rest of the app uses it, routed to the current workspace's own engine. System code (schedulers)
    must enter a workspace first with tenant.run_as(); asking under all_workspaces() is a bug and fails loudly."""

    def __init__(self, factory: Callable[[str], Any]) -> None:
        self._factory = factory
        self._engines: dict[str, Any] = {}
        self._lock = threading.Lock()

    def for_workspace(self, ws: str) -> Any:
        if ws == tenant.ALL:
            raise RuntimeError("engine used outside a workspace: wrap the call in tenant.run_as(workspace_id, ...)")
        with self._lock:
            if ws not in self._engines:
                path = tenant.analytics_path(ws)
                if not Path(path).exists():  # first use by a new user: create their empty analytics file
                    duckdb.connect(path).close()
                self._engines[ws] = self._factory(path)
            eng = self._engines[ws]
            self._trim(eng)
        return eng

    def _trim(self, wanted: Any) -> None:
        """Close instances idle for long, then the longest-unused ones over the limit. A busy one is never closed, so
        more than the limit can be open while that many workspaces are running queries at the same moment."""
        others = sorted((e for e in self._engines.values() if e is not wanted and e.is_open), key=lambda e: e.last_used)
        excess = len(others) + 1 - max(settings.duckdb_max_open, 1)
        stale = time.monotonic() - settings.duckdb_idle_close_s
        for e in others:
            if (excess > 0 or e.last_used < stale) and e.close_if_idle():
                excess -= 1

    def close_workspace(self, ws: str) -> None:
        """Close and forget a workspace's engine (its file is about to be deleted)."""
        with self._lock:
            eng = self._engines.pop(ws, None)
        if eng:
            eng.close()

    def __getattr__(self, name: str) -> Any:
        return getattr(self.for_workspace(tenant.current()), name)
