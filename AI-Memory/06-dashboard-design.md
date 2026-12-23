# Dashboard design: what the auto-dashboard should produce

Source: a review (2026-12-23) of the owner's own sales/returns/fulfilment report suite, which they want Dashtor to match.
The rules the model receives live in `backend/app/services/dash_playbook.py` (edit there; keep it short, free models time out).

## What made that suite good (and is now in the playbook)
- KPI strip, then alerts, trend, "why it changed" (volume vs price), movers up and down, league tables, matrix, detail.
- Every number compared with an equal-length previous period; colour follows good/bad, not up/down.
- Each view states its formula, date basis and source; a one-line takeaway sits under charts.

## Not built yet (needs product work, not prompting)
- Per-widget "as of" date and takeaway line; (i) popover with formula / date basis / how to read it.
- A metric dictionary page per dashboard; page-wide filters + KPI strip that stay above every tab.
- Heat shading switched on automatically for rate pivots; India map; "vs previous" overlay on trend lines.

## Space and position (2026-12-24)
- No holes: a half-width widget with no neighbour is stretched to 12; viewing closes empty bands (`closeGaps`), saved positions untouched.
- KPIs compact, in even rows of up to 6 that fill the width (model: the Rajnandini sales page);
  order: number tiles, then one full-width trend, then paired charts, then full-width tables; related charts side by side; trends, tables and pivots full width; height follows the row count.
