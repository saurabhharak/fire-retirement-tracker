"""Unit tests for Kite service optimizations (PERF-09)."""

from datetime import datetime, timedelta, timezone

from app.services import kite_svc


def test_get_last_sync_selects_only_synced_at(monkeypatch) -> None:
    select_calls: list[str] = []

    class _Query:
        def select(self, cols: str):
            select_calls.append(cols)
            return self

        def eq(self, *a, **kw):
            return self

        def execute(self):
            return type("R", (), {"data": [{"synced_at": "2026-01-01T00:00:00+00:00"}]})()

    class _Client:
        def table(self, name: str):
            assert name == "mf_portfolio_snapshots"
            return _Query()

    monkeypatch.setattr(kite_svc, "get_user_client", lambda tok: _Client())
    ts = kite_svc.get_last_sync("u1", "tok")
    assert ts == "2026-01-01T00:00:00+00:00"
    assert select_calls == ["synced_at"]


def test_fetch_portfolio_short_circuits_on_fresh_snapshot(monkeypatch) -> None:
    future = (datetime.now(timezone.utc) + timedelta(hours=4)).isoformat()
    recent_sync = (datetime.now(timezone.utc) - timedelta(minutes=3)).isoformat()

    monkeypatch.setattr(
        kite_svc,
        "get_session",
        lambda u, t: {"access_token": "ktok", "expires_at": future, "connected_at": recent_sync},
    )
    monkeypatch.setattr(
        kite_svc,
        "get_cached_portfolio",
        lambda u, t: {"total_invested": 1000, "synced_at": recent_sync, "is_stale": True},
    )

    def _fail_kite(*a, **kw):
        raise AssertionError("KiteConnect should not be instantiated on fresh snapshot")

    monkeypatch.setattr(kite_svc, "KiteConnect", _fail_kite)

    res = kite_svc.fetch_portfolio("u1", "tok", refresh=False)
    assert res["total_invested"] == 1000
    assert res["is_stale"] is False
    assert res.get("_from_cache") is True


def test_fetch_portfolio_refresh_bypasses_snapshot(monkeypatch) -> None:
    future = (datetime.now(timezone.utc) + timedelta(hours=4)).isoformat()
    recent_sync = (datetime.now(timezone.utc) - timedelta(minutes=3)).isoformat()

    monkeypatch.setattr(
        kite_svc,
        "get_session",
        lambda u, t: {"access_token": "ktok", "expires_at": future, "connected_at": recent_sync},
    )
    monkeypatch.setattr(
        kite_svc,
        "get_cached_portfolio",
        lambda u, t: {"total_invested": 1000, "synced_at": recent_sync, "is_stale": True},
    )

    called = {"holdings": 0, "sips": 0}

    class _FakeKite:
        def __init__(self, api_key: str):
            pass

        def set_access_token(self, tok: str):
            pass

        def mf_holdings(self):
            called["holdings"] += 1
            return []

        def mf_sips(self):
            called["sips"] += 1
            return []

    class _NoopClient:
        def table(self, name: str):
            return self

        def upsert(self, *a, **kw):
            return self

        def execute(self):
            return type("R", (), {"data": []})()

    monkeypatch.setattr(kite_svc, "KiteConnect", _FakeKite)
    monkeypatch.setattr(kite_svc, "get_user_client", lambda tok: _NoopClient())

    res = kite_svc.fetch_portfolio("u1", "tok", refresh=True)
    assert called == {"holdings": 1, "sips": 1}
    assert res["is_stale"] is False
    assert "_from_cache" not in res
