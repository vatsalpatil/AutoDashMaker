"""AutoDashMaker — FastAPI entrypoint."""
import os

if __name__ == "__main__":
    # `python Main.py` (auto-reload for development): this process only watches files and launches the worker. It must NOT import the app,
    # because importing opens the metadata database and DuckDB allows one process per file: the worker would then fail to open it.
    import uvicorn
    uvicorn.run("Main:app", host="0.0.0.0", port=int(os.environ.get("PORT", 8000)), reload=True)
    raise SystemExit(0)

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.auth import require_verified
from app.services.ai_limits import UsageContext
from app.core.compression import ApiGZipMiddleware
from app.core.config import settings
from app.core.store import store  # noqa: F401  (initializes metadata schema)
from app.routers import (
    datasources, dataset_meta, datasets, dataset_versions, data_tests, queries, charts, dash_ai, dashboards, quality, ai, studio, semantic,
    why, transforms, audit, attention, qb, auth, system, metrics, verify, account, shares, voice, admin, mcp, oauth, memory, channels, hooks,
)
from app.services.admin.activity import ActivityMiddleware
from app.services.admin.controls import MaintenanceMiddleware
from app.domains.monitor import alerts_api as alerts, reports_api as reports
from app.domains.monitor.alerts import scheduler_loop
from app.services.refresh import refresh_loop
from app.domains.monitor.reports import reports_loop

import asyncio


@asynccontextmanager
async def lifespan(app: FastAPI):
    tasks = [asyncio.create_task(scheduler_loop()), asyncio.create_task(refresh_loop()), asyncio.create_task(reports_loop())]
    yield
    for t in tasks:
        t.cancel()


app = FastAPI(title=settings.app_name, version="2.0.0", lifespan=lifespan)
from app.core import errors as _errors  # noqa: E402
_errors.install(app)   # every error: {detail, code, hint?}

app.add_middleware(ApiGZipMiddleware, minimum_size=1024, compresslevel=6)  # 9 (default) costs 3x the CPU for ~2% smaller
app.add_middleware(MaintenanceMiddleware)  # backoffice maintenance switch: 503 for everyone but admins
app.add_middleware(ActivityMiddleware)  # backoffice activity log: one row per API request
app.add_middleware(UsageContext)   # tags each request with a feature + run id for AI usage tracking
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (datasources, dataset_meta, datasets, dataset_versions, data_tests, queries, charts, dash_ai, dashboards, quality, ai, studio,
          metrics, semantic, alerts, why, transforms, audit, attention, reports, qb, system, voice, memory, channels, hooks):
    app.include_router(r.router, dependencies=[Depends(require_verified)])
app.include_router(account.router)  # delete my account: signed-in only, needs an emailed code
app.include_router(verify.router)  # signed-in only, but never blocked by verification itself
app.include_router(shares.router, dependencies=[Depends(require_verified)])
app.include_router(shares.public_router)  # public: read-only view of one shared dashboard, by secret token
app.include_router(admin.public_router)  # public: /api/notice (announcement banner, maintenance)
app.include_router(admin.router)  # backoffice: ADMIN_EMAILS only (core/admin.py), every workspace
app.include_router(mcp.router)  # access tokens for the user's own AI (session only)
app.include_router(mcp.mcp_router)  # MCP server: token auth inside
app.include_router(oauth.router)  # OAuth for MCP clients: discovery, register, authorize, token (+ signed-in approve)
app.include_router(hooks.public_router)  # incoming webhooks: secret token in the URL
app.include_router(auth.router)  # public: /api/auth/config; /api/auth/me checks the token itself


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name, "version": "2.0.0"}


