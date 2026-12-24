# Connector priority

Judgement from demand (Indian SMB first), ease, API access and fit. Not market research. Full list: the master catalog.

| Priority | Done | Next |
|---|---|---|
| P1 | files, PostgreSQL, MySQL, SQLite, S3-compatible storage, Razorpay, Stripe, HubSpot, WooCommerce | Shopify (GraphQL), Zoho Books, Google Analytics 4, Google Ads, Meta Ads, TallyPrime (agent or export), SQL Server |
| P2 | Databricks, Power BI, GitHub | BigQuery, Snowflake, Azure Blob, ClickHouse, Airtable, Notion, Jira (OAuth), Cashfree, Shiprocket |
| P3 | WebSocket snapshots | streaming workers, observability tools, market data (licensing first) |

Blockers that order the list: Google, Meta and LinkedIn need an OAuth app and vendor approval (work only the owner can do).
Snowflake and BigQuery need test accounts and heavy dependencies. Market data needs redistribution rights before any
dashboard built on it is shared.
