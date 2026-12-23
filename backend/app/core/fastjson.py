"""Fast JSON replies for big result sets.

FastAPI's default path copies every row through `jsonable_encoder` in Python (~100 ms per 10,000 rows); orjson (Rust)
writes the same JSON in a few ms. Use `@fast_json(router.get(...))` on routes that return rows. The function itself is
returned unchanged, so code that calls it directly still gets the dict."""
from __future__ import annotations

import inspect
from datetime import timedelta
from decimal import Decimal
from functools import wraps
from typing import Any, Callable

import orjson
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse, Response


def _default(v: Any) -> Any:
    """The types orjson does not know, written the way jsonable_encoder writes them."""
    if isinstance(v, Decimal):
        return int(v) if v.as_tuple().exponent >= 0 else float(v)
    if isinstance(v, timedelta):
        return v.total_seconds()
    if isinstance(v, bytes):
        return v.decode()
    raise TypeError


def respond(data: Any) -> Response:
    try:
        return Response(orjson.dumps(data, default=_default, option=orjson.OPT_NON_STR_KEYS), media_type="application/json")
    except TypeError:  # e.g. a HUGEINT beyond 64 bits: take the slow, complete path
        return JSONResponse(jsonable_encoder(data))


def fast_json(register: Callable) -> Callable:
    def decorate(fn: Callable) -> Callable:
        @wraps(fn)
        def endpoint(*args: Any, **kwargs: Any) -> Response:
            return respond(fn(*args, **kwargs))

        # resolved here: FastAPI would otherwise look string annotations up in this module, not the router's
        endpoint.__signature__ = inspect.signature(fn, eval_str=True)
        register(endpoint)
        return fn

    return decorate
