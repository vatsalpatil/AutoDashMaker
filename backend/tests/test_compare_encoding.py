"""ranked / quadrant charts must read the current period as y even when the query lists the previous one first."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.chart_suggest import encode  # noqa: E402

rows = [{"region": "East", "previous_profit": 110.0, "current_profit": 60.0}]
for chart in ("ranked", "quadrant"):
    enc = encode(chart, ["region", "previous_profit", "current_profit"], rows)
    assert (enc["y"], enc["color"]) == ("current_profit", "previous_profit"), enc
    enc = encode(chart, ["region", "this_month", "last_month"], [{"region": "East", "this_month": 1, "last_month": 2}])
    assert (enc["y"], enc["color"]) == ("this_month", "last_month"), enc
print("OK")
