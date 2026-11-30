from urllib.parse import parse_qs, urlparse
import json


class _MockResponse:
    def __init__(self, ok, payload, status_code=200):
        self.ok = ok
        self._payload = payload
        self.status_code = status_code

    def json(self):
        return self._payload


def test_auth_lifecycle_and_route_protection(client, monkeypatch):
    monkeypatch.setenv("TRAINTRACE_AUTH_ENABLED", "1")

    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/experiments/").status_code == 401

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "Researcher@Example.com",
            "password": "strong-password-123",
            "name": "Arpit",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["email"] == "researcher@example.com"
    assert client.get("/api/v1/auth/me").status_code == 200
    assert client.get("/api/v1/experiments/").status_code == 200

    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "researcher@example.com", "password": "strong-password-123", "name": "Dup"},
    )
    assert dup.status_code == 409

    assert client.post("/api/v1/auth/logout").status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401

    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "researcher@example.com", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    ok = client.post(
        "/api/v1/auth/login",
        json={"email": "researcher@example.com", "password": "strong-password-123"},
    )
    assert ok.status_code == 200
    assert client.get("/api/v1/experiments/").status_code == 200


def test_google_oauth_flow(client, monkeypatch):
    monkeypatch.setenv("TRAINTRACE_AUTH_ENABLED", "1")
    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLIENT_SECRET", raising=False)

    status = client.get("/api/v1/auth/status").json()
    assert status["auth_enabled"] is True
    assert status["google_configured"] is False
    assert client.get("/api/v1/auth/google/start", follow_redirects=False).status_code == 503

    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-client-secret")
    monkeypatch.setenv("GOOGLE_REDIRECT_URI", "http://localhost:3000/api/v1/auth/google/callback")

    start = client.get(
        "/api/v1/auth/google/start?next=/dashboard/compare",
        follow_redirects=False,
    )
    assert start.status_code == 302
    parsed = urlparse(start.headers["location"])
    assert parsed.netloc == "accounts.google.com"
    state = parse_qs(parsed.query)["state"][0]

    monkeypatch.setattr(
        "services.auth_service.requests.post",
        lambda *args, **kwargs: _MockResponse(True, {"access_token": "goog-token"}),
    )
    monkeypatch.setattr(
        "services.auth_service.requests.get",
        lambda *args, **kwargs: _MockResponse(
            True,
            {
                "sub": "google-sub-999",
                "email": "oauth.user@gmail.com",
                "name": "OAuth User",
                "picture": "https://example.com/avatar.png",
            },
        ),
    )

    cb = client.get(
        f"/api/v1/auth/google/callback?code=fake-code&state={state}",
        follow_redirects=False,
    )
    assert cb.status_code == 302
    assert cb.headers["location"].endswith("/dashboard/compare")

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "oauth.user@gmail.com"
    assert me.json()["user"]["provider"] == "google"

    # Per-user isolation: OAuth user starts with empty investigations and models
    assert client.get("/api/v1/experiments/").json()["experiments"] == []
    assert client.get("/api/v1/registry/models").json()["models"] == []

    created = client.post(
        "/api/v1/experiments/",
        json={
            "id": "exp_oauth_only",
            "name": "OAuth User Investigation",
            "objective": "Verify isolation",
            "hypothesis": "Only owner sees it",
        },
    )
    assert created.status_code == 201
    assert len(client.get("/api/v1/experiments/").json()["experiments"]) == 1

    # Switch to a different user and confirm they see an empty workspace
    client.post("/api/v1/auth/logout")
    client.post(
        "/api/v1/auth/register",
        json={"email": "other@example.com", "password": "strong-password-123", "name": "Other"},
    )
    assert client.get("/api/v1/experiments/").json()["experiments"] == []


def test_kaggle_callbacks_accept_only_the_active_run_token(client, config, monkeypatch):
    monkeypatch.setenv("TRAINTRACE_AUTH_ENABLED", "1")
    from db.database import database
    from jobs import submit_run

    submit_run(config)
    callback_token = "run-scoped-test-token"
    with database() as conn:
        row = conn.execute("SELECT payload FROM jobs WHERE id=?", (config.run_id,)).fetchone()
        job_payload = json.loads(row["payload"])
        job_payload["_callback_token"] = callback_token
        conn.execute(
            "UPDATE jobs SET kind='kaggle_train',status='RUNNING',payload=? WHERE id=?",
            (json.dumps(job_payload), config.run_id),
        )

    endpoint = f"/api/v1/runs/{config.run_id}/telemetry"
    metric = {
        "epoch": 1,
        "batch_idx": 1,
        "total_batches": 2,
        "batch_loss": 0.5,
        "running_acc": 50.0,
        "samples_per_sec": 10.0,
        "device_memory_mb": 12.0,
    }
    assert client.post(endpoint, json=metric).status_code == 401
    assert (
        client.post(
            endpoint,
            json=metric,
            headers={"X-TrainTrace-Callback-Token": "wrong-token"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            endpoint,
            json=metric,
            headers={"X-TrainTrace-Callback-Token": callback_token},
        ).status_code
        == 200
    )
