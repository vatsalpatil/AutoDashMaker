"""The design playbook reaches every dashboard prompt, and its "why it changed" formula adds up to the real change."""
from helpers import isolated
isolated()

import duckdb

from app.services import dash_ai, dash_gen, dash_pages, dash_plan
from app.services.dash_playbook import INSIGHT_STYLE, PLAYBOOK

for prompt in (dash_pages.PAGE_SYSTEM, dash_plan.PLAN_SYSTEM, dash_ai.CREATE_SYSTEM, dash_ai.EDIT_SYSTEM):
    assert PLAYBOOK in prompt
assert INSIGHT_STYLE in dash_gen.INSIGHT_SYSTEM

units_before, price_before, units_now, price_now = 66, 483.0, 76, 489.0
volume, price = duckdb.execute("SELECT (?-?)*?, (?-?)*?", [units_now, units_before, price_before, price_now, price_before, units_now]).fetchone()
assert float(volume + price) == units_now * price_now - units_before * price_before
assert dash_ai.kpi_options(["return_rate_pct", "prev_value"], [{"return_rate_pct": 5.0, "prev_value": 4.0}])["deltaGood"] == "down"
assert "deltaGood" not in dash_ai.kpi_options(["returning_customers", "prev_value"], [{"returning_customers": 5, "prev_value": 4}])
print("test_dash_playbook OK")
