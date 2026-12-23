"""The one door to the Rust module (backend/native). Everything here also works without it (slower), so a machine
with no Rust toolchain can still run Dashtor."""
from __future__ import annotations

import logging
from typing import Any

import orjson

try:
    import dashtor_native as _rust
except ImportError:  # not built: `pip install ./native` from backend/
    _rust = None
    logging.getLogger(__name__).warning("dashtor_native is not installed; using the slower Python code")

AVAILABLE = _rust is not None


def flatten(obj: dict, sep: str = ".", prefix: str = "") -> dict:
    """Nested objects become `a.b` (or `a_b`) columns; lists and empty objects are kept as JSON text."""
    out: dict[str, Any] = {}
    for k, v in obj.items():
        key = f"{prefix}{k}"
        if isinstance(v, dict) and v:
            out.update(flatten(v, sep, key + sep))
        else:
            out[key] = _json_text(v) if isinstance(v, (list, dict)) else v
    return out


def _json_text(value: Any) -> str:
    try:
        return orjson.dumps(value).decode()
    except TypeError:  # an integer beyond 64 bits
        import json
        return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def flat_ndjson(records: list[dict], sep: str = ".") -> bytes:
    """Flattened records as newline-delimited JSON, ready for DuckDB's read_json_auto."""
    if _rust is not None:
        try:
            return _rust.flatten_ndjson(orjson.dumps(records), sep)[0]
        except (TypeError, ValueError):  # something only Python's json can carry (huge integers, very deep nesting)
            pass
    import json
    return "".join(json.dumps(flatten(r, sep)) + "\n" for r in records).encode()
