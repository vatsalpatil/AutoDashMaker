# Connector architecture

One contract, several strategies. No new framework: the existing interface covers every type so far.

```
routers/datasources ─ registry ─ DataConnector
                                  ├ database (attach/link, live or copy)   postgres, mysql, sqlite
                                  ├ warehouse (HTTP SQL API)               databricks, powerbi  ─┐
                                  ├ object storage (S3 protocol)           object_store + s3_api │ tabular.load_rows
                                  ├ business app (declarative spec)        apps + app_specs     ─┘
                                  ├ generic API / stream                   rest, graphql, websocket
                                  └ file                                   files, web
```

- **Add a business app:** one `App` in `app_specs.py` (host, auth, pager, tables), one form in `appSchemas.ts`, one catalog entry, one fake-API test.
- **Pagers:** skip/count, after-id, after-cursor, Link header, page number.
- **Memory:** app and warehouse rows stream to a temp NDJSON file (`orjson`); REST still buffers (open).
- **Network:** all HTTP goes through `netguard.safe_client`, which re-checks redirects. This is why S3 is signed by us instead of using DuckDB `httpfs`.
- **Secrets:** name a field with `secret`, `token`, `password` or `api_key` and it is masked and restored automatically.

## Deliberately not adopted
Airbyte, JDBC, ADBC, a separate connector service: each adds a runtime for no connector we have today.
Rust: see `Scripts/bench_ingest.py`. At 200k rows `orjson` (1.6 s) beat `json` (7.0 s) and per-page Rust flattening (1.7 s),
so no new Rust was written. Streaming pages used 1 MB of Python memory against 196 MB for buffering them.
