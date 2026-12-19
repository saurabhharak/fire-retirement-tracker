"""Shared fixtures for unit tests."""

import pytest

from app.services import parlours_svc


@pytest.fixture(autouse=True)
def _clear_parlour_caches():
    parlours_svc.clear_caches()
    yield
    parlours_svc.clear_caches()
