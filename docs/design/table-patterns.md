# Table patterns

How a data table should be built in Dashtor. Studied on 2026-12-25 from a production e-commerce ERP the owner built
(sales analytics, sales comparison, SKU report, operations pages). Patterns only; no business data is recorded here.

## What makes those tables easy to read
| Pattern | Detail | In Dashtor |
|---|---|---|
| Meaning-based colour | money green, refund rates amber, losses red; zeros faded so real values stand out | built: from column names |
| Movement | ▲▼ with % next to the value; "up" is bad for refunds and returns | built |
| Differences | reconciliation column tinted when not zero | built (`*_diff`) |
| State badges | short statuses as coloured chips | built (`*_status`, `*_tier`, `*_segment`) |
| Nested rows | a row opens into its parts (SKU → marketplace) with the same columns | built: Group by, two levels, subtotals |
| Takeaway line | one sentence under the table ("rose on 29 of 40 channels") | built |
| Totals | grand total row, and totals column in pivots | built before / grouped totals new |
| Per-column filter, search, column picker, CSV, rows per page | on every table | built before |
| Pivot with switchable measure | chips for count, %, quantity, value, stock; choose rows and columns; swap | partly: measure + calculation pickers; no swap |
| Column, row and value colouring | chosen colours, stronger tint for bigger values | built: **Colour** menu on every result table; chart options |
| Column families | related columns share a colour and tint strength follows the value | built: same first word |
| Two-level headers | year over months | only in the time breakdown |
| Diverging heatmap | two colours around zero; red is whichever direction is bad | built: on by itself when values cross zero |
| Paired small tables | top gainers beside top decliners; zero-refund beside high-risk | AI is told to build them |
| Image column, "as of" date, "x vs y" cell | thumbnails, data date, current vs previous in one cell | missing |

## How a column gets its style
`frontend/src/lib/tableSemantics.ts` reads the name and values. `backend/app/services/table_patterns.py` tells every
designing AI to name columns that way. Change one, change the other. A user's own colour rules override the automatic
style; the chart option **Smart cell styling** turns it off.

## Totals
Amounts are summed; rates are averaged (an unweighted average, so treat it as indicative); a `x_change_pct` with `x`
and `prev_x` present is computed from their totals.
