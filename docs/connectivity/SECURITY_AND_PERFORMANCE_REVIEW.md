# Security and performance review (connectivity)

## Security
| Risk | State |
|---|---|
| SQL injection through table names | Fixed, tested |
| SSRF | All HTTP connectors use `safe_client`; database hosts checked (DNS rebinding not covered) |
| Credentials | Encrypted at rest, masked in replies, redacted from errors |
| Credential forwarding | App connectors refuse next-page links to another host; store URLs must be https |
| S3 keys on disk | Object names never become local file names; downloads are size-capped |
| Hostile XML from a storage endpoint | stdlib parser; reply size is not capped |
| Vendor policies | Atlassian and Airtable advise against third parties holding pasted tokens |

Not done: review of pre-existing routes outside connectivity, penetration test, row-level security.
Use read-only keys everywhere. Razorpay keys may be full access (scoping unverified).

## Performance (measured on one Windows PC, synthetic data)
| 200k API rows → DuckDB | time | peak Python memory |
|---|---|---|
| buffer pages + Rust flatten | 2.4 s | 196 MB |
| stream + json (before) | 7.0 s | 1 MB |
| stream + orjson (now) | 1.6 s | 1 MB |
| stream + Rust flatten | 1.7 s | 1 MB |

Open: REST buffering; S3 downloads files one at a time and copies whole files (no predicate pushdown); no per-user
import concurrency limit.
