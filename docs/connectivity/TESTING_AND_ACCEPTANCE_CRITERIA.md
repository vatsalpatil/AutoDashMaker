# Testing and acceptance

Run: `backend/.venv/Scripts/python.exe Scripts/verify.py`

Connectivity tests: `test_object_store`, `test_app_connectors`, `test_connector_injection`, `test_sources`,
`test_connectors_paging`, `test_cross_source`, `test_remote`.

A connector is **implemented** when: connect, test, discover, import and refresh work; secrets never reach the browser;
a bad credential gives a readable error; every pager it uses has a test; row and size limits hold.
It is **verified** when it has also run against a real account. S3, Razorpay, Stripe, HubSpot, GitHub and WooCommerce
are implemented, not verified.

To verify, per connector: connect with a read-only key; import each table; compare a row count with the vendor's own
screen; refresh; revoke the key and check the error.

Not tested: rate-limit behaviour against real vendors, very large buckets or accounts, hosted-mode quotas for new sources.
