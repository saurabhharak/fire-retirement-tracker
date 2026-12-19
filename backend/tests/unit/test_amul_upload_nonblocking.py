"""Verify /api/amul/invoices/upload does not block the asyncio event loop."""

import asyncio
import time
from types import SimpleNamespace

import httpx
import pytest
from httpx import ASGITransport

from app.dependencies import get_current_user
from app.main import app


@pytest.mark.anyio
async def test_upload_invoices_pdf_does_not_block_health(monkeypatch: pytest.MonkeyPatch) -> None:
    def _slow_extract(*args, **kwargs):
        time.sleep(0.5)
        return {"invoices": [], "credits_used": 0.0, "status": "success", "source": "mock", "skipped_undated": 0}

    monkeypatch.setattr("app.routers.amul.parlours_svc._verify_parlour_membership", lambda *a, **kw: "owner")
    monkeypatch.setattr("app.routers.amul.amul_invoices_svc.find_by_pdf_hash", lambda *a, **kw: None)
    monkeypatch.setattr("app.routers.amul.sarvam_client.extract_invoices_from_pdf", _slow_extract)
    monkeypatch.setattr("app.routers.amul.log_audit", lambda *a, **kw: None)

    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        id="00000000-0000-0000-0000-000000000001",
        access_token="tok",
    )
    try:
        transport = ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            upload_task = asyncio.create_task(
                client.post(
                    "/api/amul/invoices/upload",
                    data={"parlour_id": "p1", "use_docling": "false"},
                    files={"file": ("test.pdf", b"%PDF-1.4\n%%EOF", "application/pdf")},
                )
            )
            # Yield so the upload request starts and enters to_thread(sleep)
            await asyncio.sleep(0.05)

            t0 = time.monotonic()
            health_resp = await client.get("/api/health")
            health_elapsed = time.monotonic() - t0

            upload_resp = await upload_task

        assert health_resp.status_code == 200
        assert health_elapsed < 0.2, f"/api/health took {health_elapsed:.3f}s during upload"
        assert upload_resp.status_code == 200
    finally:
        app.dependency_overrides.pop(get_current_user, None)
