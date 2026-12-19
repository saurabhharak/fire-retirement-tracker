"""Supabase client factory for per-request authenticated access."""

import hashlib
import logging
import threading
import time
from collections import OrderedDict
from functools import lru_cache

from supabase import Client, ClientOptions, create_client

from app.config import get_settings

logger = logging.getLogger(__name__)

_USER_CLIENT_TTL_SECONDS = 60.0
_USER_CLIENT_MAX_SIZE = 32
_user_client_lock = threading.Lock()
_user_client_cache: OrderedDict[str, tuple[float, Client]] = OrderedDict()


@lru_cache
def get_anon_client() -> Client:
    """Get a Supabase client with the anon key (for non-authenticated operations)."""
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_key)


def get_user_client(access_token: str) -> Client:
    """Return a Supabase client scoped to a user's verified JWT for RLS.

    Passes the already-verified JWT via ClientOptions headers instead of
    auth.set_session() (which performs an extra GET /auth/v1/user network
    round-trip on every call), and reuses the keep-alive HTTP pool briefly
    per token.
    """
    token_key = hashlib.sha256(access_token.encode("utf-8")).hexdigest()
    now = time.monotonic()

    with _user_client_lock:
        cached = _user_client_cache.get(token_key)
        if cached and (now - cached[0]) < _USER_CLIENT_TTL_SECONDS:
            _user_client_cache.move_to_end(token_key)
            return cached[1]

    settings = get_settings()
    client = create_client(
        settings.supabase_url,
        settings.supabase_key,
        options=ClientOptions(headers={"Authorization": f"Bearer {access_token}"}),
    )

    with _user_client_lock:
        _user_client_cache[token_key] = (now, client)
        _user_client_cache.move_to_end(token_key)
        while len(_user_client_cache) > _USER_CLIENT_MAX_SIZE:
            _user_client_cache.popitem(last=False)

    return client


@lru_cache
def get_service_client() -> Client:
    """Service-role client for operations that bypass RLS (e.g., OAuth callback).

    Use sparingly — only when no Supabase JWT is available (browser redirects).
    """
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_service_key)
