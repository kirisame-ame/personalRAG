import os
from urllib.parse import quote


def get_postgres_uri() -> str:
    """Build a connection URL without interpreting password characters as URL syntax."""
    if "POSTGRES_PASSWORD" not in os.environ:
        return os.environ["POSTGRES_URI"]

    user = quote(os.getenv("POSTGRES_USER", "personalrag"), safe="")
    password = quote(os.environ["POSTGRES_PASSWORD"], safe="")
    host = os.getenv("POSTGRES_HOST", "postgres")
    port = os.getenv("POSTGRES_PORT", "5432")
    database = quote(os.getenv("POSTGRES_DB", "personalrag"), safe="")
    return f"postgresql://{user}:{password}@{host}:{port}/{database}"
