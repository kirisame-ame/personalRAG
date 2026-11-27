import os
from datetime import date
from typing import Literal
from uuid import UUID

import psycopg
from psycopg.rows import dict_row

from controllers.postgres_config import get_postgres_uri

ContentKind = Literal["papers", "publications"]

TABLES: tuple[ContentKind, ...] = ("papers", "publications")


def _connect():
    return psycopg.connect(get_postgres_uri(), row_factory=dict_row)


def initialize_content_tables() -> None:
    with _connect() as connection, connection.cursor() as cursor:
        for table in TABLES:
            cursor.execute(f"""
                CREATE TABLE IF NOT EXISTS {table} (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    publication_date DATE NOT NULL,
                    thumbnail BYTEA NOT NULL,
                    thumbnail_mime TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """)
            cursor.execute(
                f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS publication_date DATE"
            )
            cursor.execute(f"""
                UPDATE {table}
                SET publication_date = created_at::date
                WHERE publication_date IS NULL
                """)
            cursor.execute(
                f"ALTER TABLE {table} ALTER COLUMN publication_date SET NOT NULL"
            )


def list_entries(kind: ContentKind) -> list[dict]:
    with _connect() as connection, connection.cursor() as cursor:
        cursor.execute(f"""
            SELECT id, url, title, description, publication_date,
                   created_at, updated_at
            FROM {kind}
            ORDER BY publication_date DESC, created_at DESC, id DESC
            """)
        return list(cursor.fetchall())


def create_entry(
    kind: ContentKind,
    *,
    url: str,
    title: str,
    description: str,
    publication_date: date,
    thumbnail: bytes,
    thumbnail_mime: str,
) -> dict:
    with _connect() as connection, connection.cursor() as cursor:
        cursor.execute(
            f"""
            INSERT INTO {kind} (
                url, title, description, publication_date,
                thumbnail, thumbnail_mime
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, url, title, description, publication_date,
                      created_at, updated_at
            """,
            (
                url,
                title,
                description,
                publication_date,
                thumbnail,
                thumbnail_mime,
            ),
        )
        return cursor.fetchone()


def update_entry(
    kind: ContentKind,
    entry_id: UUID,
    *,
    url: str,
    title: str,
    description: str,
    publication_date: date,
    thumbnail: bytes | None,
    thumbnail_mime: str | None,
) -> dict | None:
    with _connect() as connection, connection.cursor() as cursor:
        if thumbnail is None:
            cursor.execute(
                f"""
                UPDATE {kind}
                SET url = %s, title = %s, description = %s,
                    publication_date = %s, updated_at = NOW()
                WHERE id = %s
                RETURNING id, url, title, description, publication_date,
                          created_at, updated_at
                """,
                (url, title, description, publication_date, entry_id),
            )
        else:
            cursor.execute(
                f"""
                UPDATE {kind}
                SET url = %s, title = %s, description = %s,
                    publication_date = %s, thumbnail = %s,
                    thumbnail_mime = %s, updated_at = NOW()
                WHERE id = %s
                RETURNING id, url, title, description, publication_date,
                          created_at, updated_at
                """,
                (
                    url,
                    title,
                    description,
                    publication_date,
                    thumbnail,
                    thumbnail_mime,
                    entry_id,
                ),
            )
        return cursor.fetchone()


def delete_entry(kind: ContentKind, entry_id: UUID) -> bool:
    with _connect() as connection, connection.cursor() as cursor:
        cursor.execute(f"DELETE FROM {kind} WHERE id = %s", (entry_id,))
        return cursor.rowcount > 0


def get_thumbnail(kind: ContentKind, entry_id: UUID) -> dict | None:
    with _connect() as connection, connection.cursor() as cursor:
        cursor.execute(
            f"""
            SELECT thumbnail, thumbnail_mime, updated_at
            FROM {kind}
            WHERE id = %s
            """,
            (entry_id,),
        )
        return cursor.fetchone()
