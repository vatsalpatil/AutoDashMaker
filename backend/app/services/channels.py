"""Send alert and report messages outside the app: email, Slack/Teams webhook, Telegram bot, WhatsApp (Twilio).

Every channel uses the user's own credentials, and email goes only to the account's own address, so the server can't be
used to message strangers. Sending never raises into the scheduler; the last failure is kept on the channel.
"""
from __future__ import annotations

import json
import logging
import time
from typing import Any

import httpx

from ..core.netguard import NetworkBlocked, safe_client
from ..core.security import redact_secrets
from ..core.store import store
from .account import delivery

log = logging.getLogger("channels")
FIELDS = {"email": (), "slack": ("url",), "telegram": ("bot_token", "chat_id"), "whatsapp": ("account_sid", "auth_token", "sender", "to")}
MAX_PER_HOUR = 30      # per channel: a noisy alert must not flood a phone or run up a Twilio bill
_sent: dict[str, list[float]] = {}


def config_of(channel: dict[str, Any]) -> dict[str, str]:
    raw = channel.get("config") or "{}"
    return raw if isinstance(raw, dict) else json.loads(raw)


def deliver(kind: str, cfg: dict[str, str], subject: str, text: str) -> None:
    """One message on one channel; raises with a short reason when it can't be sent."""
    if kind == "email":
        if delivery.email_mode() != "smtp":
            raise RuntimeError("This server has no email (SMTP) set up.")
        delivery.send_email(cfg["to"], subject, text)
        return
    with safe_client(timeout=10) as client:
        if kind == "slack":
            r = client.post(cfg["url"], json={"text": f"{subject}\n{text}"})
        elif kind == "telegram":
            r = client.post(f"https://api.telegram.org/bot{cfg['bot_token']}/sendMessage", json={"chat_id": cfg["chat_id"], "text": f"{subject}\n{text}"})
        else:
            to, sender = (v if v.startswith("whatsapp:") else f"whatsapp:{v}" for v in (cfg["to"], cfg["sender"]))
            r = client.post(f"https://api.twilio.com/2010-04-01/Accounts/{cfg['account_sid']}/Messages.json",
                            auth=(cfg["account_sid"], cfg["auth_token"]), data={"To": to, "From": sender, "Body": f"{subject}\n{text}"})
    if r.status_code >= 300:
        raise RuntimeError(f"{kind} refused the message ({r.status_code}): {r.text[:150]}")


def attempt(channel: dict[str, Any], subject: str, text: str) -> str | None:
    """Send and record the outcome on the channel. Returns the error, or None when sent."""
    now = time.monotonic()
    recent = [t for t in _sent.get(channel["id"], []) if t > now - 3600]
    error = None
    if len(recent) >= MAX_PER_HOUR:
        error = f"Paused for this hour: more than {MAX_PER_HOUR} messages."
    else:
        _sent[channel["id"]] = [*recent, now]
        try:
            deliver(channel["kind"], config_of(channel), subject, text)
        except (RuntimeError, KeyError, delivery.DeliveryError, NetworkBlocked) as e:
            error = str(e)
        except httpx.HTTPError as e:   # its message holds the URL, which holds the token
            error = f"Could not reach the {channel['kind']} service ({type(e).__name__})."
    if error:
        error = redact_secrets(error)[:300]
        log.warning("channel %s: %s", channel["id"], error)
    store.update("channels", channel["id"], {"last_error": error})
    return error


def broadcast(subject: str, text: str) -> None:
    """Send to every enabled channel of the current workspace."""
    for channel in store.list("channels", where="active = TRUE"):
        attempt(channel, subject, text)
