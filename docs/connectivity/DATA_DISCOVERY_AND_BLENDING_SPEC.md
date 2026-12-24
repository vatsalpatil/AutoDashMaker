# Discovery and blending

## Today
Discovery lists tables per source (sheets, folders, app lists). On import: column types, distinct counts, samples, quality
score. Datasets from every source live in one DuckDB, so cross-source joins, unions and calculated columns work in SQL,
pipelines, blend and the query builder. Relationship suggestions are never applied without the user.

## Gaps, in order
1. Catalog view across sources: search, description, last refresh, source (most fields exist; needs a page).
2. Run history per source (rows, pages, duration, error).
3. Schema-change report on refresh (added, removed, retyped) with affected queries and dashboards.
4. Primary / foreign keys read from databases to seed relationship suggestions.
5. Incremental sync: per-dataset key + watermark, upsert into the Parquet file.
6. Join match-rate preview before confirming a relationship.

Cross-app joins need shared keys (email, order id). Money units differ: Razorpay paise, Stripe cents.
