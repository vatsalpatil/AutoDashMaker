"""What each business app offers: its host, how to sign in, its tables and how its lists page.

Adding an app = one `App` entry here plus one form in the frontend's `appSchemas.ts`. Only endpoints confirmed in
the vendor's own documentation go in (sources: docs/connectivity/DATA_SOURCE_MASTER_CATALOG.md)."""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Callable

from .base import ConnectorError

Config = dict[str, Any]


@dataclass(frozen=True)
class Table:
    path: str                       # may use {config_key}
    records: str | None             # key holding the list; None = the reply is the list
    params: dict[str, str] = field(default_factory=dict)
    needs: tuple[str, ...] = ()     # config keys without which the table is not offered


@dataclass(frozen=True)
class App:
    label: str
    base: Callable[[Config], str]
    auth: Callable[[Config], dict[str, Any]]   # httpx kwargs: headers and/or auth
    pager: str                      # skip | after_id | after_cursor | link | page
    tables: dict[str, Table]
    check: str                      # table used to test the connection
    epoch: tuple[str, ...] = ()     # unix-seconds fields, turned into timestamps
    numeric: tuple[str, ...] = ()   # money the API sends as text
    lift: str = ""                  # nested object whose fields become columns


def _need(config: Config, key: str, what: str) -> str:
    value = str(config.get(key) or "").strip()
    if not value:
        raise ConnectorError(f"enter the {what}")
    return value


def _bearer(config: Config) -> dict[str, Any]:
    return {"headers": {"Authorization": f"Bearer {_need(config, 'token', 'access token')}"}}


def _github_auth(config: Config) -> dict[str, Any]:
    return {"headers": {**_bearer(config)["headers"], "Accept": "application/vnd.github+json",
                        "X-GitHub-Api-Version": "2026-03-10", "User-Agent": "dashtor-connector"}}


def _store_url(config: Config) -> str:
    url = _need(config, "store_url", "store address").rstrip("/")
    if "://" not in url:
        url = "https://" + url
    if not url.startswith("https://"):
        raise ConnectorError("the store address must use https:// (keys are never sent unencrypted)")
    return url


def _repo(config: Config) -> str:
    repo = str(config.get("repo") or "").strip().strip("/")
    if repo and not re.fullmatch(r"[\w.-]+/[\w.-]+", repo):
        raise ConnectorError("the repository looks like owner/name")
    return repo


def _hubspot(path: str, properties: str) -> Table:
    return Table(f"/crm/objects/2026-03/{path}", "results", {"limit": "100", "properties": properties})


APPS: dict[str, App] = {
    "razorpay": App(
        "Razorpay", lambda c: "https://api.razorpay.com/v1",
        lambda c: {"auth": (_need(c, "key_id", "key ID"), _need(c, "key_secret", "key secret"))}, "skip",
        {name: Table(f"/{name}", "items") for name in ("payments", "orders", "refunds")}, "payments",
        epoch=("created_at",)),
    "stripe": App(
        "Stripe", lambda c: "https://api.stripe.com",
        lambda c: {"auth": (_need(c, "api_key", "secret or restricted key"), "")}, "after_id",
        {**{n: Table(f"/v1/{n}", "data") for n in ("charges", "customers", "invoices", "payment_intents", "products")},
         "subscriptions": Table("/v1/subscriptions", "data", {"status": "all"})}, "customers",
        epoch=("created",)),
    "hubspot": App(
        "HubSpot", lambda c: "https://api.hubapi.com", _bearer, "after_cursor",
        {"contacts": _hubspot("contacts", "firstname,lastname,email,company,lifecyclestage,createdate"),
         "companies": _hubspot("companies", "name,domain,industry,city,country,createdate"),
         "deals": _hubspot("0-3", "dealname,amount,dealstage,pipeline,closedate,createdate"),
         "tickets": _hubspot("tickets", "subject,hs_pipeline_stage,hs_ticket_priority,createdate")},
        "contacts", numeric=("amount",), lift="properties"),
    "github": App(
        "GitHub", lambda c: "https://api.github.com", _github_auth, "link",
        {"repositories": Table("/user/repos", None),
         "issues": Table("/repos/{repo}/issues", None, {"state": "all"}, needs=("repo",)),
         "commits": Table("/repos/{repo}/commits", None, needs=("repo",))}, "repositories"),
    "woocommerce": App(
        "WooCommerce", lambda c: _store_url(c) + "/wp-json/wc/v3",
        lambda c: {"auth": (_need(c, "consumer_key", "consumer key"), _need(c, "consumer_secret", "consumer secret"))},
        "page", {n: Table(f"/{n}", None) for n in ("orders", "products", "customers", "coupons")}, "products"),
}


def tables_for(app: App, config: Config) -> dict[str, Table]:
    have = {"repo": _repo(config)}
    return {name: t for name, t in app.tables.items() if all(have.get(k) for k in t.needs)}
