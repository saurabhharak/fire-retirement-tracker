"""Tests for GZipMiddleware and CORS preflight caching (PERF-05)."""

from fastapi.testclient import TestClient

from app.main import app


def test_cors_preflight_max_age() -> None:
    client = TestClient(app)
    resp = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-max-age") == "7200"


def test_gzip_middleware_compresses_large_responses() -> None:
    # Register a temporary route > 1KB or test an existing large route
    @app.get("/_test-large-gzip")
    def _large_payload():
        return {"items": ["x" * 100 for _ in range(30)]}

    client = TestClient(app)
    resp = client.get("/_test-large-gzip", headers={"Accept-Encoding": "gzip"})
    assert resp.status_code == 200
    assert resp.headers.get("content-encoding") == "gzip"
