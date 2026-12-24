# Capabilities per connector

| Connector | Test | Discover | Copy | Live | Pushdown | Incremental | Verified against |
|---|---|---|---|---|---|---|---|
| Files | yes | sheets | yes | - | - | no | real files |
| PostgreSQL, MySQL | yes | tables | yes | yes | DuckDB scanner | no | real servers (earlier work) |
| SQLite | yes | tables | yes | yes | DuckDB scanner | no | real files |
| Databricks | yes | tables | yes | no | no | no | fake API |
| Power BI | yes | tables | yes | no | no | no | fake API |
| S3-compatible | yes | files, folders | yes | no | no | no | AWS signature vector + fake S3 |
| Razorpay, Stripe, HubSpot, GitHub, WooCommerce | yes | fixed tables | yes | no | no | no | fake APIs |
| REST | yes | one | yes | no | no | no | real APIs (earlier work) |
| GraphQL, WebSocket, URL, Sheets | yes | one | yes | no | no | no | real services (earlier work) |

All copy connectors: scheduled auto-refresh with backoff, quota checks, audit entries, errors with secrets removed.
Limits: S3 500 files and 1 GB per table (hosted: the per-file upload limit); apps 10,000 pages.
Not offered anywhere: query cancellation during import, connection pooling, resumable sync.
**A new connector is not "verified" until it has run once against a real account.**
