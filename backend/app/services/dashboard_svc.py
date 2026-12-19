"""Aggregated Dashboard loader — fetches all dashboard data in parallel."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from app.core.engine import (
    compute_derived_inputs,
    compute_growth_projection,
    compute_retirement_metrics,
)
from app.routers.projections import _pick_corpus_row
from app.services import (
    expenses_svc,
    fire_inputs_svc,
    income_svc,
    kite_svc,
    ledger_contacts_svc,
    precious_metals_svc,
    sip_log_svc,
)
from app.services.expenses_svc import compute_monthly_expense_total


def _load_kite_status(user_id: str, access_token: str) -> dict:
    session = kite_svc.get_session(user_id, access_token)
    if not session:
        return {"connected": False, "is_expired": False}

    expires_at = datetime.fromisoformat(session["expires_at"])
    is_expired = datetime.now(timezone.utc) > expires_at.astimezone(timezone.utc)
    last_sync = kite_svc.get_last_sync(user_id, access_token)

    return {
        "connected": True,
        "connected_at": session.get("connected_at"),
        "expires_at": session.get("expires_at"),
        "is_expired": is_expired,
        "last_sync": last_sync,
    }


def load_dashboard(user_id: str, access_token: str) -> dict:
    """Fetch all dashboard inputs concurrently and compute projections."""
    with ThreadPoolExecutor(max_workers=8) as pool:
        f_fire = pool.submit(fire_inputs_svc.load_fire_inputs, user_id, access_token)
        f_expenses = pool.submit(
            expenses_svc.load_fixed_expenses, user_id, access_token, True
        )
        f_income = pool.submit(income_svc.load_income_entries, user_id, access_token, 1)
        f_metals = pool.submit(
            precious_metals_svc.compute_portfolio_summary, user_id, access_token
        )
        f_sip_total = pool.submit(
            sip_log_svc.get_total_sip_invested, user_id, access_token
        )
        f_ledger = pool.submit(
            ledger_contacts_svc.load_contacts, user_id, access_token, True
        )
        f_kite = pool.submit(_load_kite_status, user_id, access_token)
        f_sip_log = pool.submit(sip_log_svc.load_sip_logs, user_id, access_token, 6)

        fire_inputs = f_fire.result()
        expenses = f_expenses.result()
        income_latest = f_income.result()
        metals_summary = f_metals.result()
        sip_total = f_sip_total.result()
        ledger_contacts = f_ledger.result()
        kite_status = f_kite.result()
        sip_log = f_sip_log.result()

    growth = None
    retirement = None
    if fire_inputs is not None:
        growth_inputs = compute_derived_inputs(dict(fire_inputs))
        growth = compute_growth_projection(growth_inputs)

        if fire_inputs.get("monthly_expense", 0) == 0:
            ret_raw = dict(fire_inputs)
            ret_raw["monthly_expense"] = compute_monthly_expense_total(expenses)
            ret_inputs = compute_derived_inputs(ret_raw)
            ret_proj = compute_growth_projection(ret_inputs)
        else:
            ret_inputs = growth_inputs
            ret_proj = growth

        corpus = _pick_corpus_row(
            ret_proj, ret_inputs["years_to_retirement"], ret_inputs["blended_return"]
        )
        retirement = compute_retirement_metrics(ret_inputs, corpus)

    total_gave = round(sum(float(c["total_gave"]) for c in ledger_contacts), 2)
    total_received = round(sum(float(c["total_received"]) for c in ledger_contacts), 2)
    ledger_summary = {
        "total_gave": total_gave,
        "total_received": total_received,
        "net_balance": round(total_gave - total_received, 2),
        "people_count": len(ledger_contacts),
    }

    return {
        "fire_inputs": fire_inputs,
        "growth": growth,
        "retirement": retirement,
        "income_latest": income_latest,
        "expenses": expenses,
        "metals_summary": metals_summary,
        "sip_total": sip_total,
        "ledger_contacts": ledger_contacts,
        "ledger_summary": ledger_summary,
        "kite_status": kite_status,
        "sip_log": sip_log,
    }
