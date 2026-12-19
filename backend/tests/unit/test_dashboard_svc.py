"""Unit tests for aggregated dashboard_svc (PERF-08)."""

from datetime import datetime, timedelta, timezone

from app.services import dashboard_svc


def _sample_fire_inputs() -> dict:
    return {
        "dob": "1992-01-01",
        "current_age": 34,
        "retirement_age": 45,
        "life_expectancy": 85,
        "monthly_expense": 0,
        "your_sip": 50000,
        "wife_sip": 25000,
        "existing_corpus": 2000000,
        "equity_pct": 0.7,
        "precious_metals_pct": 0.1,
        "cash_pct": 0.05,
        "equity_return": 0.12,
        "debt_return": 0.07,
        "precious_metals_return": 0.08,
        "cash_return": 0.04,
        "inflation": 0.06,
        "step_up_pct": 0.1,
        "swr": 0.04,
    }


def _mock_all_loaders(monkeypatch, fire_inputs_val):
    calls = {
        "fire_inputs": 0,
        "expenses": 0,
        "income": 0,
        "metals": 0,
        "sip_total": 0,
        "ledger": 0,
        "kite_session": 0,
        "kite_last_sync": 0,
        "sip_log": 0,
    }

    def _fire(u, t):
        calls["fire_inputs"] += 1
        return fire_inputs_val

    def _expenses(u, t, active_only=True):
        calls["expenses"] += 1
        return [{"id": "e1", "name": "Rent", "amount": 30000, "frequency": "monthly"}]

    def _income(u, t, limit=12):
        calls["income"] += 1
        return [{"month": 1, "year": 2026, "your_income": 150000, "wife_income": 80000}]

    def _metals(u, t, **kw):
        calls["metals"] += 1
        return {"total_invested": 100000, "current_value": 120000}

    def _sip_total(u, t):
        calls["sip_total"] += 1
        return 500000.0

    def _ledger(u, t, active_only=True):
        calls["ledger"] += 1
        return [{"id": "c1", "name": "Alice", "total_gave": 1000.0, "total_received": 250.0, "balance": 750.0, "balance_label": "owes you"}]

    def _kite_session(u, t):
        calls["kite_session"] += 1
        return {
            "access_token": "kt",
            "expires_at": (datetime.now(timezone.utc) + timedelta(hours=3)).isoformat(),
            "connected_at": "2026-01-01T00:00:00Z",
        }

    def _kite_sync(u, t):
        calls["kite_last_sync"] += 1
        return "2026-01-01T01:00:00Z"

    def _sip_log(u, t, limit=60):
        calls["sip_log"] += 1
        return [{"month": 1, "year": 2026, "planned_sip": 75000, "actual_invested": 75000}]

    monkeypatch.setattr(dashboard_svc.fire_inputs_svc, "load_fire_inputs", _fire)
    monkeypatch.setattr(dashboard_svc.expenses_svc, "load_fixed_expenses", _expenses)
    monkeypatch.setattr(dashboard_svc.income_svc, "load_income_entries", _income)
    monkeypatch.setattr(dashboard_svc.precious_metals_svc, "compute_portfolio_summary", _metals)
    monkeypatch.setattr(dashboard_svc.sip_log_svc, "get_total_sip_invested", _sip_total)
    monkeypatch.setattr(dashboard_svc.ledger_contacts_svc, "load_contacts", _ledger)
    monkeypatch.setattr(dashboard_svc.kite_svc, "get_session", _kite_session)
    monkeypatch.setattr(dashboard_svc.kite_svc, "get_last_sync", _kite_sync)
    monkeypatch.setattr(dashboard_svc.sip_log_svc, "load_sip_logs", _sip_log)
    return calls


def test_load_dashboard_calls_each_loader_once_and_computes_projections(monkeypatch) -> None:
    calls = _mock_all_loaders(monkeypatch, _sample_fire_inputs())
    data = dashboard_svc.load_dashboard("u1", "tok")

    assert all(v == 1 for v in calls.values()), f"Expected 1 call each, got {calls}"
    assert set(data.keys()) == {
        "fire_inputs",
        "growth",
        "retirement",
        "income_latest",
        "expenses",
        "metals_summary",
        "sip_total",
        "ledger_contacts",
        "ledger_summary",
        "kite_status",
        "sip_log",
    }
    assert isinstance(data["growth"], list) and len(data["growth"]) > 0
    assert isinstance(data["retirement"], dict)
    assert data["ledger_summary"] == {
        "total_gave": 1000.0,
        "total_received": 250.0,
        "net_balance": 750.0,
        "people_count": 1,
    }
    assert data["kite_status"]["connected"] is True
    assert data["kite_status"]["is_expired"] is False
    assert data["kite_status"]["last_sync"] == "2026-01-01T01:00:00Z"


def test_load_dashboard_without_fire_inputs_skips_projections(monkeypatch) -> None:
    calls = _mock_all_loaders(monkeypatch, None)
    data = dashboard_svc.load_dashboard("u1", "tok")

    assert calls["fire_inputs"] == 1
    assert data["fire_inputs"] is None
    assert data["growth"] is None
    assert data["retirement"] is None
