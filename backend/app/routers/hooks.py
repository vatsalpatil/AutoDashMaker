"""Incoming webhooks: manage them (signed in) and receive rows (public, by secret token)."""
from __future__ import annotations

import json

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..core import tenant
from ..core.store import DEFAULT_WS, store
from ..services import hooks

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])
public_router = APIRouter(prefix="/api/hooks", tags=["webhooks"])
MAX_HOOKS = 20


class HookIn(BaseModel):
    name: str


def _public(h: dict) -> dict:
    return {k: h.get(k) for k in ("id", "name", "prefix", "dataset_id", "last_at", "created_at")}


@router.get("")
def list_hooks():
    return [_public(h) for h in store.list("hooks")]


@router.post("")
def create_hook(body: HookIn):
    name = body.name.strip()[:60]
    if not name:
        raise HTTPException(400, "give the webhook a name")
    if len(store.list("hooks")) >= MAX_HOOKS:
        raise HTTPException(400, f"At most {MAX_HOOKS} webhooks.")
    token = hooks.new_token()
    row = store.insert("hooks", {"workspace_id": DEFAULT_WS, "name": name, "token_hash": hooks.digest(token), "prefix": token[:10]})
    return {**_public(row), "path": f"/api/hooks/{token}"}   # the only time the secret is returned


@router.delete("/{hook_id}")
def delete_hook(hook_id: str):
    if store.get("hooks", hook_id):
        store.delete("hooks", hook_id)
    return {"ok": True}


@public_router.post("/{token}")
async def receive(token: str, request: Request):
    try:
        hook = hooks.find(token)
        raw = b""
        async for chunk in request.stream():
            raw += chunk
            if len(raw) > hooks.MAX_BODY:
                raise hooks.HookError(413, "body over 1 MB")
        try:
            body = json.loads(raw)
        except ValueError:
            raise hooks.HookError(400, "body must be JSON")
        records = body if isinstance(body, list) else [body]
        return await run_in_threadpool(tenant.run_as, hook["workspace_id"], hooks.push, hook, records)
    except hooks.HookError as e:
        raise HTTPException(e.status, e.detail)
