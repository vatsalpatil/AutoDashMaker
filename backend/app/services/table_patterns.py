"""How a good data table is built, told to every AI that designs one (dashboards, the workbench agent, MCP clients).

The app styles a table from its column NAMES (frontend `lib/tableSemantics.ts`), so naming is how the AI controls it.
Source and reasons: docs/design/table-patterns.md."""

TABLE_GUIDE = """Table design (the app styles cells from column names, so name them accordingly):
- Order columns: what it is (name, id) -> short categories -> current measure -> previous -> change -> share or rate.
- Comparisons carry both numbers and the movement: revenue, prev_revenue, revenue_change_pct. Names containing change /
  growth get ▲▼ green or red (a rise in refunds, returns, cancellations or cost shows as bad by itself). Name the
  three as x, prev_x, x_change_pct so group totals compute the change from the totals.
- Two sources of the same quantity: add <name>_diff (first minus second); non-zero differences are highlighted.
- Shares and rates: end the name in _pct, _rate or _share (they are averaged, not summed, in group totals).
- A short state (Live, Pending, Cancelled, tier, segment): name the column *_status, *_tier or *_segment to show badges.
  Derive one with CASE when it helps a reader act, e.g. CASE WHEN stock = 0 THEN 'Out of stock' ... AS stock_status.
- Details under a heading: return the grouping columns first (e.g. region, category) and let the table nest them
  (group_by on the widget, at most two levels) rather than repeating the value on every row.
- Sort by what matters (usually the main measure, or the biggest change), LIMIT to what a person will read.
- In a pivot, column values sharing a first word (Plan Gold, Plan Silver) get one colour; a pivot of differences or
  changes is shaded two ways around zero automatically.
- Across time or two dimensions use a pivot (rows x columns with totals) or a timebreak (years -> months -> days).
- Good table sets for sales: top gainers and top decliners side by side; best sellers; high-refund risk; by channel
  with change versus the previous period."""
