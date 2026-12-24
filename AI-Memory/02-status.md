# 02 — Status (hot file; edit in place)  · Last updated: 2026-10-01

Authoritative per-feature checklist vs spec: `../PROGRESS.md` (✅/🔶/⬜ with § refs). Summary below.

## Connectivity phase 1 (2026-12-24)
S3-compatible storage, Razorpay/Stripe/HubSpot/GitHub/WooCommerce, searchable Add-data picker, SQL-injection fix. New connectors met only FAKE APIs, never a real account. Next: `docs/connectivity/IMPLEMENTATION_ROADMAP.md` (run history, schema-change report, REST streaming, incremental sync).

## Data Sources explorer + new sources (2026-12-24)
Folder-style explorer; Excel sheet picker; Databricks and Power BI connectors (copy only, no live link). Databricks and Power BI are tested against FAKE APIs only (`tests/test_sources.py`), never a real service. Not done: `.pbix` files, Snowflake/BigQuery. Checked locally in the browser, not yet on the live site.

## Rust integration (2026-12-23) - LIVE and verified
Commit 0571301 deployed (Backend, Frontend). On the server: `dashtor_native` loaded, 100k-record flatten 160 ms, 10k-row reply 62 -> 2 ms, refreshed dataset is Parquet v2, REST refresh gave the same 194 rows/27 cols. Nested lists are now stored as compact JSON text on refresh. Uploads (.xls/.ods/.jsonl/.txt), record import and both failure cleanups passed on the server (run in the container against a /tmp database: METADATA_DB/ANALYTICS_DB/UPLOAD_DIR overridden, AUTH_ENABLED=false, DASHTOR_ENV_FILE='').
Fixed 2026-12-23: failed record imports / uploads no longer leave a stray source or file (`services/ingest.new_source`, `tests/test_import_cleanup.py`).

## Done (high level)
Connectors (files, Postgres, MySQL, SQLite, REST, Google Sheets, URL) · schema profiling · cross-source blending + relationships ·
SQL+Polars transform pipelines → derived datasets · multi-provider AI (Ask, SQL assistant) · semantic layer + verified queries + feedback ·
read-only SQL guard · quality scoring · lineage · charts · dashboards (12-col grid, multi-page, generate-from-schema) · "Why?" engine ·
alerts + in-app notifications · decision briefs · freshness tracking.

## Added in the 2026-10-02 improvement run (see 06-improvement-plan.md)
Engine tuning + query timeout + result cache · opt-in auto-refresh + source health + HTTP retry (GET only) · audit log (`/api/audit`) ·
"What needs my attention" (`/api/attention` + Ask-page panel) · ingest service extraction · tests in `backend/tests/`.

## Added 2026-10-02 (UI transformation run)
Chart studio (12 types, 70+ schema-driven options, 24 templates, pivot, live preview, thumbnails) · Ask analyst (all tables, chart, summary, follow-ups, clarify, actions) · ReUI Data Grid · shadcn Sidebar shell (mobile drawer, lazy routes) · 15-preset theme system + Inter · SelectField on shadcn Select · notebook cell actions (Fix/Explain/Optimize/Convert) · CSV/JSON export.

## Added 2026-10-04
Visual Query Builder at `/builder` (plan §102) with AI: describe-to-build, edit by chatting (instant rules for simple wording, model for the rest), formula writer/fixer, plain-English explain, undo. Next: pivot, union, save/share builder questions, join match-rate preview, 'suggest next step' chips from the result.

## Added 2026-11-03
- Bring-your-own-AI (MCP): users connect Claude/ChatGPT/Cursor/Kimi/DeepSeek/Grok to their workspace with an access token; no Dashtor AI cost. OAuth sign-in for MCP done (claude.ai/ChatGPT 'Connect' → consent page). Not yet: refresh tokens/expiry, MCP resources/prompts; all 20 MCP tools verified LIVE on dashtor.laveyent.com 2026-11-03 (token auth); OAuth discovery/register/authorize verified live, Allow+token exchange only tested locally.

## In progress
- Ask lineage (2026-11-18): backend returns `lineage` on /ai/chat + /ai/ask; frontend panel to show it NOT built yet. Visual query builder (services/qb) does not expand semantic metrics yet (could reuse `semantic.metric_sql`).
- Dashboard editor polish (drag/resize, widget toolbar, fullscreen, sections) — largely working per PROGRESS.md.
- Trend/anomaly detection is partial (z-score only; trends only on time-ordered data).

## Next / not started (UI)
Pending list (updated 2026-10-03, evening). DONE since the last list: AI dashboards (create + chat edit), KPI exact-value hover + percentage option, API Studio (REST/GraphQL/WebSocket/JSON lab, curl import, environments, history, save as dataset/source), GraphQL source type, CodeMirror editor component, agent-style Workbench AI assistant (`/ai/agent`, features/workbench/agent), instant SQL lint checks for Optimize/Explain, JSON Compare tab (`diffJson`), starred (saved) requests, All-pages pagination (`/studio/pages`), SSE panel (`/studio/stream`), JSON Schema tab (`lib/jsonSchema.ts`), AI Explain (`/studio/explain`), scheduled Reports page (`/reports`), in the studio history, Workbench SQL cells on CodeMirror (completion from `GET /api/datasets/columns`).
STILL TO DO:
1. API Studio extras left: Socket.IO/MQTT only.
2. NL→SQL eval: `backend/tests/eval_nl2sql.py` written (20 cases, run on demand vs a live server); first run 1/6, CLARIFY-echo bug fixed, re-run blocked by the OpenRouter free daily limit. Warehouse connectors (BigQuery/Snowflake/ClickHouse) not built: need credentials + heavy deps; Postgres-compatible warehouses (Redshift, Supabase, CockroachDB) already work via the postgres connector. Auth + per-user isolation done (D23); roles/quotas not built.
3. Light-mode: studio, charts list and chart studio checked OK; Workbench cell colours tokenised; Transform/Relationships/Why panels still unchecked visually.
USER-ONLY: purge `backend/data/*.duckdb` from git history (holds the OpenRouter key; needs their approval) and rotate the key. The user's dev server runs on 5174 (restart after config changes); my test server was on 5175.

## Next / not started (platform)
Dashboard filters, sharing · model routing (cheap vs strong) · MCP/agent API · query cost estimate · UI for audit log + source health ·
persist refresh backoff across restarts · eval benchmark for NL→SQL · semantic-model versioning · scheduled reports · per-user quotas/admin role (auth + per-user isolation DONE 2026-10-07) · background jobs/embeddings.

## 2026-11-24 multi-project QA campaign (see sessions/2026-11-24-ten-project-campaign.md)
- All 10 projects tested on live (limit was raised to 60 for testing, restored to 20). DX plan done.
- Connectors tested live: REST (paged), GraphQL, URL file, WebSocket (Binance trades), SSRF blocked. Next for connectors: run history, incremental append/upsert, per-source rate floor, admin allowed types (Plan/connectors-control.md §3).
- Open: AI generator can put many KPIs on one page (18 → review 86/100); combined datasets are still snapshots.

## Known bugs / risks
- (fixed 2026-10-01) `services/alerts.py::evaluate_alert` crashed with "cannot access local variable 'value'" — see changelog.
- OPEN (needs user decision): `backend/data/*.duckdb` are tracked in git history (baseline + M1-M5b commits) and `metadata.duckdb` holds an AI provider API key. No remote exists, so nothing has leaked; purge history before ever pushing (a history rewrite was declined by the permission system, so it was left for the user).
- (fixed 2026-10-02) vite proxy now defaults to 8000 to match `python backend/Main.py`; override with API_TARGET.
- Git repo exists since 2026-10-02 (branch improve/autonomous, tag baseline-before-improvements). Tests are plain scripts in backend/tests/ (no pytest, no CI).

## Deployed (2026-10-07)
Dokploy on Oracle (backend + frontend Nixpacks, self-hosted Supabase). Branch Dashtor_First. Open: replace the exposed Oracle SSH key; live sign-up untested; per-user disk quota; Supabase email (SMTP).

## 2026-10-08 (late)
Metrics hub redesigned (live values, builder, suggestions). Settings is tabbed (AI/Appearance/System/Backup). Backend now runs from `backend/.venv` (3.12) - restarted by me after the old global-Python worker wedged. Disk is 91% full vs the 80% upload limit: set `DISK_USAGE_LIMIT_PCT=95` in `backend/.env` or free space (tests + uploads fail otherwise). Metrics/dimensions are not yet used by charts/alerts selectors (only Ask + the hub).

## 2026-10-09 Email + mobile verification
Built and tested (`tests/test_verify.py`). NOT live-tested with real delivery: needs `SMTP_*` and `SMS_PROVIDER=twilio` + `TWILIO_*` in the server env, then `VERIFICATION_REQUIRED=true`. UI never seen against a real Supabase login (gate only mounts when auth is on). Settings page has no "Account" tab yet (another session had uncommitted edits to SettingsPage.tsx).

## 2026-10-09 storage
Datasets are Parquet-backed (D24) + hosted per-user quotas (50 MB/file, 250 MB/user, 5M rows, 20 datasets) done in backend. TODO: usage bar in Settings (uses `/api/system` `quota`), per-user daily AI cap, migrate pre-D24 table datasets + derived datasets to Parquet, inactive-account cleanup, load test, then deploy (user must say so).

## 2026-10-14 AI harness + sharing + data protection (live-tested on dashtor.laveyent.com)
DONE: deterministic AI (temp 0), lean agent context + time budget, agent reply parser for any model format, dotted dataset names resolve in SQL, Anthropic prompt caching; chat copy/edit/regenerate/Esc/↑; dashboard share links (live-tested create → public view → revoke); secrets encrypted at rest; guide sections AI Assistant / Sharing / Your Data & Privacy; services/account + services/qb packages.
Live benchmark (top-3 countries question): 16.2 s / 5 requests → 7.1 s / 2 requests.
NEXT: move remaining service groups (ai, dashboards, data) per 03-decisions "Target backend layout"; stream final answer tokens; cheap/strong model routing; frontend Dokploy app did NOT auto-deploy (user redeployed by hand) — check its branch/autodeploy.
USER: default AI model is `openrouter/free` (random model per request = inconsistent style); recommend pinning one model. Rotate the OpenRouter keys + Dashtor/Dokploy password the user pasted in chat.

## 2026-10-15 live test (Docker deploys)
Both apps now deploy with Dockerfiles (Nixpacks could not fetch nixpkgs from GitHub). Live-tested on dashboard "Pattern Test (Claude)" (id 72a7c183a46f, user's Chocolate Sales data): KPI vs previous, ratio, ranked, quadrant, growth treemap, reconcile, timebreak (expand / split / compare 1-3), period + number params (UI switch -> one batched request; injection refused), Add widget -> new element -> studio preselected, 'Dashboard patterns' gallery. Fixed during the test: saved queries lost {{placeholders}}, treemap root tile, mixed detail values, split column shown twice. Frontend still needs a manual Deploy in Dokploy after each push.

## 2026-10-15 live test loop (dashtor.laveyent.com, all tabs, first pass done)
Fixed + verified live: QB friendly column errors/limits; Ask failed answers visible, follow-up chips, no pie for top-N; Workbench empty-SQL / unknown-table messages; deep-link reload 'Not signed in' (auth race); inf/NaN results no longer 500; source passwords masked in API (SECURITY); report webhook SSRF guard (SECURITY); smarter starter questions + metric suggestions; '1 row'. Details in 05-changelog.
USER: rotate the TiDB password (was returned to the browser before 25aafde). Free model `openrouter/free` ignores NOT_A_QUERY, so off-topic questions get the generic error.

## 2026-10-19 Lakehouse roadmap
Research + audit + phased plan: `Plan/data-platform-research-and-roadmap.md` (A trust/Delta, B dbt tests/DAG/incremental, C DuckLake, D governance, E jobs/AI). DONE: A1 dataset versions (Versions tab), B2 data tests + auto-rollback (Tests tab; derived datasets have no versions so they only alert). NEXT: A2/A3, B1 DAG, B3 incremental.

## 2026-10-20 AI keys
Multiple keys per provider + auto-switch (rule stored on the active provider row: `auto_switch`, `switch_below` %) done, unit-tested (`tests/test_ai_switch.py`); not yet clicked through on the live site. Usage "left" is still Dashtor's own count unless the provider sends daily-sized rate headers (Groq) — calls made with the same key elsewhere are invisible.

## 2026-10-20 Backoffice (admin panel) — phase 1 done, LIVE at dashtorbackoffice.laveyent.com (Dokploy app autodashmaker-dashtorbackoffice-tgzh5i, BACKEND_URL=http://autodashmaker-backend-g62guf:8000)
Pages: Overview, Users (detail: suspend, delete, AI on/off, own storage/dataset limits, private note, email the user, CSV), Data (all workspaces' datasets/dashboards/sources/share links/storage: refresh, delete, revoke), AI (usage by user/model/feature, failures, every key, clear pause, global AI kill switch), Activity, Audit trail (incl. admin.* actions), System (maintenance mode, announcement banner, default limits, health, config, secrets set?, server log). Needs `ADMIN_EMAILS` on the Backend. Not done: impersonation, force sign-out, signup on/off. Monitoring tab added 2026-11-04 (live/traffic/users/growth/resources) - tested by test_admin, not yet viewed live.

## OUTAGE 2026-11-13 (read first)
Live site down (Cloudflare 522): Oracle instance gone after trial ended. Data safe on preserved 200GB boot volume; new instance blocked by A1 service limits (see 05-changelog last line). Next: user upgrades OCI to Pay As You Go (stays $0 inside Always Free), recreate instance from the boot volume with key ~/.ssh/dashtor_oci, repoint Cloudflare DNS, check Dokploy + Supabase come up.

## 2026-11-23 Local AI
Ollama on the user's PC: qwen2.5-coder:3b-base (autocomplete), 3b-instruct (Local AI provider, all features), 7b-instruct (escalation). The live server has NO Ollama: Local AI there fails with a clear message and autocomplete uses the cloud model. To use it live: install Ollama on the server + pull models (Oracle A1 has no GPU: CPU-only, expect slow).

## 2026-11-24 Overnight live hardening (details: sessions/2026-11-24-overnight-live-hardening.md)
Full lifecycle verified live with a 5-table sales demo: upload → relationships → quality/tests → Ask (correct joins +
'Completed') → notebook + agent → Query Builder → combine → 33-widget AI dashboard (score 100) → key number → alert →
report → share link (revoked). Live AI model: OpenRouter gemma-4-26b free (≈50 req/day). Open: see session file.

## Added 2026-12-23
Outgoing channels (email to own address, Slack/Teams, Telegram, WhatsApp via own Twilio): `services/channels.py`. Incoming webhooks `POST /api/hooks/{token}`: `services/hooks.py`. Pages `/notifications`, `/jobs`. Alerts/Reports are tables. **User prefers tabular lists over card lists** (use `ResourceList` view="table", `expanded` for row details).
