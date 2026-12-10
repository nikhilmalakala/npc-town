"""Database engine and session management supporting PostgreSQL and SQLite."""

from collections.abc import Generator

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.db.base import Base


def build_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine configured for SQLite or PostgreSQL."""
    is_sqlite = database_url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine = create_engine(
        database_url,
        echo=settings.sql_echo,
        connect_args=connect_args,
        pool_pre_ping=not is_sqlite,
    )
    if is_sqlite:
        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return engine


engine = build_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def init_db(target_engine: Engine | None = None) -> None:
    """Create database tables if they do not exist and apply additive column migrations."""
    import app.chat.models  # noqa: F401 - ensure chat ORM models are registered on Base.metadata
    import app.db.models  # noqa: F401 - ensure ORM models are registered on Base.metadata

    active_engine = target_engine or engine
    Base.metadata.create_all(bind=active_engine)

    # Ensure pre-existing SQLite/PostgreSQL tables gain new additive JSON columns cleanly.
    inspector = inspect(active_engine)
    if "npcs" in inspector.get_table_names():
        existing_cols = {col["name"] for col in inspector.get_columns("npcs")}
        is_sqlite = active_engine.dialect.name == "sqlite"
        with active_engine.begin() as conn:
            if "narrative" not in existing_cols:
                default_expr = "'{}'" if is_sqlite else "'{}'::jsonb"
                col_type = "JSON" if is_sqlite else "JSONB"
                conn.execute(text(f"ALTER TABLE npcs ADD COLUMN narrative {col_type} NOT NULL DEFAULT {default_expr}"))
            if "custom_attributes" not in existing_cols:
                default_expr = "'[]'" if is_sqlite else "'[]'::jsonb"
                col_type = "JSON" if is_sqlite else "JSONB"
                conn.execute(text(f"ALTER TABLE npcs ADD COLUMN custom_attributes {col_type} NOT NULL DEFAULT {default_expr}"))


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

