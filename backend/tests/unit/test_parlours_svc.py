"""Unit tests for parlours_svc (multi-tenant parlour + membership CRUD).

Uses the _FakeClient + monkeypatch pattern from test_svc_regressions.py.
The service layer enforces membership (role gate) in addition to RLS.
"""

import pytest

from app.exceptions import DataNotFoundError, ForbiddenError
from app.services import parlours_svc


class _FakeClient:
    """Minimal stand-in for the Supabase query chain."""

    def __init__(self, rows_by_table=None):
        self._rows_by_table = rows_by_table or {}
        self._table_name = None
        self.calls = []

    def table(self, name):
        self._table_name = name
        self.calls.append(("table", name))
        return self

    def select(self, *args, **kwargs):
        self.calls.append(("select", args, kwargs))
        return self

    def eq(self, *args, **kwargs):
        self.calls.append(("eq", args))
        return self

    def order(self, *args, **kwargs):
        self.calls.append(("order", args))
        return self

    def insert(self, payload):
        self.calls.append(("insert", payload))
        return self

    def update(self, payload):
        self.calls.append(("update", payload))
        return self

    def execute(self):
        class _Resp:
            data = self._rows_by_table.get(self._table_name, [])

        return _Resp()


def _make_rows(parlours=None, members=None):
    return {
        "parlours": parlours or [],
        "parlour_members": members or [],
    }


# ===================================================================
# _verify_parlour_membership
# ===================================================================
class TestVerifyMembership:
    def test_member_returns_role(self, monkeypatch):
        fake = _FakeClient(
            _make_rows(members=[{"parlour_id": "p1", "member_id": "u1", "role": "owner"}])
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        role = parlours_svc._verify_parlour_membership("p1", "u1", "tok")
        assert role == "owner"

    def test_non_member_raises(self, monkeypatch):
        fake = _FakeClient(_make_rows(members=[]))
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(DataNotFoundError):
            parlours_svc._verify_parlour_membership("p1", "u1", "tok")


# ===================================================================
# _require_owner
# ===================================================================
class TestRequireOwner:
    def test_owner_passes(self, monkeypatch):
        fake = _FakeClient(
            _make_rows(members=[{"parlour_id": "p1", "member_id": "u1", "role": "owner"}])
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        parlours_svc._require_owner("p1", "u1", "tok")  # no raise

    def test_data_entry_raises_forbidden(self, monkeypatch):
        fake = _FakeClient(
            _make_rows(members=[{"parlour_id": "p1", "member_id": "u1", "role": "data_entry"}])
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(ForbiddenError):
            parlours_svc._require_owner("p1", "u1", "tok")


# ===================================================================
# create_parlour / list_user_parlours / get_parlour / update_parlour
# ===================================================================
class TestParlourCrud:
    def test_create_parlour_returns_parlour_with_owner_id(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlours": [
                    {"id": "p1", "name": "Vrindavan", "owner_id": "u1",
                     "sarvam_starting_credits": 100}
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        result = parlours_svc.create_parlour(
            "u1", {"name": "Vrindavan", "sarvam_starting_credits": 100}, "tok"
        )
        assert result["owner_id"] == "u1"
        assert result["name"] == "Vrindavan"

    def test_create_parlour_injects_owner_id(self, monkeypatch):
        inserted = {}
        fake = _FakeClient(_make_rows())

        orig_insert = fake.insert

        def _insert(payload):
            inserted.update(payload)
            return orig_insert(payload)

        fake.insert = _insert
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        parlours_svc.create_parlour(
            "u1", {"name": "Vrindavan", "sarvam_starting_credits": 100}, "tok"
        )
        assert inserted.get("owner_id") == "u1"

    def test_list_user_parlours_returns_member_parlours(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {
                        "parlour_id": "p1", "member_id": "u1", "role": "owner",
                        "parlours": {"id": "p1", "name": "Vrindavan"},
                    },
                    {
                        "parlour_id": "p2", "member_id": "u1", "role": "data_entry",
                        "parlours": {"id": "p2", "name": "Second Parlour"},
                    },
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        result = parlours_svc.list_user_parlours("u1", "tok")
        assert len(result) == 2
        assert result[0]["name"] == "Vrindavan"
        assert result[0]["role"] == "owner"

    def test_get_parlour_for_non_member_raises_data_not_found(self, monkeypatch):
        fake = _FakeClient(_make_rows(members=[]))
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(DataNotFoundError):
            parlours_svc.get_parlour("p1", "u1", "tok")

    def test_update_parlour_owner_only(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlours": [{"id": "p1", "name": "Renamed", "owner_id": "u1"}],
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"}
                ],
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        result = parlours_svc.update_parlour("p1", "u1", {"name": "Renamed"}, "tok")
        assert result["name"] == "Renamed"

    def test_update_parlour_non_owner_raises_forbidden(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlours": [],
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "data_entry"}
                ],
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(ForbiddenError):
            parlours_svc.update_parlour("p1", "u1", {"name": "Renamed"}, "tok")


# ===================================================================
# members management
# ===================================================================
class TestMembers:
    def test_list_members_owner_only(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"},
                    {"parlour_id": "p1", "member_id": "u2", "role": "data_entry"},
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        monkeypatch.setattr(parlours_svc, "_list_auth_users", lambda: {})
        result = parlours_svc.list_members("p1", "u1", "tok")
        assert len(result) == 2

    def test_list_members_enriches_with_email_and_phone(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"id": "m1", "parlour_id": "p1", "member_id": "u1", "role": "owner"},
                    {"id": "m2", "parlour_id": "p1", "member_id": "u2",
                     "role": "data_entry", "phone": "+919876543211"},
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        monkeypatch.setattr(
            parlours_svc,
            "_list_auth_users",
            lambda: {
                "u1": {"email": "owner@example.com", "phone": None},
                "u2": {"email": None, "phone": "+919876543222"},
            },
        )
        result = parlours_svc.list_members("p1", "u1", "tok")
        by_id = {r["member_id"]: r for r in result}
        assert by_id["u1"]["email"] == "owner@example.com"
        assert by_id["u2"]["email"] is None
        # row's own phone wins over the auth user's
        assert by_id["u2"]["phone"] == "+919876543211"

    def test_add_member_resolves_email_to_user_id(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"}
                ]
            }
        )
        # email -> user_id resolution goes through the Admin Auth API
        monkeypatch.setattr(
            parlours_svc, "_resolve_user_id_by_email", lambda email: "u2"
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        monkeypatch.setattr(parlours_svc, "log_audit", lambda *a, **k: None)

        # Simulate insert returning the created row
        created = {
            "id": "m2", "parlour_id": "p1", "member_id": "u2", "role": "data_entry"
        }
        orig_insert = fake.insert

        def _insert(payload):
            fake._rows_by_table["parlour_members"] = [created]
            return orig_insert(payload)

        fake.insert = _insert

        result = parlours_svc.add_member(
            "p1", "swapnil@example.com", "data_entry", "u1", "tok"
        )
        assert result["member_id"] == "u2"
        assert result["role"] == "data_entry"

    def test_add_member_by_phone_creates_auth_user(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"}
                ]
            }
        )
        monkeypatch.setattr(
            parlours_svc, "_resolve_user_id_by_phone", lambda phone: None
        )
        monkeypatch.setattr(
            parlours_svc, "_create_user_by_phone", lambda phone: "u3"
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        monkeypatch.setattr(parlours_svc, "log_audit", lambda *a, **k: None)

        inserted = {}
        orig_insert = fake.insert

        def _insert(payload):
            inserted.update(payload)
            return orig_insert(payload)

        fake.insert = _insert

        parlours_svc.add_member("p1", None, "data_entry", "u1", "tok", phone="98765 43210")
        assert inserted["member_id"] == "u3"
        assert inserted["phone"] == "+919876543210"

    def test_add_member_by_phone_resolves_existing_user(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"}
                ]
            }
        )
        monkeypatch.setattr(
            parlours_svc, "_resolve_user_id_by_phone", lambda phone: "u4"
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        monkeypatch.setattr(parlours_svc, "log_audit", lambda *a, **k: None)

        parlours_svc.add_member("p1", None, "data_entry", "u1", "tok", phone="+919812345678")
        assert any(c[0] == "insert" for c in fake.calls)

    def test_add_member_with_invalid_phone_raises(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"}
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(DataNotFoundError):
            parlours_svc.add_member("p1", None, "data_entry", "u1", "tok", phone="123")

    def test_add_member_requires_email_or_phone(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "owner"}
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(DataNotFoundError):
            parlours_svc.add_member("p1", None, "data_entry", "u1", "tok")

    def test_add_member_non_owner_raises(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"parlour_id": "p1", "member_id": "u1", "role": "data_entry"}
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(ForbiddenError):
            parlours_svc.add_member("p1", "a@b.com", "data_entry", "u1", "tok")

    def test_remove_member_cannot_remove_owner(self, monkeypatch):
        fake = _FakeClient(
            {
                "parlour_members": [
                    {"id": "m1", "parlour_id": "p1", "member_id": "u2", "role": "owner"},
                    {"id": "m2", "parlour_id": "p1", "member_id": "u1", "role": "owner"},
                ]
            }
        )
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)
        with pytest.raises(ForbiddenError):
            parlours_svc.remove_member("p1", "m1", "u1", "tok")


class TestParlourCaching:
    """Tests for membership and auth-user directory TTL caches (PERF-10)."""

    def test_verify_parlour_membership_caches_and_expires(self, monkeypatch):
        parlours_svc.clear_caches()
        fake = _FakeClient(
            {"parlour_members": [{"parlour_id": "p1", "member_id": "u1", "role": "owner"}]}
        )
        call_count = 0
        orig_execute = fake.execute

        def _counting_execute():
            nonlocal call_count
            call_count += 1
            return orig_execute()

        fake.execute = _counting_execute
        monkeypatch.setattr(parlours_svc, "get_user_client", lambda token: fake)

        clock = [100.0]
        monkeypatch.setattr(parlours_svc.time, "monotonic", lambda: clock[0])

        assert parlours_svc._verify_parlour_membership("p1", "u1", "tok1") == "owner"
        assert parlours_svc._verify_parlour_membership("p1", "u1", "tok1") == "owner"
        assert call_count == 1

        clock[0] += 61.0
        assert parlours_svc._verify_parlour_membership("p1", "u1", "tok1") == "owner"
        assert call_count == 2
        parlours_svc.clear_caches()

    def test_list_auth_users_caches_for_5_minutes(self, monkeypatch):
        parlours_svc.clear_caches()
        http_calls = 0

        class _FakeResp:
            def raise_for_status(self):
                pass

            def json(self):
                return {"users": [{"id": "u1", "email": "a@b.com", "phone": None}], "nextPage": None}

        class _FakeHttp:
            def __init__(self, *a, **kw):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *a):
                pass

            def get(self, *a, **kw):
                nonlocal http_calls
                http_calls += 1
                return _FakeResp()

        monkeypatch.setattr(parlours_svc.httpx, "Client", _FakeHttp)
        clock = [1000.0]
        monkeypatch.setattr(parlours_svc.time, "monotonic", lambda: clock[0])

        u1 = parlours_svc._list_auth_users()
        u2 = parlours_svc._list_auth_users()
        assert u1 == u2
        assert http_calls == 1

        clock[0] += 301.0
        parlours_svc._list_auth_users()
        assert http_calls == 2
        parlours_svc.clear_caches()
