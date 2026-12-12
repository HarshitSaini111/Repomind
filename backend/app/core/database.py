from __future__ import annotations

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from app.core.config import settings


class Base(DeclarativeBase):
    pass


connect_args = {}
if settings.get_database_url().startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(settings.get_database_url(), connect_args=connect_args)


@event.listens_for(engine, "connect")
def set_wal_mode(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_tables():
    # Import all models so they are registered with Base
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Create FTS5 virtual table
    fts_sql = """
    CREATE VIRTUAL TABLE IF NOT EXISTS code_chunks_fts USING fts5(
      chunk_id UNINDEXED,
      repository_id UNINDEXED,
      content,
      file_path
    );
    """
    with engine.connect() as conn:
        conn.execute(text(fts_sql))
        # create_all() never alters existing tables: add columns introduced after v0.1.
        added_columns = {"conversations": {"client_id": "VARCHAR"}, "messages": {"citations": "JSON"}, "repositories": {"embedded_chunks": "INTEGER NOT NULL DEFAULT 0"}}
        for table, columns in added_columns.items():
            existing = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))}
            for column, ddl in columns.items():
                if column not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
        conn.commit()
