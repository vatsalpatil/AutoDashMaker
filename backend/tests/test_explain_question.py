"""A question that carries its query already says how the number is calculated: don't ask for a definition."""
from helpers import isolated
isolated()

from app.services.semantic import undefined_metric

assert undefined_metric("Why did profit change?") == "profit"
assert undefined_metric("Why did profit change? Use this query:\nSELECT SUM(a - b) AS profit\nFROM t") is None
print("test_explain_question OK")
