# Current architecture audit (2026-12-24)

Flow: Source → Dataset → Query → Chart → Dashboard. FastAPI + DuckDB (analytics and metadata) + React.

## What already existed (reused, not rebuilt)
| Area | State |
|---|---|
| Connector contract | `connectors/base.py` (test_connection, discover, ingest; attach/link for databases), one registry line per type |
| Connectors | files (CSV, TSV, TXT, Parquet, JSON, Excel family), PostgreSQL, MySQL, SQLite, Databricks, Power BI, REST (auto pagination), GraphQL, WebSocket, Google Sheets, file URL |
| Data management | folders, bulk import, live link for Postgres/MySQL/SQLite, dataset versions, data tests with rollback, profiling, quality score, lineage |
| Blending | relationships with suggestions the user confirms, blend and blend-many, SQL/Polars pipelines, visual query builder |
| Semantic layer | metrics, dimensions, definitions, synonyms, verified queries (used by Ask; not by the query builder or charts) |
| AI | Ask, SQL assistant, workbench agent, AI dashboard generation and chat edit |
| MCP | Dashtor is an MCP server (token or OAuth). It is not an MCP client |
| Sharing | public dashboard links with revoke. No password, expiry or embed |
| Security | read-only SQL guard, secrets encrypted at rest and masked in replies, network guard, per-user workspaces, audit log |

## Findings from this audit
1. **SQL injection (fixed).** `POST /api/datasets/ingest` passed the request's table name unquoted into SQL on the writable engine (PostgreSQL, SQLite). Regression: `tests/test_connector_injection.py`.
2. No cloud object storage (added).
3. SaaS apps only reachable by hand-built REST sources (five added).
4. REST connector holds every page in memory (up to 1M rows).
5. Every refresh re-reads everything: no incremental sync, no run history.
6. Schema changes on refresh are not reported.
7. No OAuth flow for connecting sources; only pasted credentials.

## Partly built
Lineage is returned by Ask but has no panel; semantic metrics are not used by charts or the builder; streams are snapshots only.
