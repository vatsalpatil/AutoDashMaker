"""An AI over MCP can discover every source type and connect + import one in a single call (fake vendor APIs)."""
import json
import os
import sys
import tempfile
from pathlib import Path

d = tempfile.mkdtemp()
os.environ.update(DASHTOR_ENV_FILE="", AUTH_ENABLED="false", DISK_USAGE_LIMIT_PCT="99", METADATA_DB=f"{d}/m.duckdb",
                  ANALYTICS_DB=f"{d}/a.duckdb", UPLOAD_DIR=f"{d}/up")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from Main import app  # noqa: E402
from app.connectors import apps  # noqa: E402
from app.connectors.registry import CONNECTOR_TYPES  # noqa: E402
from app.services.mcp import source_types  # noqa: E402


def fake(req):
    if req.headers["authorization"] == "Basic YmFkOg==":   # the key "bad"
        return httpx.Response(401, json={"error": "no"})
    return httpx.Response(200, json={"data": [{"id": "1", "created": 1700000000}], "has_more": False})


apps.safe_client = lambda **kw: httpx.Client(transport=httpx.MockTransport(fake))


def test_every_type_is_described():
    described = set(source_types.SOURCE_TYPES) | set(source_types.NOT_CONNECTABLE)
    assert not set(CONNECTOR_TYPES) - described, set(CONNECTOR_TYPES) - described
    assert source_types.missing_fields("powerbi", {"access_token": "x"}) == []
    assert source_types.missing_fields("razorpay", {"key_id": "a"}) == ["key_secret"]


def test_connect_over_mcp():
    with TestClient(app) as c:
        made = c.post("/api/access-tokens", json={"name": "t"}).json()
        assert made.get("token"), made

        def call(name, args):
            r = c.post("/api/mcp", headers={"Authorization": f"Bearer {made['token']}"},
                       json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}})
            out = r.json()["result"]
            assert not out["isError"], out
            return json.loads(out["content"][0]["text"])

        assert "stripe" in call("describe_source_types", {})["types"]
        assert "add=stripe" in json.dumps(call("describe_source_types", {"type": "stripe"}))
        assert call("connect_source", {"name": "s", "type": "stripe", "config": {}})["missing"] == ["api_key"]
        bad = call("connect_source", {"name": "s", "type": "stripe", "config": {"api_key": "bad"}})
        assert not bad["saved"] and "401" in bad["error"] and not call("list_sources", {})

        args = {"name": "s", "type": "stripe", "config": {"api_key": "s3cret"}, "import": ["charges"], "folder": "Money"}
        first = call("connect_source", args)
        assert first["saved"] and first["import"]["imported"][0]["folder"] == "Money", first
        again = call("connect_source", args)
        assert again["updated_existing"] and again["import"]["skipped"] == ["charges"], again
        assert len(call("list_sources", {})) == 1 and "s3cret" not in json.dumps([first, again])


if __name__ == "__main__":
    test_every_type_is_described()
    test_connect_over_mcp()
    print("ok")
