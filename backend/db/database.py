"""SQLite schema migrations. Legacy records are preserved with unknown provenance."""

import sqlite3
import re
import os
from contextlib import contextmanager, closing
from pathlib import Path
from config import DATABASE_IS_POSTGRES, DATABASE_URL, DB_PATH
from db.migrations import MIGRATIONS


class _PostgresRow(dict):
    """A dict-like row that also preserves SQLite's row[0] access pattern."""

    def __getitem__(self, key):
        if isinstance(key, int):
            return tuple(self.values())[key]
        return super().__getitem__(key)


class _PostgresCursor:
    def __init__(self, cursor):
        self._cursor = cursor

    def _row(self, row):
        if row is None:
            return None
        return _PostgresRow(
            (column.name, value)
            for column, value in zip(self._cursor.description, row, strict=True)
        )

    def fetchone(self):
        return self._row(self._cursor.fetchone())

    def fetchall(self):
        return [self._row(row) for row in self._cursor.fetchall()]

    def __iter__(self):
        while row := self.fetchone():
            yield row


class _PostgresConnection:
    """Small DB-API adapter so existing parameterized queries work on Postgres."""

    def __init__(self, connection):
        self._connection = connection

    def execute(self, sql, parameters=()):
        # TrainTrace SQL uses SQLite's qmark parameters; psycopg uses %s.
        sql = sql.replace("BEGIN IMMEDIATE", "BEGIN")
        sql = sql.replace("rowid", "id")
        sql = sql.replace("datetime('now')", "(EXTRACT(EPOCH FROM CURRENT_TIMESTAMP)*1000)::BIGINT")
        sql = sql.replace(
            "COALESCE(json_extract(r.final_evaluation_json,'$.legacy_preselection_test_exposure'),0)=0",
            "COALESCE(json_extract(r.final_evaluation_json,'$.legacy_preselection_test_exposure'),'0')='0'",
        )
        sql = re.sub(
            r"(?<!FROM )\bCURRENT_TIMESTAMP\b(?!::)", "CURRENT_TIMESTAMP::text", sql
        )
        sql = sql.replace("?", "%s")
        cursor = self._connection.execute(sql, parameters)
        return _PostgresCursor(cursor)

    def executemany(self, sql, parameters):
        sql = sql.replace("BEGIN IMMEDIATE", "BEGIN").replace("rowid", "id")
        sql = sql.replace("datetime('now')", "(EXTRACT(EPOCH FROM CURRENT_TIMESTAMP)*1000)::BIGINT")
        sql = sql.replace("?", "%s")
        return _PostgresCursor(self._connection.cursor().executemany(sql, parameters))

    def executescript(self, sql):
        for statement in sql.split(";"):
            if statement.strip():
                self.execute(statement)

    def commit(self):
        self._connection.commit()

    def rollback(self):
        self._connection.rollback()

    def close(self):
        self._connection.close()


def table_columns(table):
    """Return column metadata in the shape consumed by the metrics exporter."""
    if not DATABASE_IS_POSTGRES:
        with database() as conn:
            return [dict(row) for row in conn.execute(f"PRAGMA table_info({table})")]
    with database() as conn:
        rows = conn.execute(
            "SELECT column_name AS name, ordinal_position AS cid, data_type "
            "FROM information_schema.columns "
            "WHERE table_schema=current_schema() AND table_name=? ORDER BY ordinal_position",
            (table,),
        ).fetchall()
    return rows


def get_db_connection():
    if DATABASE_IS_POSTGRES:
        import psycopg

        return _PostgresConnection(psycopg.connect(DATABASE_URL, connect_timeout=15))
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA journal_mode=WAL")
    # NORMAL: fsync only at WAL checkpoints, not on every write transaction.
    # Safe with WAL — a crash can only lose the last committed transaction,
    # and the WAL file itself ensures atomicity on recovery.
    conn.execute("PRAGMA synchronous=NORMAL")
    # 64 MB page cache keeps hot index pages in memory across queries.
    conn.execute("PRAGMA cache_size=-65536")
    conn.execute("PRAGMA busy_timeout=5000")
    return conn


@contextmanager
def database():
    conn = get_db_connection()
    try:
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    if (
        os.getenv("TRAINTRACE_PERSISTENCE_REQUIRED") == "1"
        and not DATABASE_IS_POSTGRES
    ):
        raise RuntimeError(
            "Render uses ephemeral local storage. Set DATABASE_URL to the hosted Postgres URL before starting TrainTrace."
        )
    if DATABASE_IS_POSTGRES:
        from cloud.object_storage import enabled as object_storage_enabled

        if not object_storage_enabled():
            raise RuntimeError(
                "Hosted Postgres is configured, but Neon Object Storage is not. Set "
                "AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, "
                "AWS_SECRET_ACCESS_KEY, and TRAINTRACE_OBJECT_BUCKET to keep checkpoints durable."
            )
        schema_path = Path(__file__).with_name("postgres_schema.sql")
        with database() as conn:
            conn.executescript(schema_path.read_text(encoding="utf-8"))
            conn.execute("""
                CREATE OR REPLACE FUNCTION json_extract(document text, path text)
                RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
                  SELECT CASE jsonb_typeof(value)
                    WHEN 'string' THEN value #>> '{}'
                    WHEN 'boolean' THEN CASE WHEN (value #>> '{}')::boolean THEN '1' ELSE '0' END
                    WHEN 'null' THEN NULL
                    ELSE value::text
                  END
                  FROM (SELECT jsonb_path_query_first(document::jsonb, path::jsonpath) AS value) extracted
                $$
            """)
            conn.execute(
                "INSERT INTO schema_migrations(version) VALUES(?) ON CONFLICT(version) DO NOTHING",
                (11,),
            )
        return
    with database() as c:
        version = c.execute("PRAGMA user_version").fetchone()[0]
        if version == 0 and c.execute("SELECT 1 FROM sqlite_master WHERE name='runs'").fetchone():
            backup = DB_PATH.with_suffix(".pre-v1.db")
            if not backup.exists():
                with closing(sqlite3.connect(backup)) as target:
                    c.backup(target)
        c.executescript("""
        CREATE TABLE IF NOT EXISTS experiments(id TEXT PRIMARY KEY, name TEXT NOT NULL, objective TEXT NOT NULL,
          target_accuracy REAL, target_latency_ms REAL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, experiment_id TEXT NOT NULL REFERENCES experiments(id),
          approach_name TEXT NOT NULL, model_architecture TEXT NOT NULL, batch_size INTEGER NOT NULL,
          epochs INTEGER NOT NULL, learning_rate REAL NOT NULL, seed INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'QUEUED', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS epoch_metrics(id INTEGER PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id),
          epoch INTEGER NOT NULL, train_loss REAL NOT NULL, train_acc REAL NOT NULL, val_loss REAL NOT NULL,
          val_acc REAL NOT NULL, epoch_time_sec REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id),
          status TEXT NOT NULL, rationale TEXT NOT NULL, timestamp TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS models(id TEXT PRIMARY KEY, name TEXT NOT NULL, version TEXT NOT NULL,
          run_id TEXT NOT NULL REFERENCES runs(id), checkpoint_path TEXT NOT NULL, test_accuracy REAL,
          latency_ms REAL, status TEXT NOT NULL DEFAULT 'REGISTERED', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'QUEUED', cancel_requested INTEGER NOT NULL DEFAULT 0,
          error TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id),
          message TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS artifacts(id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id),
          kind TEXT NOT NULL, path TEXT NOT NULL UNIQUE, sha256 TEXT NOT NULL, size_bytes INTEGER NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS audits(id TEXT PRIMARY KEY REFERENCES jobs(id), run_id TEXT NOT NULL REFERENCES runs(id),
          protocol TEXT NOT NULL, report TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS serving(id INTEGER PRIMARY KEY CHECK(id=1), model_id TEXT NOT NULL REFERENCES models(id));
        CREATE TABLE IF NOT EXISTS users(
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          password_hash TEXT,
          google_sub TEXT UNIQUE,
          avatar_url TEXT,
          provider TEXT NOT NULL DEFAULT 'local',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS sessions(
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS run_experiment ON runs(experiment_id);
        CREATE INDEX IF NOT EXISTS metric_run ON epoch_metrics(run_id,epoch);
        CREATE INDEX IF NOT EXISTS event_run ON events(run_id,id);
        CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
        """)
        additions = {
            "experiments": {
                "hypothesis": "TEXT NOT NULL DEFAULT ''",
                "conclusion": "TEXT NOT NULL DEFAULT ''",
                "archived": "INTEGER NOT NULL DEFAULT 0",
                "parent_run_id": "TEXT REFERENCES runs(id)",
                "user_id": "TEXT REFERENCES users(id)",
            },
            "runs": {
                "config_json": "TEXT",
                "environment_json": "TEXT",
                "dataset_json": "TEXT",
                "predecessor_run_id": "TEXT REFERENCES runs(id)",
                "motivating_reason": "TEXT NOT NULL DEFAULT ''",
                "evaluation_json": "TEXT",
                "error": "TEXT",
                "progress_json": "TEXT",
                "audit_id": "TEXT REFERENCES audits(id)",
            },
            "decisions": {"details_json": "TEXT", "evidence_json": "TEXT"},
            "models": {
                "manifest_json": "TEXT",
                "sha256": "TEXT",
                "user_id": "TEXT REFERENCES users(id)",
            },
            "epoch_metrics": {"learning_rate": "REAL"},
            "users": {"role": "TEXT NOT NULL DEFAULT ''", "bio": "TEXT NOT NULL DEFAULT ''"},
        }
        for table, fields in additions.items():
            existing = {row["name"] for row in c.execute(f"PRAGMA table_info({table})")}
            for name, definition in fields.items():
                if name not in existing:
                    c.execute(f"ALTER TABLE {table} ADD COLUMN {name} {definition}")
        c.executescript("""
        CREATE INDEX IF NOT EXISTS exp_user ON experiments(user_id);
        CREATE INDEX IF NOT EXISTS model_user ON models(user_id);
        CREATE TRIGGER IF NOT EXISTS unique_new_epoch BEFORE INSERT ON epoch_metrics
        WHEN EXISTS(SELECT 1 FROM epoch_metrics WHERE run_id=NEW.run_id AND epoch=NEW.epoch)
        BEGIN SELECT RAISE(ABORT, 'Epoch already recorded'); END;
        CREATE TRIGGER IF NOT EXISTS immutable_model_version BEFORE INSERT ON models
        WHEN EXISTS(SELECT 1 FROM models WHERE name=NEW.name AND ltrim(version,'v')=ltrim(NEW.version,'v'))
        BEGIN SELECT RAISE(ABORT, 'Model name/version already registered'); END;
        """)
        if version < 1:
            c.execute("PRAGMA user_version=1")
            version = 1
        c.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations "
            "(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"
        )
        for migration_version, migration in MIGRATIONS:
            if version < migration_version:
                migration(c)
                c.execute(
                    "INSERT OR IGNORE INTO schema_migrations(version) VALUES(?)",
                    (migration_version,),
                )
                c.execute(f"PRAGMA user_version={migration_version}")
                version = migration_version
