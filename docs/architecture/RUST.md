# Rust in Dashtor (2026-12-23)

## Rule
The heavy work already runs in native code: DuckDB (C++), Polars / pydantic-core / orjson / calamine (Rust).
Write our own Rust only when a benchmark shows **our Python** is the bottleneck, and compare against
"Python + a better library" first. Measure before and after.

## Layout
- `backend/native/` - the crate `dashtor_native` (PyO3, abi3). One module per feature; `lib.rs` only holds bindings.
- `backend/app/core/native.py` - the only Python file that imports it; every function has a Python fallback.
- Build: from `backend/`, `.venv\\Scripts\\python.exe -m pip install ./native` (again after every Rust change).
- Checks: `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt` (verify.py runs the tests).
- Agent skill: `rust-best-practices` (apollographql/skills, in `skills-lock.json`).

## Measured (this PC, synthetic data)
| Path | Before | After | How |
|---|---|---|---|
| 10k-row result -> JSON | 98 ms | 8 ms | orjson (`core/fastjson.py`) |
| gzip of 1.5 MB reply | 56 ms | ~21 ms | level 9 -> 6, output 2% bigger |
| 100k API records: flatten + temp file | 1260 ms | 300 ms | `dashtor_native.flatten_ndjson` |
| dataset Parquet, 200k rows | 1807 KB | 1448 KB | Parquet v2 (new and refreshed datasets) |
| `.xls` upload | failed | works | calamine; also `.xlsb`, `.ods` |

Python flatten + orjson alone gave ~420 ms, so our own Rust is worth about 1.4x there, plus it releases the GIL.
The first Rust version (building a value tree) was no faster than Python: borrow, don't rebuild.

## Looked at, not worth it now
SQL guard (sqlglot, 0.9 ms) - `.xlsx` via calamine (144 vs 179 ms) - CSV/Parquet/group-by (already DuckDB) -
chart maths in the browser via WASM (inputs are capped and thinned).

## Still open (not Rust problems, or unmeasured)
1. Send results as columns + value arrays instead of one object per row: smaller replies; needs a frontend change.
2. Server image size: voice typing (faster-whisper: ctranslate2, onnxruntime, av) is ~170 MB; make it optional.
3. Possible Rust features, each needs its own benchmark first: sensitive-data (PII) scan on upload,
   streaming import of very large JSON replies (today the whole reply is held in memory).
