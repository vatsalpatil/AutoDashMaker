"""Input-schema shorthands shared by the MCP tool tables."""
from typing import Any

S = lambda props, req=(): {"type": "object", "properties": props, "required": list(req)}  # noqa: E731
STR, INT, OBJ, BOOL = {"type": "string"}, {"type": "integer"}, {"type": "object"}, {"type": "boolean"}
STRS, OBJS = {"type": "array", "items": STR}, {"type": "array", "items": OBJ}
Api = Any  # server.Api (avoid an import cycle)
