"""Delivery channels: secrets sealed and never returned, sends recorded, alerts and failures broadcast, no flooding."""
from helpers import isolated
isolated()

from fastapi import HTTPException

from app.core.store import store
from app.routers.channels import ChannelIn, create_channel, list_channels
from app.services import channels
from app.domains.monitor.alerts import evaluate_alert

user = {"email": "me@example.com"}
sent: list = []
channels.deliver = lambda kind, cfg, subject, text: sent.append((kind, cfg, text))

c = create_channel(ChannelIn(kind="telegram", config={"bot_token": "123:SECRET", "chat_id": "42"}), user)
assert "SECRET" not in str(c) and "SECRET" not in str(list_channels())
e = create_channel(ChannelIn(kind="email", config={"to": "stranger@example.com"}), user)
assert e["target"] == "me@example.com"
try:
    create_channel(ChannelIn(kind="slack"), user)
    raise AssertionError("missing url accepted")
except HTTPException as ex:
    assert ex.status_code == 400

a = store.insert("alerts", {"name": "high", "metric_sql": "SELECT 5", "operator": "gt", "threshold": 1.0, "schedule_minutes": 60,
                            "channel": "in_app", "active": True})
evaluate_alert(a)
assert sorted(k for k, _, _ in sent) == ["email", "telegram"], sent
assert any(cfg.get("bot_token") == "123:SECRET" for _, cfg, _ in sent)

channels.MAX_PER_HOUR = 1
channels.broadcast("x", "y")
assert len(sent) == 2 and all(r["last_error"] for r in list_channels())
print("test_channels OK")
