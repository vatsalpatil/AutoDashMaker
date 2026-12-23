"""Workspace engines share one memory budget: idle ones close and reopen, busy ones never close."""
import os
import sys
import tempfile
import threading
from pathlib import Path

d = tempfile.mkdtemp()
os.environ.update(DASHTOR_ENV_FILE="", METADATA_DB=f"{d}/m.duckdb", ANALYTICS_DB=f"{d}/a.duckdb", UPLOAD_DIR=f"{d}/up",
                  DUCKDB_MEMORY_LIMIT="4GB", DUCKDB_TOTAL_MEMORY_LIMIT="1GB", DUCKDB_MAX_OPEN="2")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.config import settings  # noqa: E402
from app.services.engine import engine  # noqa: E402
from app.services.engine_pool import memory_share  # noqa: E402

assert memory_share() == "512MB", memory_share()
names = [f"ws_{i}" for i in range(5)]
for i, ws in enumerate(names):
    with engine.for_workspace(ws).writer() as con:
        con.execute(f"CREATE TABLE t AS SELECT {i} AS n")
opened = lambda: sum(e.is_open for e in engine._engines.values())  # noqa: E731
assert opened() == 2, opened()
for i, ws in enumerate(names):   # a closed instance reopens with its data
    assert list(engine.for_workspace(ws).execute("SELECT n FROM t", fresh=True)["rows"]) == [{"n": i}]

first = engine.for_workspace(names[0])
with first.connect() as con:   # in use: opening others must not close it
    for ws in names[1:]:
        engine.for_workspace(ws).execute("SELECT n FROM t", fresh=True)
    assert first.is_open and con.execute("SELECT n FROM t").fetchone() == (0,)

errors = []


def hammer(k):
    try:
        for r in range(60):
            i = (k + r) % 5
            assert list(engine.for_workspace(names[i]).execute("SELECT n FROM t", fresh=True)["rows"]) == [{"n": i}], (ws, engine.for_workspace(ws).execute("SELECT n FROM t", fresh=True), {k: e._path for k, e in engine._engines.items()})
    except Exception as e:
        errors.append(repr(e))


threads = [threading.Thread(target=hammer, args=(k,)) for k in range(8)]
for t in threads:
    t.start()
for t in threads:
    t.join()
assert not errors, errors[:3]

settings.duckdb_idle_close_s = -1
engine.for_workspace(names[0]).execute("SELECT 1 AS a")
assert opened() == 1, opened()
print("OK")
