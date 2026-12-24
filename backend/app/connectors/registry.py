from functools import partial

from .app_specs import APPS
from .apps import AppConnector
from .base import DataConnector
from .databricks import DatabricksConnector
from .files import FileConnector
from .postgres import PostgresConnector
from .powerbi import PowerBIConnector
from .rest import GraphQLConnector, RestConnector
from .mysql import MySQLConnector
from .object_store import ObjectStoreConnector
from .sqlite import SQLiteConnector
from .stream import WebSocketConnector
from .web import UrlConnector

CONNECTOR_TYPES = {
    "file": FileConnector,
    "postgres": PostgresConnector,
    "mysql": MySQLConnector,
    "sqlite": SQLiteConnector,
    "s3": ObjectStoreConnector,
    "databricks": DatabricksConnector,
    "powerbi": PowerBIConnector,
    "rest": RestConnector,
    "graphql": GraphQLConnector,
    "url": UrlConnector,
    "gsheets": UrlConnector,   # same downloader; auto-detects the sheet link
    "websocket": WebSocketConnector,
    **{app: partial(AppConnector, app) for app in APPS},   # razorpay, stripe, hubspot…
}


def get_connector(source_type: str, config: dict) -> DataConnector:
    cls = CONNECTOR_TYPES.get(source_type)
    if not cls:
        raise ValueError(f"unknown connector type: {source_type}")
    return cls(config)
