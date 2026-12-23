import logging
import os
from typing import Annotated, Union

from contextlib import asynccontextmanager
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from limits.errors import StorageError
from pydantic import BaseModel
from slowapi.errors import RateLimitExceeded
from slowapi.extension import _rate_limit_exceeded_handler

from api.admin import has_valid_admin_session, router as admin_router
from api.ingest import router as ingest_router
from api.content import router as content_router
from api.deps import close_checkpointer, delete_all_messages, get_checkpointer
from api.query import router as query_router
from api.ratelimit import DELETE_RATE_LIMIT, limiter
from api.thread_tokens import verify_thread_token
from controllers.vector_store import ensure_indexed
from controllers.content import initialize_content_tables


@asynccontextmanager
async def warm_vector_store(app: FastAPI):
    ensure_indexed()
    initialize_content_tables()
    get_checkpointer()
    try:
        yield
    finally:
        close_checkpointer()


def _get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "").strip()
    if not raw:
        return ["http://localhost:5300", "http://127.0.0.1:5300"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


app = FastAPI(lifespan=warm_vector_store)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


async def rate_limit_storage_error(request: Request, exc: StorageError):
    return JSONResponse(
        status_code=503,
        content={"detail": "Rate-limit service is temporarily unavailable"},
    )


app.add_exception_handler(StorageError, rate_limit_storage_error)
cors_origins = _get_cors_origins()
if "*" in cors_origins:
    logging.warning(
        "CORS_ORIGINS contains '*': credentialed requests (admin cookies) will not "
        "work. List explicit origins instead."
    )
allow_credentials = "*" not in cors_origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(ingest_router, prefix="/ingest")
app.include_router(admin_router)
app.include_router(query_router, prefix="/query")
app.include_router(content_router)


class DeleteRequest(BaseModel):
    thread_id: str


@app.post("/delete")
@limiter.limit(DELETE_RATE_LIMIT)
def delete_thread(
    payload: DeleteRequest,
    request: Request,
    thread_token: Annotated[str | None, Header(alias="X-Thread-Token")] = None,
):
    if not verify_thread_token(payload.thread_id, thread_token) and not (
        has_valid_admin_session(request)
    ):
        raise HTTPException(status_code=403, detail="Invalid or expired thread token")
    delete_all_messages(payload.thread_id)
    return {"deleted": True}


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.get("/items/{item_id}")
def read_item(item_id: int, q: Union[str, None] = None):
    return {"item_id": item_id, "q": q}


if __name__ == "__main__":
    print("yo")
