import hashlib
import hmac
import os
import time

THREAD_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60


def _session_secret() -> str | None:
    secret = os.environ.get("ADMIN_SESSION_SECRET", "")
    return secret or None


def _signature(thread_id: str, expires: int, secret: str) -> str:
    payload = f"{thread_id}:{expires}".encode()
    return hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()


def issue_thread_token(thread_id: str) -> str:
    """Create a signed token bound to a thread id."""
    secret = _session_secret()
    if not secret:
        raise RuntimeError("ADMIN_SESSION_SECRET is not configured")
    expires = int(time.time()) + THREAD_TOKEN_TTL_SECONDS
    return f"{expires}.{_signature(thread_id, expires, secret)}"


def verify_thread_token(thread_id: str, token: str | None) -> bool:
    """Check that a token was issued for this thread id and has not expired."""
    secret = _session_secret()
    if not secret or not token:
        return False
    try:
        expires_raw, signature = token.split(".", 1)
        expires = int(expires_raw)
    except (ValueError, TypeError):
        return False
    if expires <= int(time.time()):
        return False
    try:
        return hmac.compare_digest(
            signature, _signature(thread_id, expires, secret)
        )
    except TypeError:
        # compare_digest rejects non-ASCII str signatures.
        return False
