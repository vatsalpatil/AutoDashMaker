"""Business-app connectors against fake APIs (no real service is contacted): sign-in, every pager, typed columns."""
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from Main import app  # noqa: E402
from app.connectors import apps  # noqa: E402

api = TestClient(app)
apps.PAGE = 2


def fake(handler):
    apps.safe_client = lambda **kw: httpx.Client(transport=httpx.MockTransport(handler))


def ok(resp):
    assert resp.status_code == 200, (resp.status_code, resp.text)
    return resp.json()


def imported(kind, config, table):
    src = ok(api.post("/api/sources", json={"name": kind, "type": kind, "config": config}))
    assert "s3cret" not in str(src), "secret returned to the browser"
    out = ok(api.post(f"/api/sources/{src['id']}/import", json={"tables": [table]}))
    assert not out["errors"], out
    return ok(api.get(f"/api/datasets/{out['imported'][0]['dataset_id']}/preview"))["rows"], src


def test_razorpay_skip_count():
    items = [{"id": f"pay_{i}", "amount": 100 * i, "created_at": 1700000000 + i, "notes": {"a": "b"}} for i in range(5)]

    def handler(req):
        assert req.headers["authorization"].startswith("Basic ")
        count, skip = int(req.url.params["count"]), int(req.url.params["skip"])
        return httpx.Response(200, json={"items": items[skip:skip + count]})

    fake(handler)
    rows, _ = imported("razorpay", {"key_id": "rzp", "key_secret": "s3cret"}, "payments")
    assert [r["id"] for r in rows] == [f"pay_{i}" for i in range(5)]
    assert str(rows[0]["created_at"]).startswith("2023-11-14") and rows[0]["notes_a"] == "b", rows[0]


def test_stripe_starting_after():
    def handler(req):
        after = req.url.params.get("starting_after")
        assert req.url.params["status"] == "all"
        page = [{"id": "s3"}] if after == "s2" else [{"id": "s1"}, {"id": "s2"}]
        return httpx.Response(200, json={"data": page, "has_more": not after})

    fake(handler)
    rows, _ = imported("stripe", {"api_key": "s3cret"}, "subscriptions")
    assert [r["id"] for r in rows] == ["s1", "s2", "s3"]


def test_hubspot_cursor_and_money():
    def handler(req):
        assert req.url.path == "/crm/objects/2026-03/0-3" and req.headers["authorization"] == "Bearer s3cret"
        if req.url.params.get("after"):
            return httpx.Response(200, json={"results": [{"id": "2", "properties": {"amount": None}}]})
        return httpx.Response(200, json={"results": [{"id": "1", "properties": {"amount": "99.5", "dealname": "A"}}],
                                         "paging": {"next": {"after": "x"}}})

    fake(handler)
    rows, _ = imported("hubspot", {"token": "s3cret"}, "deals")
    assert [(r["id"], r["amount"], r["dealname"]) for r in rows] == [("1", 99.5, "A"), ("2", None, None)], rows


def test_github_link_header_stays_on_host():
    def handler(req):
        assert req.url.host == "api.github.com", "token sent to another host"
        if req.url.path == "/repos/a/b/commits":
            return httpx.Response(200, json=[{"sha": "1"}], headers={"link": '<https://evil.example.com/p2>; rel="next"'})
        if req.url.params.get("page") == "2":
            return httpx.Response(200, json=[{"id": 2}])
        return httpx.Response(200, json=[{"id": 1}], headers={"link": '<https://api.github.com/user/repos?page=2>; rel="next"'})

    fake(handler)
    rows, src = imported("github", {"token": "s3cret", "repo": "a/b"}, "repositories")
    assert [r["id"] for r in rows] == [1, 2]
    out = ok(api.post(f"/api/sources/{src['id']}/import", json={"tables": ["commits"]}))
    assert "another host" in out["errors"][0]["error"], out


def test_woocommerce_pages_and_https_only():
    def handler(req):
        page = int(req.url.params["page"])
        return httpx.Response(200, json=[{"id": 1}, {"id": 2}] if page == 1 else [{"id": 3}])

    fake(handler)
    config = {"store_url": "shop.example.com", "consumer_key": "ck", "consumer_secret": "s3cret"}
    assert len(imported("woocommerce", config, "orders")[0]) == 3
    bad = ok(api.post("/api/sources/test", json={"name": "w", "type": "woocommerce", "config": {**config, "store_url": "http://x.com"}}))
    assert not bad["ok"] and "https" in bad["detail"]


def test_bad_key_reads_well():
    fake(lambda req: httpx.Response(401, json={"error": "bad key"}))
    out = ok(api.post("/api/sources/test", json={"name": "s", "type": "stripe", "config": {"api_key": "s3cret"}}))
    assert not out["ok"] and "Stripe said 401" in out["detail"]


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
    print("ok")
