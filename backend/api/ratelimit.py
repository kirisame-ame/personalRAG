import ipaddress
import os

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address

Network = ipaddress.IPv4Network | ipaddress.IPv6Network


def _trusted_proxies() -> tuple[Network, ...]:
    raw = os.getenv("TRUSTED_PROXY_IPS", "").strip()
    networks: list[Network] = []
    for value in raw.split(","):
        value = value.strip()
        if not value:
            continue
        try:
            networks.append(ipaddress.ip_network(value, strict=False))
        except ValueError:
            continue
    return tuple(networks)


def _is_trusted(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return any(address in network for network in _trusted_proxies())


def client_ip(request: Request) -> str:
    peer = get_remote_address(request)
    try:
        peer_address = ipaddress.ip_address(peer)
    except ValueError:
        return peer

    if not _is_trusted(peer_address):
        return peer

    forwarded = request.headers.get("x-forwarded-for")
    if not forwarded:
        return peer

    # Walk from the right: the nearest hop that is not a trusted proxy is the
    # client. The leftmost entries are client-supplied and can be spoofed.
    for hop in reversed(forwarded.split(",")):
        hop = hop.strip()
        if not hop:
            continue
        try:
            hop_address = ipaddress.ip_address(hop)
        except ValueError:
            continue
        if _is_trusted(hop_address):
            continue
        return hop
    return peer


limiter = Limiter(
    key_func=client_ip,
    storage_uri=os.getenv("RATELIMIT_STORAGE_URI", "redis://localhost:6379/0"),
    in_memory_fallback_enabled=False,
    # Default is "url", which puts path parameters (e.g. /history/<thread_id>)
    # in the limit scope, letting a caller get a fresh bucket per thread id.
    key_style="endpoint",
)
QUERY_RATE_LIMIT = os.getenv("QUERY_RATE_LIMIT", "5/minute")
LOGIN_RATE_LIMIT = os.getenv("LOGIN_RATE_LIMIT", "10/minute")
HISTORY_RATE_LIMIT = os.getenv("HISTORY_RATE_LIMIT", "30/minute")
DELETE_RATE_LIMIT = os.getenv("DELETE_RATE_LIMIT", "10/minute")
