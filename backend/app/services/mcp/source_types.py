"""What an AI needs to connect each source type: the fields, where the user finds them, and what comes out.

`needs` lists alternatives: the source is complete when every field of any one group is filled.
Every registry type has an entry (tests/test_mcp_sources.py fails otherwise)."""
from __future__ import annotations

from typing import Any

_DB = {"host": "server address", "port": "number", "database": "database name", "user": "user (prefer read-only)",
       "password": "password", "ssl_mode": "optional"}


def _t(label: str, needs: list[list[str]], fields: dict[str, str], where: str) -> dict[str, Any]:
    return {"label": label, "needs": needs, "fields": fields, "where_to_find": where}


SOURCE_TYPES: dict[str, dict[str, Any]] = {
    "database": _t("Database by connection string", [["url"]],
                   {"url": "postgresql://user:password@host:5432/db or mysql://…"},
                   "the provider's 'connection string' page (Supabase, Neon, RDS…) or the project's .env"),
    "postgres": _t("PostgreSQL (also Supabase, Neon, Redshift, CockroachDB)", [["host", "database", "user"]], _DB,
                   "database provider's connection details"),
    "mysql": _t("MySQL (also MariaDB, TiDB, PlanetScale)", [["host", "database", "user"]],
                {**_DB, "database": "one name, several separated by commas, or * for all"}, "database provider's connection details"),
    "sqlite": _t("SQLite file on the server", [["path"]], {"path": "absolute path"},
                 "only for self-hosted Dashtor; otherwise read the rows yourself and use upload_rows"),
    "s3": _t("Cloud storage: Amazon S3, R2, Google Cloud Storage, MinIO, B2, Wasabi, Spaces", [["url"]],
             {"url": "s3://bucket/folder", "access_key": "read-only key id", "secret_key": "secret",
              "endpoint": "blank for Amazon; R2 https://<account>.r2.cloudflarestorage.com; GCS https://storage.googleapis.com",
              "region": "Amazon: the bucket's region"},
             "the storage console's access keys (Google: an HMAC key)"),
    "razorpay": _t("Razorpay payments, orders, refunds (amounts in paise)", [["key_id", "key_secret"]],
                   {"key_id": "rzp_live_…", "key_secret": "secret"}, "Razorpay Dashboard → Account & Settings → API keys"),
    "stripe": _t("Stripe charges, customers, invoices, subscriptions, products (amounts in cents)", [["api_key"]],
                 {"api_key": "restricted read-only key"}, "Stripe Dashboard → Developers → API keys"),
    "hubspot": _t("HubSpot contacts, companies, deals, tickets", [["token"]], {"token": "service key with read access"},
                  "HubSpot settings → service keys"),
    "github": _t("GitHub repositories; issues and commits when repo is set", [["token"]],
                 {"token": "read-only personal access token", "repo": "optional owner/name"},
                 "GitHub → Settings → Developer settings → Personal access tokens"),
    "woocommerce": _t("WooCommerce orders, products, customers, coupons", [["store_url", "consumer_key", "consumer_secret"]],
                      {"store_url": "https://shop.example.com", "consumer_key": "ck_…", "consumer_secret": "cs_…"},
                      "WooCommerce → Settings → Advanced → REST API (Read permission)"),
    "databricks": _t("Databricks SQL warehouse", [["host", "warehouse_id", "token"]],
                     {"host": "adb-….azuredatabricks.net", "warehouse_id": "id or HTTP path", "token": "access token",
                      "catalog": "optional", "schema": "optional"}, "SQL Warehouses → Connection details"),
    "powerbi": _t("Power BI semantic models", [["access_token"], ["tenant_id", "client_id", "client_secret"]],
                  {"tenant_id": "", "client_id": "", "client_secret": "", "access_token": "lasts about an hour",
                   "workspace_id": "from the workspace URL"}, "an app registered in Microsoft Entra"),
    "rest": _t("Any JSON REST API (all pages followed)", [["url"]],
               {"url": "endpoint", "method": "GET|POST", "headers": "object", "body": "optional", "record_path": "optional",
                "pagination": "optional {mode, max_pages}"}, "the API's documentation"),
    "graphql": _t("GraphQL endpoint", [["url", "query"]],
                  {"url": "endpoint", "query": "one query", "variables": "object", "headers": "object"}, "the API's documentation"),
    "url": _t("Data file on the web", [["url"]], {"url": "link to CSV, Parquet, JSON or Excel"}, "any public file link"),
    "gsheets": _t("Google Sheet", [["url"]], {"url": "share link"}, "Share → Anyone with the link → Viewer"),
    "websocket": _t("WebSocket feed snapshot", [["url"]],
                    {"url": "wss://…", "subscribe": "optional message", "seconds": "max 60", "max_messages": "max 50000"},
                    "the feed's documentation"),
}

# types the AI cannot create through connect_source
NOT_CONNECTABLE = {"file": "Files: read the rows yourself and call upload_rows, or ask the user to upload in the app."}


def missing_fields(kind: str, config: dict[str, Any]) -> list[str]:
    """Fields still needed (from the closest alternative); [] = complete."""
    groups = SOURCE_TYPES[kind]["needs"]
    gaps = [[f for f in group if not str(config.get(f) or "").strip()] for group in groups]
    return min(gaps, key=len)


def describe(kind: str = "", app_url: str = "") -> Any:
    """One type in full, or a short list of all of them."""
    if not kind:
        return {"types": {k: v["label"] for k, v in SOURCE_TYPES.items()}, **NOT_CONNECTABLE,
                "next": "call describe_source_types with a type to see its fields"}
    if kind in NOT_CONNECTABLE:
        return {"type": kind, "how": NOT_CONNECTABLE[kind]}
    if kind not in SOURCE_TYPES:
        raise ValueError(f"unknown source type '{kind}'; one of: {', '.join(SOURCE_TYPES)}")
    form = "postgres" if kind == "database" else kind
    return {"type": kind, **SOURCE_TYPES[kind],
            "if_the_user_prefers_not_to_share_the_secret_in_chat": f"they can type it here: {app_url}/sources?add={form}"}
