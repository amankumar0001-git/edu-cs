"""Unit tests for proxy-aware rate-limit keying (the launch-blocking bug: behind a
reverse proxy every visitor shared one bucket because the socket peer is the proxy).
"""
from types import SimpleNamespace

import pytest
from starlette.requests import Request

from app.core import limiter as limiter_mod
from app.core.config import settings
from app.core.limiter import client_ip, enforce_shared_store, user_or_ip_key


def make_request(headers: dict | None = None, client_host: str | None = "203.0.113.9") -> Request:
    raw = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    scope = {
        "type": "http",
        "headers": raw,
        "client": (client_host, 12345) if client_host else None,
    }
    return Request(scope)


@pytest.fixture
def trust_proxy(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", True)


@pytest.fixture
def no_trust_proxy(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", False)


class TestClientIp:
    def test_untrusted_ignores_forwarded_headers(self, no_trust_proxy):
        # Spoofable headers must be ignored when we don't trust the proxy.
        req = make_request(
            {"x-real-ip": "1.2.3.4", "x-forwarded-for": "1.2.3.4"},
            client_host="10.0.0.5",
        )
        assert client_ip(req) == "10.0.0.5"

    def test_trusted_prefers_x_real_ip(self, trust_proxy):
        req = make_request(
            {"x-real-ip": "198.51.100.7", "x-forwarded-for": "spoofed, 198.51.100.7"},
            client_host="10.0.0.5",  # the proxy — must NOT be used
        )
        assert client_ip(req) == "198.51.100.7"

    def test_trusted_uses_rightmost_forwarded_for(self, trust_proxy):
        # No X-Real-IP: take the right-most XFF entry (appended by our own proxy);
        # the left-most is client-supplied and spoofable.
        req = make_request(
            {"x-forwarded-for": "9.9.9.9, 198.51.100.7"},
            client_host="10.0.0.5",
        )
        assert client_ip(req) == "198.51.100.7"

    def test_trusted_falls_back_to_peer_without_headers(self, trust_proxy):
        req = make_request({}, client_host="198.51.100.7")
        assert client_ip(req) == "198.51.100.7"

    def test_distinct_clients_get_distinct_keys_behind_proxy(self, trust_proxy):
        # The actual regression: two visitors behind the same proxy must not collide.
        a = make_request({"x-real-ip": "1.1.1.1"}, client_host="10.0.0.5")
        b = make_request({"x-real-ip": "2.2.2.2"}, client_host="10.0.0.5")
        assert client_ip(a) != client_ip(b)


class TestUserOrIpKey:
    def test_anonymous_falls_back_to_client_ip(self, trust_proxy):
        req = make_request({"x-real-ip": "198.51.100.7"}, client_host="10.0.0.5")
        assert user_or_ip_key(req) == "ip:198.51.100.7"

    def test_bearer_token_keys_by_user(self, no_trust_proxy):
        from app.core import security

        token = security.create_access_token("user-42")
        req = make_request({"authorization": f"Bearer {token}"}, client_host="10.0.0.5")
        assert user_or_ip_key(req) == "user:user-42"


class TestEnforceSharedStore:
    def _settings(self, **over):
        base = dict(
            IS_PRODUCTION=True,
            RATE_LIMIT_ENABLED=True,
            RATE_LIMIT_STORAGE_URI=None,
            RATE_LIMIT_ALLOW_INMEMORY=False,
        )
        base.update(over)
        return SimpleNamespace(**base)

    def test_prod_without_shared_store_fails_closed(self):
        with pytest.raises(RuntimeError, match="shared store"):
            enforce_shared_store(self._settings())

    def test_prod_with_redis_is_allowed(self):
        enforce_shared_store(self._settings(RATE_LIMIT_STORAGE_URI="redis://localhost:6379/0"))

    def test_prod_with_explicit_inmemory_optout_is_allowed(self):
        enforce_shared_store(self._settings(RATE_LIMIT_ALLOW_INMEMORY=True))

    def test_dev_without_shared_store_is_allowed(self):
        enforce_shared_store(self._settings(IS_PRODUCTION=False))

    def test_disabled_limiter_skips_check(self):
        enforce_shared_store(self._settings(RATE_LIMIT_ENABLED=False))

    def test_module_import_did_not_raise_in_test_env(self):
        # Sanity: the module-level enforce_shared_store() call is a no-op under test.
        assert limiter_mod.limiter is not None
