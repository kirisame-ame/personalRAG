from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel

from controllers.config import DATA_DIR
from controllers.vector_store import (
    add_pdf_documents,
    delete_by_hash,
    delete_by_source,
    file_hash_exists,
    hash_bytes,
    list_sources,
)
from api.admin import require_admin

router = APIRouter( tags=["ingest"])


class IngestResponse(BaseModel):
    files_received: int
    files_indexed: int
    files_skipped: int
    files_failed: int = 0
    chunks_added: int
    added_hashes: list[str]
    skipped_hashes: list[str]
    failed_files: list[str] = []


class DeleteResponse(BaseModel):
    file_hash: str
    chunks_deleted: int


class DeleteBySourceResponse(BaseModel):
    source_file: str
    chunks_deleted: int


class SourceEntry(BaseModel):
    source_file: str
    file_hash: str


class ListSourcesResponse(BaseModel):
    items: list[SourceEntry]


@router.post("/", response_model=IngestResponse)
async def ingest(
    files: list[UploadFile] = File(...), _: None = Depends(require_admin)
) -> IngestResponse:
    if not files:
        raise HTTPException(status_code=400, detail="No files uploaded")

    data_path = Path(DATA_DIR)
    data_path.mkdir(parents=True, exist_ok=True)

    saved_paths = []
    hash_map: dict[Path, str] = {}
    skipped_hashes: list[str] = []
    pdf_files_received = 0
    for file in files:
        name = Path(file.filename or "").name
        if not name.lower().endswith(".pdf"):
            continue

        target = data_path / name
        if target.exists():
            base = target.stem
            suffix = target.suffix
            counter = 1
            while target.exists():
                target = data_path / f"{base}_{counter}{suffix}"
                counter += 1

        content = await file.read()
        if not content:
            continue

        pdf_files_received += 1
        file_hash = hash_bytes(content)
        if file_hash_exists(file_hash):
            skipped_hashes.append(file_hash)
            continue

        target.write_bytes(content)
        saved_paths.append(target)
        hash_map[target] = file_hash

    if not saved_paths and not skipped_hashes:
        raise HTTPException(status_code=400, detail="No valid PDF files uploaded")

    added_hashes: list[str] = []
    chunks_added = 0
    failed_files: list[str] = []
    for path in saved_paths:
        try:
            result = add_pdf_documents([path], hashes={path: hash_map[path]})
        except Exception:
            # Only this file is discarded; earlier files stay indexed on disk.
            failed_files.append(path.name)
            path.unlink(missing_ok=True)
            continue
        added_hashes.extend(result["added_hashes"])
        skipped_hashes.extend(result["skipped_hashes"])
        chunks_added += int(result["chunks_added"])
        if not result["added_hashes"] and not result["skipped_hashes"]:
            # The PDF had no loadable pages, so nothing was indexed.
            failed_files.append(path.name)
            path.unlink(missing_ok=True)
        elif not result["added_hashes"]:
            # Duplicate content is already indexed; drop the redundant file.
            path.unlink(missing_ok=True)

    if not added_hashes and not skipped_hashes and failed_files:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to index: {', '.join(failed_files)}",
        )

    return IngestResponse(
        files_received=pdf_files_received,
        files_indexed=len(added_hashes),
        files_skipped=len(skipped_hashes),
        files_failed=len(failed_files),
        chunks_added=chunks_added,
        added_hashes=added_hashes,
        skipped_hashes=skipped_hashes,
        failed_files=failed_files,
    )


@router.delete("/{file_hash}", response_model=DeleteResponse)
def delete_ingested(
    file_hash: str, remove_file: bool = False, _: None = Depends(require_admin)
) -> DeleteResponse:
    chunks_deleted = delete_by_hash(file_hash, remove_files=remove_file)
    if chunks_deleted == 0:
        raise HTTPException(status_code=404, detail="Hash not found")
    return DeleteResponse(file_hash=file_hash, chunks_deleted=chunks_deleted)


@router.delete("/source/{source_file}", response_model=DeleteBySourceResponse)
def delete_by_source_file(
    source_file: str, remove_file: bool = False, _: None = Depends(require_admin)
) -> DeleteBySourceResponse:
    chunks_deleted = delete_by_source(source_file, remove_files=remove_file)
    if chunks_deleted == 0:
        raise HTTPException(status_code=404, detail="Source file not found")
    return DeleteBySourceResponse(
        source_file=source_file, chunks_deleted=chunks_deleted
    )


@router.get("/files", response_model=ListSourcesResponse)
def list_ingested_sources(_: None = Depends(require_admin)) -> ListSourcesResponse:
    return ListSourcesResponse(items=list_sources())
