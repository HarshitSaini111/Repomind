from __future__ import annotations

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from app.core.config import settings


class Base(DeclarativeBase):
    pass


connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)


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
        conn.commit()
