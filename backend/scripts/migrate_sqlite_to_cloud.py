"""One-time transfer of a local TrainTrace store to Postgres and object storage."""

import argparse
import os
from pathlib import Path
import sqlite3
import sys

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))


TABLE_ORDER = (
    "users",
    "experiments",
    "runs",
    "jobs",
    "epoch_metrics",
    "decisions",
    "models",
    "events",
    "artifacts",
    "audits",
    "serving",
    "sessions",
    "run_progress_samples",
)
SEQUENCE_TABLES = ("epoch_metrics", "decisions", "events", "run_progress_samples")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--storage-dir",
        default=str(BACKEND_DIR / "storage"),
        help="Local TrainTrace storage root (contains db/, artifacts/, registry/)",
    )
    args = parser.parse_args()
    storage_dir = Path(args.storage_dir).expanduser().resolve()
    os.environ["TRAINTRACE_STORAGE_DIR"] = str(storage_dir)

    from config import ARTIFACTS_DIR, REGISTRY_DIR
    from cloud.object_storage import enabled, upload_file
    from db.database import database, init_db, table_columns

    source_db = storage_dir / "db" / "traintrace.db"
    if not source_db.is_file():
        raise SystemExit(f"SQLite database not found: {source_db}")
    if not enabled():
        raise SystemExit("Set Neon Object Storage endpoint, region, bucket, and credentials before migrating files.")
    if not os.getenv("DATABASE_URL", "").startswith(("postgres://", "postgresql://")):
        raise SystemExit("Set DATABASE_URL to the destination Postgres database.")

    init_db()
    with database() as destination:
        for table in TABLE_ORDER:
            if destination.execute(f"SELECT 1 FROM {table} LIMIT 1").fetchone():
                raise SystemExit(
                    f"Destination table {table} is not empty. Migration stopped to avoid mixing records."
                )

    source = sqlite3.connect(source_db)
    source.row_factory = sqlite3.Row
    try:
        records = {
            table: source.execute(f"SELECT * FROM {table} ORDER BY rowid").fetchall()
            for table in TABLE_ORDER
            if source.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
            ).fetchone()
        }

        # Upload referenced files before making their database rows visible.
        for row in records.get("artifacts", []):
            stored = Path(row["path"])
            if stored.is_absolute():
                stored = stored.resolve().relative_to(ARTIFACTS_DIR.resolve())
            local_file = (ARTIFACTS_DIR / stored).resolve()
            if not local_file.is_relative_to(ARTIFACTS_DIR.resolve()) or not local_file.is_file():
                raise SystemExit(f"Referenced artifact file is missing: {row['path']}")
            upload_file(f"artifacts/{stored.as_posix()}", local_file)

        for row in records.get("models", []):
            stored = Path(row["checkpoint_path"])
            if stored.is_absolute():
                stored = stored.resolve().relative_to(REGISTRY_DIR.resolve())
            local_file = (REGISTRY_DIR / stored).resolve()
            if not local_file.is_relative_to(REGISTRY_DIR.resolve()) or not local_file.is_file():
                raise SystemExit(f"Referenced registered checkpoint is missing: {row['checkpoint_path']}")
            upload_file(f"registry/{stored.as_posix()}", local_file)

        with database() as destination:
            for table in TABLE_ORDER:
                columns = {row["name"] for row in table_columns(table)}
                rows = records.get(table, [])
                if not rows:
                    continue
                names = [name for name in rows[0].keys() if name in columns]
                placeholders = ",".join("?" for _ in names)
                sql = (
                    f"INSERT INTO {table}({','.join(names)}) VALUES({placeholders}) "
                    "ON CONFLICT DO NOTHING"
                )
                values = []
                for row in rows:
                    record = dict(row)
                    if table == "artifacts":
                        stored = Path(record["path"])
                        if stored.is_absolute():
                            record["path"] = stored.resolve().relative_to(ARTIFACTS_DIR.resolve()).as_posix()
                    elif table == "models":
                        stored = Path(record["checkpoint_path"])
                        if stored.is_absolute():
                            record["checkpoint_path"] = stored.resolve().relative_to(REGISTRY_DIR.resolve()).as_posix()
                    values.append(tuple(record[name] for name in names))
                destination.executemany(sql, values)

            for table in SEQUENCE_TABLES:
                destination.execute(
                    "SELECT setval(pg_get_serial_sequence(?, 'id'), "
                    f"GREATEST(COALESCE((SELECT MAX(id) FROM {table}), 1), 1), "
                    f"EXISTS(SELECT 1 FROM {table}))",
                    (table,),
                )

        print("Migration complete. Local data files were uploaded and table records copied.")
        print(f"Source preserved at: {source_db}")
    finally:
        source.close()


if __name__ == "__main__":
    main()
