"""MCP one-call builder: the layout leaves no holes, and a whole dashboard can be built and checked over MCP."""
import os
import sys
import tempfile
from pathlib import Path

d = tempfile.mkdtemp()
os.environ.update(DASHTOR_ENV_FILE="", AUTH_ENABLED="false", DISK_USAGE_LIMIT_PCT="99", METADATA_DB=f"{d}/m.duckdb",
                  ANALYTICS_DB=f"{d}/a.duckdb", UPLOAD_DIR=f"{d}/up")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.lifecycle import _next_slot  # noqa: E402
from app.services.mcp.build import layout  # noqa: E402

charts = [{"type": "kpi"}] * 6 + [{"type": "line", "rows": 12}, {"type": "bar", "rows": 5}, {"type": "pie", "rows": 4},
                                   {"type": "bar", "rows": 3}]
pos = layout(charts)
rows: dict[int, int] = {}
for p in pos:
    rows[p["y"]] = rows.get(p["y"], 0) + p["w"]
assert set(rows.values()) == {12}, rows   # every row is full
assert [p["w"] for p in pos[:6]] == [4] * 6 and pos[6]["w"] == 12 and pos[-1]["w"] == 12, pos
assert _next_slot([]) == {"x": 0, "y": 0, "w": 6, "h": 4}
assert _next_slot([{"x": 0, "y": 0, "w": 6, "h": 5}]) == {"x": 6, "y": 0, "w": 6, "h": 5}
assert _next_slot([{"x": 0, "y": 0, "w": 12, "h": 2}])["y"] == 2

from fastapi.testclient import TestClient  # noqa: E402

from Main import app  # noqa: E402

with TestClient(app) as c:
    token = c.post("/api/access-tokens", json={"name": "t"}).json().get("token")
    if token:
        def call(name, args):
            r = c.post("/api/mcp", headers={"Authorization": f"Bearer {token}"},
                       json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}})
            out = r.json()["result"]
            assert not out["isError"], out
            return __import__("json").loads(out["content"][0]["text"])

        made = call("build_dashboard", {"name": "D", "pages": [{"name": "One", "charts": [
            {"name": "Total", "sql": "SELECT 5 AS value", "type": "kpi"},
            {"name": "By g", "sql": "SELECT * FROM (VALUES ('a', 1), ('b', 2)) t(g, v)"},
            {"name": "Broken", "sql": "SELECT nope FROM missing"},
            {"name": "Bad column", "sql": "SELECT 1 AS v", "type": "bar", "encoding": {"x": "zz", "y": "v"}}]}]})
        assert made["charts_added"] == 2 and len(made["errors"]) == 2, made
        assert call("check_dashboard", {"dashboard_id": made["dashboard_id"]}) == {"checked": 2, "problems": []}
    else:
        print("SKIP end-to-end: no token without sign-in")
print("OK")
