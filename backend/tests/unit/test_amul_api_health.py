"""Auth smoke tests for the Amul parlour + parlours API endpoints.

Mirrors test_api_health.py: env vars set before importing app.main,
asserts every new endpoint returns 401 without a Bearer token.
"""
import os

os.environ.setdefault("SUPABASE_URL", "https://test.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-key")
os.environ.setdefault("SUPABASE_JWT_SECRET", "test-secret")

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_parlours_endpoints_require_auth():
    assert client.get("/api/parlours").status_code == 401
    assert client.post("/api/parlours", json={"name": "X"}).status_code == 401


def test_parlour_detail_and_members_require_auth():
    assert client.get("/api/parlours/11111111-1111-1111-1111-111111111111").status_code == 401
    assert client.get("/api/parlours/11111111-1111-1111-1111-111111111111/members").status_code == 401


def test_amul_sales_endpoints_require_auth():
    assert client.get("/api/amul/sales", params={"parlour_id": "p1"}).status_code == 401
    assert client.post("/api/amul/sales", params={"parlour_id": "p1"}, json={}).status_code == 401


def test_amul_invoices_endpoints_require_auth():
    assert client.get("/api/amul/invoices", params={"parlour_id": "p1"}).status_code == 401
    assert client.get("/api/amul/invoices/11111111-1111-1111-1111-111111111111", params={"parlour_id": "p1"}).status_code == 401


def test_amul_analytics_requires_auth():
    assert client.get("/api/amul/analytics", params={"parlour_id": "p1"}).status_code == 401


def test_amul_sarvam_usage_requires_auth():
    assert client.get("/api/amul/sarvam-usage", params={"parlour_id": "p1"}).status_code == 401


def test_amul_invoice_upload_requires_auth():
    assert client.post("/api/amul/invoices/upload").status_code == 401


def test_create_parlour_blocks_non_primary_user(monkeypatch):
    from app.dependencies import CurrentUser, get_current_user
    from app.services import parlours_svc

    called = {"count": 0}

    def fake_create(*args, **kwargs):
        called["count"] += 1
        return {"id": "p1", "name": "Test"}

    monkeypatch.setattr(parlours_svc, "create_parlour", fake_create)
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        id="u-roshan", email="roshanharak@gmail.com", access_token="tok"
    )
    try:
        res = client.post("/api/parlours", json={"name": "Vastu shilp"})
        assert res.status_code == 403
        assert called["count"] == 0
    finally:
        app.dependency_overrides.pop(get_current_user, None)


def test_create_parlour_allows_primary_user(monkeypatch):
    from app.dependencies import CurrentUser, get_current_user
    from app.services import parlours_svc

    monkeypatch.setattr(
        parlours_svc, "create_parlour", lambda *a, **kw: {"id": "p1", "name": "New Shop"}
    )
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        id="u-owner", email="saurabhharak1997@gmail.com", access_token="tok"
    )
    try:
        res = client.post("/api/parlours", json={"name": "New Shop"})
        assert res.status_code == 200
        assert res.json()["data"]["name"] == "New Shop"
    finally:
        app.dependency_overrides.pop(get_current_user, None)
