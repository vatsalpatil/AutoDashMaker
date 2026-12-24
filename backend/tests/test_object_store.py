"""Object storage: AWS's published signature example, then list -> import -> refresh against a fake S3 (no network)."""
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from Main import app  # noqa: E402
from app.connectors import s3_api  # noqa: E402

api = TestClient(app)

FILES = {"data/orders.csv": b"id,total\n1,10\n2,20\n",
         "data/sales/year=2025/a.csv": b"id,amt\n1,5\n",
         "data/sales/year=2026/b.csv": b"id,amt\n2,7\n",
         "data/notes.md": b"ignored"}


def ok(resp):
    assert resp.status_code == 200, (resp.status_code, resp.text)
    return resp.json()


def test_signature():
    """https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html ('GET Object' example)."""
    headers = s3_api.sign("GET", "https://examplebucket.s3.amazonaws.com/test.txt", {"Range": "bytes=0-9"},
                          "AKIAIOSFODNN7EXAMPLE", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", "us-east-1",
                          datetime(2013, 5, 24, tzinfo=timezone.utc))
    assert headers["authorization"].endswith(
        "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"), headers["authorization"]


def handler(req: httpx.Request):
    assert req.headers["authorization"].startswith("AWS4-HMAC-SHA256 Credential=key/")
    if req.url.params.get("list-type") == "2":
        keys = sorted(k for k in FILES if k.startswith(req.url.params["prefix"]))
        first = "continuation-token" not in req.url.params   # two pages
        page = keys[:2] if first else keys[2:]
        more = "<NextContinuationToken>t2</NextContinuationToken>" if first and keys[2:] else ""
        items = "".join(f"<Contents><Key>{k}</Key><Size>{len(FILES[k])}</Size></Contents>" for k in page)
        return httpx.Response(200, text=f'<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">{items}{more}</ListBucketResult>')
    key = unquote(req.url.path).removeprefix("/shop/")
    if key not in FILES:
        return httpx.Response(404, text="<Error><Code>NoSuchKey</Code><Message>gone</Message></Error>")
    return httpx.Response(200, content=FILES[key])


def test_import():
    s3_api.safe_client = lambda **kw: httpx.Client(transport=httpx.MockTransport(handler))
    body = {"name": "lake", "type": "s3", "config": {"url": "s3://shop/data", "endpoint": "https://s3.example.com",
                                                     "access_key": "key", "secret_key": "hush"}}
    assert ok(api.post("/api/sources/test", json=body))["ok"]
    src = ok(api.post("/api/sources", json=body))
    assert "hush" not in str(src)
    names = [i["name"] for i in ok(api.get(f"/api/sources/{src['id']}/discover"))["items"]]
    assert names == ["sales/**/*.csv", "orders.csv", "sales/year=2025/a.csv", "sales/year=2026/b.csv"], names
    out = ok(api.post(f"/api/sources/{src['id']}/import", json={"tables": ["orders.csv", "sales/**/*.csv", "nope.csv"]}))
    assert [i["name"] for i in out["imported"]] == ["orders", "sales"], out
    assert "NoSuchKey" in out["errors"][0]["error"]
    sales = out["imported"][1]["dataset_id"]
    rows = sorted(ok(api.get(f"/api/datasets/{sales}/preview"))["rows"], key=lambda r: r["id"])
    assert [(r["id"], r["amt"], int(r["year"])) for r in rows] == [(1, 5, 2025), (2, 7, 2026)], rows
    FILES["data/sales/year=2026/c.csv"] = b"id,amt\n3,9\n"
    ok(api.post(f"/api/datasets/{sales}/refresh"))
    assert len(ok(api.get(f"/api/datasets/{sales}/preview"))["rows"]) == 3


if __name__ == "__main__":
    test_signature()
    test_import()
    print("ok")
