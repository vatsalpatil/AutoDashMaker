"""Where alerts, reports and sync failures are sent. Stored secrets are never returned."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..core.auth import require_user
from ..core.netguard import NetworkBlocked, ensure_public_url
from ..core.store import DEFAULT_WS, store
from ..services import channels

router = APIRouter(prefix="/api/channels", tags=["channels"])
MAX_CHANNELS = 10


class ChannelIn(BaseModel):
    kind: str
    name: str = ""
    config: dict[str, str] = {}


def _public(c: dict) -> dict:
    cfg = channels.config_of(c)
    hint = cfg.get("to") or (f"chat {cfg['chat_id']}" if cfg.get("chat_id") else "webhook")
    return {"id": c["id"], "kind": c["kind"], "name": c["name"], "active": c["active"], "target": hint, "last_error": c.get("last_error")}


def _own(channel_id: str) -> dict:
    c = store.get("channels", channel_id)
    if not c:
        raise HTTPException(404, "channel not found")
    return c


@router.get("")
def list_channels():
    return [_public(c) for c in store.list("channels")]


@router.post("")
def create_channel(body: ChannelIn, user: dict = Depends(require_user)):
    if body.kind not in channels.FIELDS:
        raise HTTPException(400, f"kind must be one of {list(channels.FIELDS)}")
    cfg = {k: body.config.get(k, "").strip() for k in channels.FIELDS[body.kind]}
    if missing := [k for k, v in cfg.items() if not v]:
        raise HTTPException(400, f"Fill in: {', '.join(missing)}")
    if body.kind == "email":
        if not user.get("email"):
            raise HTTPException(400, "Sign in with an email address to get email alerts.")
        cfg = {"to": user["email"]}   # only ever the account's own address
    if body.kind == "slack":
        try:
            ensure_public_url(cfg["url"])
        except NetworkBlocked as e:
            raise HTTPException(400, f"webhook: {e}")
    if len(store.list("channels")) >= MAX_CHANNELS:
        raise HTTPException(400, f"At most {MAX_CHANNELS} channels.")
    return _public(store.insert("channels", {"workspace_id": DEFAULT_WS, "kind": body.kind, "name": body.name.strip()[:60] or body.kind.title(),
                                             "config": json.dumps(cfg), "active": True}))


@router.post("/{channel_id}/test")
def test_channel(channel_id: str):
    if error := channels.attempt(_own(channel_id), "Dashtor test", "This channel is working."):
        raise HTTPException(400, error)
    return {"ok": True}


@router.post("/{channel_id}/toggle")
def toggle(channel_id: str):
    store.update("channels", channel_id, {"active": not _own(channel_id)["active"]})
    return _public(_own(channel_id))


@router.delete("/{channel_id}")
def delete_channel(channel_id: str):
    _own(channel_id)
    store.delete("channels", channel_id)
    return {"ok": True}
