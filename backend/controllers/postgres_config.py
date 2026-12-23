import os
from urllib.parse import quote


def get_postgres_uri() -> str:
    """Build a connection URL without interpreting password characters as URL syntax."""
    if "POSTGRES_PASSWORD" not in os.environ:
        uri = os.environ.get("POSTGRES_URI")
        if not uri:
            raise RuntimeError(
                "Set POSTGRES_URI, or POSTGRES_PASSWORD (with POSTGRES_HOST, "
                "POSTGRES_PORT, POSTGRES_USER and POSTGRES_DB)."
            )
        return uri

    user = quote(os.getenv("POSTGRES_USER", "personalrag"), safe="")
    password = quote(os.environ["POSTGRES_PASSWORD"], safe="")
    host = os.getenv("POSTGRES_HOST", "postgres")
    port = os.getenv("POSTGRES_PORT", "5432")
    database = quote(os.getenv("POSTGRES_DB", "personalrag"), safe="")
    return f"postgresql://{user}:{password}@{host}:{port}/{database}"
