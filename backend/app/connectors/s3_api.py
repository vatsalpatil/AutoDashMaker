"""The two S3 calls the object-storage connector needs (list, download), signed with AWS Signature V4.

Plain httpx on purpose: every request and redirect passes the network guard (`safe_client`), which an engine-level
S3 reader would bypass. Works with any S3-compatible store (AWS, Cloudflare R2, GCS interoperability, MinIO…)."""
from __future__ import annotations

import hashlib
import hmac
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator
from urllib.parse import quote, urlsplit

from ..core.netguard import safe_client
from .base import ConnectorError, http_retry

EMPTY_SHA = hashlib.sha256(b"").hexdigest()


def sign(method: str, url: str, headers: dict[str, str], access_key: str, secret_key: str, region: str,
         now: datetime) -> dict[str, str]:
    """`headers` plus the SigV4 ones. `url` must already be percent-encoded."""
    parts = urlsplit(url)
    stamp, day = now.strftime("%Y%m%dT%H%M%SZ"), now.strftime("%Y%m%d")
    signed = {**{k.lower(): v for k, v in headers.items()}, "host": parts.netloc, "x-amz-date": stamp}
    signed.setdefault("x-amz-content-sha256", EMPTY_SHA)
    names = sorted(signed)
    query = "&".join(sorted(p if "=" in p else p + "=" for p in parts.query.split("&") if p))
    canonical = "\n".join([method, parts.path or "/", query, "".join(f"{n}:{signed[n].strip()}\n" for n in names),
                           ";".join(names), signed["x-amz-content-sha256"]])
    scope = f"{day}/{region}/s3/aws4_request"
    to_sign = "\n".join(["AWS4-HMAC-SHA256", stamp, scope, hashlib.sha256(canonical.encode()).hexdigest()])
    key = ("AWS4" + secret_key).encode()
    for piece in (day, region, "s3", "aws4_request"):
        key = hmac.new(key, piece.encode(), hashlib.sha256).digest()
    signature = hmac.new(key, to_sign.encode(), hashlib.sha256).hexdigest()
    signed["authorization"] = (f"AWS4-HMAC-SHA256 Credential={access_key}/{scope},"
                               f"SignedHeaders={';'.join(names)},Signature={signature}")
    del signed["host"]   # httpx sets it
    return signed


class Bucket:
    def __init__(self, bucket: str, access_key: str = "", secret_key: str = "", region: str = "", endpoint: str = ""):
        self.access_key, self.secret_key = access_key, secret_key
        endpoint = endpoint.strip().rstrip("/")
        if endpoint:   # S3-compatible stores: path style
            if "://" not in endpoint:
                endpoint = "https://" + endpoint
            self.region = region or "auto"
            self.base = f"{endpoint}/{quote(bucket)}"
        else:
            self.region = region or "us-east-1"
            self.base = f"https://{bucket}.s3.{self.region}.amazonaws.com"

    def _headers(self, url: str) -> dict[str, str]:
        if not self.access_key:   # public bucket: anonymous request
            return {}
        return sign("GET", url, {}, self.access_key, self.secret_key, self.region, datetime.now(timezone.utc))

    @staticmethod
    def _fail(status: int, body: str) -> ConnectorError:
        try:
            root = ET.fromstring(body)
            detail = f"{root.findtext('Code')}: {root.findtext('Message')}"
        except ET.ParseError:
            detail = body[:200]
        return ConnectorError(f"storage said {status} {detail}")

    def list(self, prefix: str, limit: int = 5000) -> Iterator[tuple[str, int]]:
        """(key, size) under `prefix`, following continuation tokens, at most `limit`."""
        token, count = None, 0
        with safe_client(timeout=60) as client:
            while True:
                query = {"list-type": "2", "prefix": prefix, **({"continuation-token": token} if token else {})}
                url = self.base + "/?" + "&".join(f"{k}={quote(v, safe='-_.~')}" for k, v in sorted(query.items()))
                resp = http_retry(lambda: client.get(url, headers=self._headers(url)))
                if resp.status_code != 200:
                    raise self._fail(resp.status_code, resp.text)
                try:
                    root = ET.fromstring(resp.content)
                except ET.ParseError as e:
                    raise ConnectorError("the endpoint did not answer like an S3 bucket listing") from e
                ns = root.tag[:root.tag.index("}") + 1] if root.tag.startswith("{") else ""
                for item in root.findall(f"{ns}Contents"):
                    yield item.findtext(f"{ns}Key") or "", int(item.findtext(f"{ns}Size") or 0)
                    count += 1
                    if count >= limit:
                        return
                token = root.findtext(f"{ns}NextContinuationToken")
                if not token:
                    return

    def download(self, key: str, dest: Path, budget: int) -> int:
        """Stream one object to `dest`; refuses to write more than `budget` bytes. Returns the size."""
        url = f"{self.base}/{quote(key, safe='/-_.~')}"
        with safe_client(timeout=300) as client:
            with client.stream("GET", url, headers=self._headers(url)) as resp:
                if resp.status_code != 200:
                    raise self._fail(resp.status_code, resp.read().decode(errors="replace"))
                size = 0
                with dest.open("wb") as f:
                    for chunk in resp.iter_bytes():
                        size += len(chunk)
                        if size > budget:
                            raise ConnectorError("these files are larger than one dataset import allows")
                        f.write(chunk)
        return size
