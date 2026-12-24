"""Cloud object storage (S3 protocol). Each file is a table; a folder of same-format files is also one table
(partitioned datasets, `year=2026/…` folders become columns). Files are copied into Dashtor on import / refresh."""
from __future__ import annotations

import tempfile
from collections import Counter
from pathlib import Path, PurePosixPath
from typing import Any

from ..core.config import settings
from .base import ConnectorError, DataConnector
from .s3_api import Bucket

READERS = {".csv": "read_csv_auto", ".tsv": "read_csv_auto", ".txt": "read_csv_auto", ".parquet": "read_parquet",
           ".json": "read_json_auto", ".jsonl": "read_json_auto", ".ndjson": "read_json_auto", ".xlsx": "read_xlsx"}
_GZ = (".csv", ".tsv", ".json", ".jsonl", ".ndjson")   # DuckDB reads these gzipped
MAX_FILES = 500
MAX_BYTES = 1024 ** 3


def file_format(key: str) -> str | None:
    """'.csv', '.csv.gz', '.parquet'… or None when the file is not a table."""
    suffixes = [s.lower() for s in PurePosixPath(key).suffixes]
    if not suffixes:
        return None
    if suffixes[-1] == ".gz":
        return suffixes[-2] + ".gz" if len(suffixes) > 1 and suffixes[-2] in _GZ else None
    return suffixes[-1] if suffixes[-1] in READERS else None


def table_names(keys: list[str]) -> list[dict[str, str]]:
    """Folder tables ('sales/**/*.parquet') for folders holding several files of one format, then every file."""
    counts: Counter = Counter()
    for key in keys:
        fmt = file_format(key)
        if fmt and fmt != ".xlsx":
            for parent in PurePosixPath(key).parents:
                if str(parent) != ".":
                    counts[(str(parent), fmt)] += 1
    folders = [{"name": f"{p}/**/*{fmt}", "kind": "folder"} for (p, fmt), n in sorted(counts.items()) if n > 1]
    return folders + [{"name": k, "kind": "file"} for k in keys if file_format(k)]


class ObjectStoreConnector(DataConnector):
    def _location(self) -> tuple[str, str]:
        """(bucket, prefix) from 's3://bucket/some/prefix' (or plain 'bucket/prefix')."""
        url = str(self.config.get("url") or "").strip()
        bucket, _, prefix = url.split("://", 1)[-1].strip("/").partition("/")
        if not bucket:
            raise ConnectorError("enter the bucket, e.g. s3://my-bucket/exports")
        return bucket, prefix + "/" if prefix else ""

    def _bucket(self) -> Bucket:
        c = self.config
        return Bucket(self._location()[0], c.get("access_key", ""), c.get("secret_key", ""),
                      c.get("region", ""), c.get("endpoint", ""))

    def _keys(self, under: str = "") -> list[str]:
        """Keys below the configured prefix, relative to it."""
        prefix = self._location()[1]
        return [k[len(prefix):] for k, size in self._bucket().list(prefix + under) if size and not k.endswith("/")]

    def test_connection(self) -> dict[str, Any]:
        try:
            keys = self._keys()
            tables = sum(1 for k in keys if file_format(k))
            return {"ok": True, "detail": f"connected; {tables} data file(s) found"}
        except Exception as e:
            return {"ok": False, "detail": str(ConnectorError(e))}

    def discover(self) -> list[dict[str, Any]]:
        try:
            return table_names(self._keys())
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e

    def _matching(self, name: str) -> tuple[list[str], str]:
        if "/**/*" in name:
            folder, fmt = name.split("/**/*", 1)
            keys = [f"{folder}/{k}" for k in (x[len(folder) + 1:] for x in self._keys(folder + "/"))]
            return [k for k in keys if file_format(k) == fmt], fmt
        return [name], file_format(name) or ""

    def ingest(self, name: str, target_table: str, analytics_con) -> dict[str, Any]:
        try:
            keys, fmt = self._matching(name)
            if not keys or not fmt:
                raise ConnectorError(f"no readable files for '{name}' (CSV, TSV, JSON, Parquet or Excel)")
            if len(keys) > MAX_FILES:
                raise ConnectorError(f"'{name}' has more than {MAX_FILES} files; point the source at a smaller folder")
            self._load(keys, fmt, "/**/*" in name, target_table, analytics_con)
        except ConnectorError:
            raise
        except Exception as e:
            raise ConnectorError(e) from e
        info = analytics_con.execute(f"PRAGMA table_info('{target_table}')").fetchall()
        count = analytics_con.execute(f"SELECT COUNT(*) FROM {target_table}").fetchone()[0]
        return {"row_count": count, "columns": [{"name": r[1], "dtype": r[2]} for r in info]}

    def _load(self, keys: list[str], fmt: str, folder: bool, table: str, con) -> None:
        bucket, prefix = self._bucket(), self._location()[1]
        budget = settings.max_upload_mb * 1024 * 1024 if settings.auth_enabled else MAX_BYTES
        with tempfile.TemporaryDirectory(prefix="dashtor_s3_") as tmp:
            root = Path(tmp).resolve()
            paths = []
            for i, key in enumerate(keys):
                # keep `year=2026` folders (they become columns); the file name itself is ours, never the remote one
                parts = [p for p in PurePosixPath(key).parts[:-1] if p not in ("..", "/") and "=" in p] if folder else []
                dest = root.joinpath(*parts, f"f{i}{fmt}")
                dest.parent.mkdir(parents=True, exist_ok=True)
                budget -= bucket.download(prefix + key, dest, budget)
                paths.append("'" + dest.as_posix().replace("'", "''") + "'")
            reader = READERS[fmt.removesuffix(".gz")]
            if reader == "read_xlsx":
                source = f"read_xlsx({paths[0]})"
            else:
                options = ", union_by_name=true" + (", hive_partitioning=true" if folder else "")
                source = f"{reader}([{', '.join(paths)}]{options})"
            limit = f" LIMIT {settings.max_rows_per_dataset + 1}" if settings.auth_enabled else ""
            con.execute(f"CREATE OR REPLACE TABLE {table} AS SELECT * FROM {source}{limit}")
