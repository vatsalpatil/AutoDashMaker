"""A table name sent to /datasets/ingest is a name, never SQL (it reaches the writable engine connection)."""
import sqlite3
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from Main import app  # noqa: E402

api = TestClient(app, raise_server_exceptions=False)


def test_table_name_is_not_sql():
    path = Path(tempfile.mkdtemp()) / "shop.db"
    con = sqlite3.connect(path)
    con.execute('CREATE TABLE orders (id INTEGER)')
    con.execute('INSERT INTO orders VALUES (1)')
    con.execute('CREATE TABLE "odd name" (id INTEGER)')
    con.commit()
    con.close()
    src = api.post("/api/sources", json={"name": "s", "type": "sqlite", "config": {"path": str(path)}}).json()

    def ingest(name, label):
        return api.post("/api/datasets/ingest", json={"source_id": src["id"], "name": name, "dataset_name": label})

    attack = ingest("orders UNION ALL SELECT 42", "bad")
    assert attack.status_code != 200, "SQL in a table name was executed: " + attack.text
    assert ingest("orders", "good").status_code == 200
    assert ingest("odd name", "spaced").status_code == 200, "names with spaces must work"


if __name__ == "__main__":
    test_table_name_is_not_sql()
    print("ok")
