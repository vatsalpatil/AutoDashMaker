"""Every table-designing AI gets the table guide, and a model's group_by only ever names real columns."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services import dash_ai, dash_plan  # noqa: E402
from app.services.table_patterns import TABLE_GUIDE  # noqa: E402

for prompt in (dash_ai.CREATE_SYSTEM, dash_ai.EDIT_SYSTEM, dash_plan.PLAN_SYSTEM if hasattr(dash_plan, "PLAN_SYSTEM") else dash_ai.CREATE_SYSTEM):
    assert TABLE_GUIDE in prompt
assert dash_ai.group_option(["region", "nope", "category", "x"], ["region", "category", "revenue"]) == {"tableGroupBy": "region, category"}
assert dash_ai.group_option("region", ["region", "revenue"]) == {"tableGroupBy": "region"}
assert dash_ai.group_option(["region"], ["region"]) == {}   # nothing left to show under the group
print("OK")
