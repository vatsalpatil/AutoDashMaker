# AI and MCP

## Today
AI sees schemas, semantic definitions and saved queries; generated SQL always passes the read-only guard. New sources need
no AI changes because they become ordinary datasets. Dashtor's MCP server can connect sources (now including `s3` and the
five apps), import tables, run read-only SQL and build dashboards. Tokens have `read` or `full` scope and a rate limit.

## Connecting sources through MCP
`describe_source_types` (fields, where to find them, in-app link) then `connect_source` (checks fields, tests, saves or
updates the same name, optional import). Every registry type is described; `tests/test_mcp_sources.py` enforces it.
A user who won't paste a secret into chat opens `/sources?add=<type>`. Uploaded files use `upload_rows` instead.

## Next
- Semantic metrics in charts and the query builder (one definition everywhere).
- MCP client: only tools a user marks read-only, results imported as datasets through `load_rows`, never exposed as SQL.
  Tool output is untrusted data; remote URLs go through the network guard. Needs its own security review.
- MCP resources and prompts; token expiry and refresh.

## Policy to settle before AI reads app data
Vendor terms restrict machine-learning use (Shopify bars training on API data; Stripe limits ML use of its output data).
Dashtor sends schema and sample rows to the user's chosen AI provider. Get legal advice before offering these apps widely.
