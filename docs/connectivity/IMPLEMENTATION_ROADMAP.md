# Roadmap

| Phase | Content | State |
|---|---|---|
| 1 | S3-compatible storage, 5 apps, searchable source picker, injection fix, faster API import | done |
| 2 | Run the new connectors against real accounts; run history; schema-change report; REST streaming | next |
| 3 | Incremental sync (key + watermark); Shopify, Zoho Books, SQL Server, Azure Blob | |
| 4 | OAuth connection flow (then Google Analytics, Ads, Sheets private); catalog page; metrics everywhere | |
| 5 | Sharing controls (password, expiry, embed); MCP client; streaming worker if demanded | |

## Rust plan, checked against this repo
Phase 1 (PyO3 + Maturin + fallback) already exists in `backend/native` (`docs/architecture/RUST.md`). Phase 0 baseline
exists for queries (`Scripts/bench_engine.py`) and now for API ingest (`Scripts/bench_ingest.py`). No measured
bottleneck needs a new module today. Re-measure when building incremental sync and very large JSON import.
A standalone Rust service is not justified.
