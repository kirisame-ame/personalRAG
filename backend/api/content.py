import hashlib
import re
from datetime import date
from typing import Annotated, Literal
from urllib.parse import urlparse
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel

from api.admin import require_admin
from controllers.content import (
    ContentKind,
    create_entry,
    delete_entry,
    get_thumbnail,
    list_entries,
    update_entry,
)

router = APIRouter(prefix="/content", tags=["content"])

MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


class ContentEntry(BaseModel):
    id: UUID
    url: str
    title: str
    description: str
    publication_date: date
    thumbnail_url: str
    created_at: str
    updated_at: str


class ContentListResponse(BaseModel):
    items: list[ContentEntry]


def _entry_response(kind: ContentKind, entry: dict) -> ContentEntry:
    version = int(entry["updated_at"].timestamp())
    return ContentEntry(
        id=entry["id"],
        url=entry["url"],
        title=entry["title"],
        description=entry["description"],
        publication_date=entry["publication_date"],
        created_at=entry["created_at"].isoformat(),
        updated_at=entry["updated_at"].isoformat(),
        thumbnail_url=f"/content/{kind}/{entry['id']}/thumbnail?v={version}",
    )


def _validate_text(url: str, title: str, description: str) -> tuple[str, str, str]:
    url = url.strip()
    title = title.strip()
    description = description.strip()
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(status_code=422, detail="URL must be a valid HTTP(S) URL")
    if not title:
        raise HTTPException(status_code=422, detail="Title is required")
    if not description:
        raise HTTPException(status_code=422, detail="Description is required")
    if len(re.findall(r"\S+", description)) > 200:
        raise HTTPException(
            status_code=422, detail="Description must be 200 words or fewer"
        )
    return url, title, description


async def _read_thumbnail(
    thumbnail: UploadFile | None, required: bool
) -> tuple[bytes | None, str | None]:
    if thumbnail is None:
        if required:
            raise HTTPException(status_code=422, detail="Thumbnail is required")
        return None, None
    if thumbnail.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=422, detail="Thumbnail must be a JPEG, PNG, or WebP image"
        )
    data = await thumbnail.read(MAX_THUMBNAIL_BYTES + 1)
    if not data:
        raise HTTPException(status_code=422, detail="Thumbnail cannot be empty")
    if len(data) > MAX_THUMBNAIL_BYTES:
        raise HTTPException(status_code=413, detail="Thumbnail must be 2 MB or smaller")
    signatures = {
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": len(data) >= 12
        and data.startswith(b"RIFF")
        and data[8:12] == b"WEBP",
    }
    if not signatures[thumbnail.content_type]:
        raise HTTPException(
            status_code=422, detail="Thumbnail contents do not match its image type"
        )
    return data, thumbnail.content_type


def _kind(kind: str) -> ContentKind:
    if kind not in {"research", "writings"}:
        raise HTTPException(status_code=404, detail="Content type not found")
    return kind


@router.get("/{kind}", response_model=ContentListResponse)
def get_entries(kind: Literal["research", "writings"]) -> ContentListResponse:
    resolved = _kind(kind)
    return ContentListResponse(
        items=[_entry_response(resolved, entry) for entry in list_entries(resolved)]
    )


@router.get("/{kind}/{entry_id}/thumbnail")
def thumbnail(kind: Literal["research", "writings"], entry_id: UUID) -> Response:
    resolved = _kind(kind)
    image = get_thumbnail(resolved, entry_id)
    if image is None:
        raise HTTPException(status_code=404, detail="Entry not found")
    data = bytes(image["thumbnail"])
    etag = hashlib.sha256(data).hexdigest()
    return Response(
        content=data,
        media_type=image["thumbnail_mime"],
        headers={
            "Cache-Control": "public, max-age=86400, must-revalidate",
            "ETag": f'"{etag}"',
        },
    )


@router.post("/{kind}", response_model=ContentEntry, status_code=201)
async def add_entry(
    kind: Literal["research", "writings"],
    url: Annotated[str, Form()],
    title: Annotated[str, Form()],
    description: Annotated[str, Form()],
    publication_date: Annotated[date, Form()],
    thumbnail: Annotated[UploadFile, File()],
    _: None = Depends(require_admin),
) -> ContentEntry:
    resolved = _kind(kind)
    url, title, description = _validate_text(url, title, description)
    image, mime = await _read_thumbnail(thumbnail, required=True)
    entry = create_entry(
        resolved,
        url=url,
        title=title,
        description=description,
        publication_date=publication_date,
        thumbnail=image or b"",
        thumbnail_mime=mime or "",
    )
    return _entry_response(resolved, entry)


@router.put("/{kind}/{entry_id}", response_model=ContentEntry)
async def edit_entry(
    kind: Literal["research", "writings"],
    entry_id: UUID,
    url: Annotated[str, Form()],
    title: Annotated[str, Form()],
    description: Annotated[str, Form()],
    publication_date: Annotated[date, Form()],
    thumbnail: Annotated[UploadFile | None, File()] = None,
    _: None = Depends(require_admin),
) -> ContentEntry:
    resolved = _kind(kind)
    url, title, description = _validate_text(url, title, description)
    image, mime = await _read_thumbnail(thumbnail, required=False)
    entry = update_entry(
        resolved,
        entry_id,
        url=url,
        title=title,
        description=description,
        publication_date=publication_date,
        thumbnail=image,
        thumbnail_mime=mime,
    )
    if entry is None:
        raise HTTPException(status_code=404, detail="Entry not found")
    return _entry_response(resolved, entry)


@router.delete("/{kind}/{entry_id}", status_code=204)
def remove_entry(
    kind: Literal["research", "writings"],
    entry_id: UUID,
    _: None = Depends(require_admin),
) -> Response:
    if not delete_entry(_kind(kind), entry_id):
        raise HTTPException(status_code=404, detail="Entry not found")
    return Response(status_code=204)
