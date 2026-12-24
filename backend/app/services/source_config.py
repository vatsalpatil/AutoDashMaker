"""One-field database setup: a connection URL (what Supabase, Neon, PlanetScale… hand out) -> the separate fields.

Split before anything is stored, so the password lands in `password`, which API responses mask; a whole URL would not be."""
from __future__ import annotations

from typing import Any
from urllib.parse import parse_qs, unquote, urlsplit

from ..connectors.base import ConnectorError

SCHEMES = {"postgres": "postgres", "postgresql": "postgres", "mysql": "mysql", "mariadb": "mysql"}
_URL_KEYS = ("connection_url", "dsn")


def normalize(source_type: str, config: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    """(type, config) with any connection URL replaced by host/port/database/user/password/ssl_mode.
    `source_type` may be 'database': the URL's scheme then decides."""
    key = next((k for k in _URL_KEYS if "://" in str(config.get(k) or "")), None)
    if not key:
        if any("password=" in str(config.get(k) or "") for k in _URL_KEYS):
            raise ConnectorError("use a URL like postgresql://user:password@host:5432/database, or the separate fields")
        return source_type, {k: v for k, v in config.items() if k != "connection_url"}
    try:
        url = urlsplit(str(config[key]).strip())
        port = url.port
    except ValueError:
        raise ConnectorError("that connection URL can't be read; special characters in the password must be %-encoded") from None
    kind = SCHEMES.get(url.scheme.split("+")[0].lower())
    if not kind or source_type not in (kind, "database") or not url.hostname:
        raise ConnectorError("expected a URL like postgresql://user:password@host:5432/database or mysql://…")
    query = {k.lower().replace("-", "_"): v[0] for k, v in parse_qs(url.query).items()}
    out = {k: v for k, v in config.items() if k not in _URL_KEYS}
    out.update(host=url.hostname, port=port or (5432 if kind == "postgres" else 3306),
               database=unquote(url.path.strip("/")) or ("postgres" if kind == "postgres" else "*"),
               user=unquote(url.username or ""), password=unquote(url.password or ""))
    ssl = query.get("sslmode") or query.get("ssl_mode")
    if ssl:
        out["ssl_mode"] = ssl if kind == "postgres" else ssl.upper()
    return kind, out
