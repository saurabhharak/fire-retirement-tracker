"""Kite Connect service: OAuth, session management, portfolio fetching."""
import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from kiteconnect import KiteConnect

from app.config import get_settings
from app.core.models import KiteHolding, KiteSIP
from app.exceptions import DataNotFoundError, ExternalServiceError
from app.services.supabase_client import get_service_client, get_user_client

logger = logging.getLogger(__name__)

# IST offset for token expiry calculation
IST = timezone(timedelta(hours=5, minutes=30))

WEEKS_PER_MONTH = 52 / 12  # ~= 4.333 (weekly SIPs run 52 weeks a year)


def _normalize_sip_to_monthly(sip: dict) -> float:
    """Convert a SIP's instalment amount to its monthly-equivalent.

    - weekly:    amount * 52/12 (4.333x) — NOT amount * 4, which understates it
    - quarterly: amount / 3
    - monthly / unknown: amount as-is
    """
    amt = float(sip.get("instalment_amount", 0))
    freq = sip.get("frequency", "monthly")
    if freq == "weekly":
        return amt * WEEKS_PER_MONTH
    if freq == "quarterly":
        return amt / 3
    return amt


def _get_state_secret(settings) -> str:
    """Return the Kite state signing secret, failing closed if unset/weak.

    HMAC with an empty key is valid per PyJWT, so an unset secret would make
    state JWTs forgeable (any user_id/nonce could be claimed).
    """
    secret = settings.kite_state_secret
    if len(secret) < 32:
        raise ExternalServiceError("Kite Connect is not configured")
    return secret


def generate_login_url(user_id: str) -> str:
    """Create Kite login URL with signed state JWT + store nonce."""
    settings = get_settings()
    secret = _get_state_secret(settings)
    nonce = str(uuid.uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    # Store nonce for one-time use verification
    try:
        client = get_service_client()
        client.table("kite_oauth_nonces").insert({
            "nonce": nonce,
            "user_id": user_id,
            "expires_at": expires_at.isoformat(),
        }).execute()
    except Exception as e:
        logger.error("Could not store OAuth nonce for user %s: %s", user_id, type(e).__name__)
        raise ExternalServiceError("Could not initiate Kite login") from e

    # Sign state JWT with dedicated secret
    state = jwt.encode(
        {
            "user_id": user_id,
            "nonce": nonce,
            "iss": "fire-tracker",
            "aud": "kite-oauth-state",
            "exp": expires_at,
        },
        secret,
        algorithm="HS256",
    )

    login_url = (
        f"https://kite.zerodha.com/connect/login"
        f"?v=3&api_key={settings.kite_api_key}&state={state}"
    )

    # Clean up expired nonces opportunistically
    _cleanup_expired_nonces()

    return login_url


def exchange_token(request_token: str, state: str) -> str:
    """Validate state + nonce, exchange for access_token, store session.

    Returns the user_id from the state JWT.
    Uses service-role client (no Supabase JWT available on callback).

    A valid signed state is MANDATORY. The old "most recent unexpired nonce"
    fallback was removed: it let any callback bind a Zerodha session to
    whichever user had most recently initiated login (cross-account binding).
    """
    settings = get_settings()
    secret = _get_state_secret(settings)
    client = get_service_client()

    if not state:
        raise ExternalServiceError("Missing authorization state. Please start the connection again.")

    # Validate state JWT
    try:
        payload = jwt.decode(
            state,
            secret,
            algorithms=["HS256"],
            audience="kite-oauth-state",
            issuer="fire-tracker",
        )
    except jwt.ExpiredSignatureError:
        raise ExternalServiceError("Authorization expired. Please try again.")
    except jwt.InvalidTokenError:
        raise ExternalServiceError("Invalid authorization state.")

    user_id = payload.get("user_id")
    nonce = payload.get("nonce")
    if not user_id or not nonce:
        raise ExternalServiceError("Invalid authorization state.")

    # Atomically claim the nonce (one-time use): the conditional UPDATE only
    # matches when the nonce exists, is unclaimed, and unexpired. Two
    # concurrent callbacks presenting the same state cannot both succeed.
    try:
        claimed = (
            client.table("kite_oauth_nonces")
            .update({"used_at": datetime.now(timezone.utc).isoformat()})
            .eq("nonce", nonce)
            .gt("expires_at", datetime.now(timezone.utc).isoformat())
            .execute()
        )
        if not claimed.data:
            raise ExternalServiceError("Authorization already used or expired.")
    except ExternalServiceError:
        raise
    except Exception as e:
        logger.error("Nonce verification failed for user %s: %s", user_id, type(e).__name__)
        raise ExternalServiceError("Authorization verification failed.") from e

    # Exchange request_token for access_token via Kite API
    try:
        kite = KiteConnect(api_key=settings.kite_api_key)
        data = kite.generate_session(request_token, api_secret=settings.kite_api_secret)
        access_token = data["access_token"]
    except Exception as e:
        logger.error("Kite token exchange failed for user %s: %s", user_id, type(e).__name__)
        raise ExternalServiceError("Could not connect to Zerodha. Please try again.")

    # Calculate expiry (next day 6 AM IST)
    now_ist = datetime.now(IST)
    if now_ist.hour >= 6:
        expires_date = now_ist.date() + timedelta(days=1)
    else:
        expires_date = now_ist.date()
    expires_at = datetime(expires_date.year, expires_date.month, expires_date.day, 6, 0, tzinfo=IST)

    # Upsert session via service-role client (bypasses RLS)
    try:
        client.table("kite_sessions").upsert({
            "user_id": user_id,
            "access_token": access_token,
            "connected_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": expires_at.isoformat(),
        }).execute()
    except Exception as e:
        logger.error("Could not store Kite session for user %s: %s", user_id, type(e).__name__)
        raise ExternalServiceError("Could not save Kite connection.") from e

    return user_id


def get_session(user_id: str, access_token: str) -> Optional[dict]:
    """Get current Kite session for the user."""
    try:
        client = get_user_client(access_token)
        response = (
            client.table("kite_sessions")
            .select("access_token, expires_at, connected_at")
            .eq("user_id", user_id)
            .execute()
        )
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error("Could not load Kite session for user %s: %s", user_id, type(e).__name__)
        return None


def delete_session(user_id: str, access_token: str) -> None:
    """Remove Kite session (disconnect)."""
    try:
        client = get_user_client(access_token)
        client.table("kite_sessions").delete().eq("user_id", user_id).execute()
    except Exception as e:
        logger.error("Could not delete Kite session for user %s: %s", user_id, type(e).__name__)
        raise ExternalServiceError("Could not disconnect Kite.") from e


def fetch_portfolio(user_id: str, access_token: str, refresh: bool = False) -> dict:
    """Fetch portfolio from snapshot (< 15 min) or live Kite API, merge holdings + SIPs, save snapshot."""
    settings = get_settings()
    session = get_session(user_id, access_token)
    if not session:
        raise DataNotFoundError("Kite not connected")

    # Check if session is expired
    expires_at = datetime.fromisoformat(session["expires_at"])
    if datetime.now(timezone.utc) > expires_at.astimezone(timezone.utc):
        # Return cached snapshot with stale flag
        return _get_stale_portfolio(user_id, access_token)

    # Snapshot-first: serve recent (< 15 min) snapshot unless refresh=True
    if not refresh:
        cached = get_cached_portfolio(user_id, access_token)
        if cached and cached.get("synced_at"):
            try:
                synced_dt = datetime.fromisoformat(cached["synced_at"]).astimezone(timezone.utc)
                if (datetime.now(timezone.utc) - synced_dt).total_seconds() < 900:
                    cached["is_stale"] = False
                    cached["_from_cache"] = True
                    return cached
            except ValueError:
                pass

    # Call Kite API (holdings + SIPs concurrently)
    try:
        kite = KiteConnect(api_key=settings.kite_api_key)
        kite.set_access_token(session["access_token"])
        with ThreadPoolExecutor(max_workers=2) as pool:
            f_holdings = pool.submit(kite.mf_holdings)
            f_sips = pool.submit(kite.mf_sips)
            raw_holdings = f_holdings.result()
            raw_sips = f_sips.result()
    except Exception as e:
        logger.error("Kite API failed for user %s: %s", user_id, type(e).__name__)
        # Fall back to cached snapshot
        return _get_stale_portfolio(user_id, access_token)

    # Build SIP lookup by tradingsymbol
    sip_lookup: dict[str, dict] = {}
    active_sips = []
    total_monthly_sip = 0.0

    for sip in raw_sips:
        if sip.get("status") == "ACTIVE":
            sip_lookup[sip["tradingsymbol"]] = sip
            total_monthly_sip += _normalize_sip_to_monthly(sip)

        active_sips.append({
            "sip_id": str(sip.get("sip_id", "")),
            "fund": sip.get("fund", ""),
            "tradingsymbol": sip.get("tradingsymbol", ""),
            "status": sip.get("status", "ACTIVE"),
            "frequency": sip.get("frequency", "monthly"),
            "instalment_amount": float(sip.get("instalment_amount", 0)),
            "completed_instalments": int(sip.get("completed_instalments", 0)),
            "instalment_day": int(sip.get("instalment_day", 0)),
            "next_instalment": sip.get("next_instalment"),
        })

    # Build fund name lookup from SIP data (SIPs always have fund names)
    fund_name_lookup: dict[str, str] = {}
    for sip in raw_sips:
        ts = sip.get("tradingsymbol", "")
        name = sip.get("fund", "")
        if ts and name:
            fund_name_lookup[ts] = name

    # Process holdings + merge SIP data
    holdings = []
    total_invested = 0.0
    total_current = 0.0
    total_pnl = 0.0

    for h in raw_holdings:
        qty = float(h.get("quantity", 0))
        avg = float(h.get("average_price", 0))
        last = float(h.get("last_price", 0))
        invested = round(avg * qty, 2)
        current_value = round(last * qty, 2)
        # Compute P&L ourselves — Kite API often returns pnl=0 even when values differ
        pnl = round(current_value - invested, 2)
        pnl_pct = round((pnl / invested) * 100, 2) if invested > 0 else 0.0

        total_invested += invested
        total_current += current_value
        total_pnl += pnl

        # Merge SIP info
        ts = h.get("tradingsymbol", "")
        sip = sip_lookup.get(ts)

        # Resolve fund name: holdings > SIP data > tradingsymbol
        fund_name = h.get("fund", "") or fund_name_lookup.get(ts, "") or ts

        holdings.append({
            "fund": fund_name,
            "tradingsymbol": ts,
            "quantity": qty,
            "average_price": avg,
            "last_price": last,
            "last_price_date": h.get("last_price_date", ""),
            "pnl": pnl,
            "invested": invested,
            "current_value": current_value,
            "pnl_pct": pnl_pct,
            "sip_amount": float(sip["instalment_amount"]) if sip else None,
            "sip_frequency": sip.get("frequency") if sip else None,
            "sip_next_date": sip.get("next_instalment") if sip else None,
        })

    # Sort by current value descending
    holdings.sort(key=lambda x: x["current_value"], reverse=True)

    overall_pnl_pct = round((total_pnl / total_invested) * 100, 2) if total_invested > 0 else 0.0
    synced_at = datetime.now(timezone.utc).isoformat()

    # Validate through Pydantic models before saving to JSONB
    validated_holdings = [KiteHolding(**h).model_dump() for h in holdings]
    validated_sips = [KiteSIP(**s).model_dump() for s in active_sips]

    portfolio = {
        "holdings": validated_holdings,
        "sips": validated_sips,
        "total_invested": round(total_invested, 2),
        "current_value": round(total_current, 2),
        "total_pnl": round(total_pnl, 2),
        "pnl_pct": overall_pnl_pct,
        "total_monthly_sip": round(total_monthly_sip, 2),
        "active_sip_count": len([s for s in active_sips if s["status"] == "ACTIVE"]),
        "synced_at": synced_at,
        "is_stale": False,
    }

    # Save snapshot
    try:
        client = get_user_client(access_token)
        client.table("mf_portfolio_snapshots").upsert({
            "user_id": user_id,
            "snapshot_data": portfolio,
            "synced_at": synced_at,
        }).execute()
    except Exception as e:
        logger.warning("Could not save portfolio snapshot for user %s: %s", user_id, type(e).__name__)

    return portfolio


def get_last_sync(user_id: str, access_token: str) -> Optional[str]:
    """Return only synced_at timestamp from the latest snapshot (lightweight)."""
    try:
        client = get_user_client(access_token)
        response = (
            client.table("mf_portfolio_snapshots")
            .select("synced_at")
            .eq("user_id", user_id)
            .execute()
        )
        return response.data[0].get("synced_at") if response.data else None
    except Exception as e:
        logger.error("Could not load Kite last_sync for user %s: %s", user_id, type(e).__name__)
        return None


def get_cached_portfolio(user_id: str, access_token: str) -> Optional[dict]:
    """Return last snapshot for offline/expired viewing."""
    try:
        client = get_user_client(access_token)
        response = (
            client.table("mf_portfolio_snapshots")
            .select("snapshot_data, synced_at")
            .eq("user_id", user_id)
            .execute()
        )
        if response.data:
            snapshot = response.data[0]["snapshot_data"]
            snapshot["is_stale"] = True
            snapshot["synced_at"] = response.data[0]["synced_at"]
            return snapshot
        return None
    except Exception as e:
        logger.error("Could not load cached portfolio for user %s: %s", user_id, type(e).__name__)
        return None


def _get_stale_portfolio(user_id: str, access_token: str) -> dict:
    """Get cached portfolio with stale flag, or raise error."""
    cached = get_cached_portfolio(user_id, access_token)
    if cached:
        return cached
    raise ExternalServiceError("Kite session expired. Please reconnect to Zerodha.")


def _cleanup_expired_nonces() -> None:
    """Delete expired OAuth nonces (opportunistic cleanup)."""
    try:
        client = get_service_client()
        client.table("kite_oauth_nonces").delete().lt(
            "expires_at", datetime.now(timezone.utc).isoformat()
        ).execute()
    except Exception:
        pass  # Non-critical cleanup
