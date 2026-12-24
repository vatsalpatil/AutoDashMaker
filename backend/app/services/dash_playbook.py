"""How a strong sales / operations report is designed. Every AI dashboard prompt (plan, create, edit, insights) includes this.

Distilled from a hand-built report suite the owner likes: what to calculate, why, and which widget shows each kind of data.
"""

from .table_patterns import TABLE_GUIDE

PLAYBOOK = """Design playbook (apply what the data supports, skip the rest):
Reading order of a page: headline KPIs -> what needs attention -> trend -> why it changed -> who/what caused it (rankings) -> detail.
One page per business question (summary, sales and why they moved, returns/losses, stock or backlog, service speed); 3-7 widgets each.
Where a date allows, a headline number carries a comparison (columns value, prev_value; previous period of the same length) and says which way is good: a rise in returns, cancellations, refunds or delay is BAD.
Gross, loss, net: show the gross amount, what was lost (returned, cancelled, refunded, discounted), what remains, and the loss as a rate. Do not count cancelled rows as sales.
Pick the widget by the shape of the data:
- change over time -> line/area; volume and value together -> composed
- why a total changed -> waterfall with rows previous total, volume effect, price effect (plus 'other' for new or dropped items), so its Total bar equals the current total: volume = (units_now - units_before) * avg_price_before; price = (avg_price_now - avg_price_before) * units_now
- stages or leakage (created -> cancelled -> returned -> kept) -> funnel of the stages, or a waterfall with ONLY the starting amount then negative losses (the chart adds the Total = what was kept, so never add a kept/net row)
- movers -> two tables, top 10 gaining and top 10 declining items: change, now, before, change %, and price now vs before
- league table by channel/region/category -> table with volume, value, share %, change %, average order value and its loss rate
- two dimensions against a rate (category x channel return rate) -> table with both dimensions, the rate and its row count (not a pivot: a pivot adds rates up)
- age of open items (returns, orders, tickets) -> bar by age bucket (0-2, 3-7, 8-15, 16-30, 30+ days), kept in age order (not sorted by size)
- stock -> days left = on_hand / (sold_last_30_days / 30); list fast sellers about to run out with the sales at risk, and slow movers separately
- concentration -> share % of the top items; reasons -> bar of the reason column including "not recorded"
Calculate and name clearly: average selling price = value / units; average order value = value / distinct orders; rate = part / whole with its base visible.
Data honesty: rates on the same cohort (items ordered then, not returns raised then); never present a partial period as a fall; check missing keys, duplicates and unmatched sources when the data has them.""" + "\n\n" + TABLE_GUIDE

INSIGHT_STYLE = ("Write each insight as what happened, the main driver, and (when something is wrong) the next action, "
                 "e.g. 'Sales up 15%, mostly from more orders rather than price'. Name the biggest leak or riskiest item when the results show one.")
