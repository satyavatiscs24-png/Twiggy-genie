from fastapi.testclient import TestClient


def test_health_live(client: TestClient) -> None:
    res = client.get("/health/live")
    assert res.status_code == 200
    assert res.headers["cache-control"] == "no-store, max-age=0"
    body = res.json()
    assert body["service"] == "commerce-api"
    assert body["status"] == "ok"
    assert "X-Request-ID" in res.headers


def test_health_ready_reports_counts_without_secrets(client: TestClient) -> None:
    res = client.get("/health/ready")
    assert res.status_code == 200
    body = res.json()
    assert body["checks"]["database"]["status"] == "ok"
    assert body["checks"]["dataset"]["details"]["restaurants_loaded"] == 2
    assert body["checks"]["dataset"]["details"]["dishes_loaded"] == 4
    assert body["checks"]["ai_provider"]["details"]["api_key_configured"] is False
    assert "gemini_api_key" not in str(body).lower()
