# Market research (web, 2026-12-23) -> ranked feature plan

Caveat: mostly vendor blogs and third-party trackers; vendor pages were not checked. Prices/figures are rough.

## Who makes money
- Sigma: $200M ARR (Apr 2026), $3B valuation - spreadsheet-style BI on the warehouse + agents. ([businesswire/TAMradar](https://www.tamradar.com/funding-rounds/sigma-series-e-80m))
- Omni: $120M Series C at $1.5B, 4x growth - semantic model + AI. ([businesswire](https://www.businesswire.com/news/home/20260423569749/en/Omni-Raises-Series-C-at-$1.5B-Valuation-Building-the-AI-Analytics-Platform-for-the-Enterprise))
- SMB dashboard tools charge about $60-400/month (Geckoboard, Klipfolio, Databox); prices vary by source. ([toolradar](https://toolradar.com/tools/databox/pricing))

## Open source to learn from
Superset ~75k stars, Metabase ~50k (easy first chart is what users love; slow on big joins), Evidence/Lightdash ~6k (dashboards as code, dbt),
nao and Agno Dash (agent + context layer + built-in evaluation). ([holistics](https://www.holistics.io/blog/best-open-source-bi-tools/), [nao](https://getnao.io/blog/open-source-analytics-agent-builder-playbook/))

## What users love / hate
Love: fast setup, plain-language questions, answers inside Slack. Hate: wrong AI answers (Copilot), AI locked behind expensive tiers.
Trust: wrong SQL often runs with no error; fixes are governed metrics, visible SQL, reconciling to a known total.
([databox survey](https://databox.com/research-reports/using-ai-you-dont-trust), [mitzu](https://mitzu.io/post/ai-analytics-hallucinations-sql-transparency/))

## Trends
MCP servers in most BI tools and warehouses; semantic layer as the source of truth; agents in Slack/Teams with charts;
automatic change/driver analysis (ThoughtSpot, Tableau Pulse). ([Slack](https://slack.com/blog/news/powering-agentic-collaboration))

## Feature plan (✅ have · 🔶 partly · ⬜ missing)
| # | Feature | Now | Effort |
|---|---|---|---|
| 1 | Plain takeaway line under each chart, no AI | ✅ 2026-12-23 | S |
| 2 | "How is this calculated" (tables, SQL, rows) on each widget | ✅ 2026-12-23 | S |
| 3 | "What drove this" on a number card (no AI; rows vs average split) | ✅ 2026-12-23 (SUM cards, monthly AI cards) | M |
| 4 | Verified badge + defined metrics in the popup | ✅ 2026-12-23 | S |
| 5 | "Data up to" date (in the popup) | ✅ 2026-12-23 | S |
| 6 | Metric dictionary per dashboard (formula, date basis, source) | 🔶 Key Numbers | M |
| 7 | Ask from Slack / Telegram, chart in the reply | 🔶 outgoing only | M |
| 8 | NL->SQL accuracy benchmark shown to the user | 🔶 script exists | M |
| 9 | Scheduled "what changed" digest of key numbers | 🔶 reports, brief | M |
| 10 | Embed a dashboard (iframe) with its share link | 🔶 share links | S |
| 11 | Commerce connectors (Shopify, marketplace exports) | ⬜ (needs seller accounts) | L |
| 12 | Warehouse connectors (BigQuery, Snowflake) | ⬜ (needs credentials) | L |
| - | Already in line with the market: MCP server, semantic metrics, forecasting, sharing, alerts, API studio | ✅ | |

Done: 1-5. Next: 9 (change digest) -> 7 (ask from Slack/Telegram) -> 10 (embed).
