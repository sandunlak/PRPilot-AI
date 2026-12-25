
import os

from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker, declarative_base


DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL is None:
    database_password = os.getenv("DB_PASSWORD")
    if database_password is None:
        raise RuntimeError(
            "Set DB_PASSWORD or DATABASE_URL to configure PostgreSQL."
        )

    DATABASE_URL = URL.create(
        drivername="postgresql+psycopg",
        username=os.getenv("DB_USER", "prpilot"),
        password=database_password,
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "prpilot_db"),
    )


engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True
)


# Create Database Session
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)


# Base class for database models
Base = declarative_base()


# Database Connection Dependency
def get_db():

    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()
