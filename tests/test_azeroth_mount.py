import httpx
import pytest
from fastapi.testclient import TestClient

import server

IMAGE = "https://render.worldofwarcraft.com/eu/npcs/zoom/creature-display-2404.jpg"
API = {
    "/data/wow/mount/index": {"mounts": [{"id": 6}, {"id": 7}]},
    "/data/wow/mount/6": {
        "name": "Brown Horse",
        "description": "A horse.",
        "creature_displays": [{"id": 2404}],
    },
    "/data/wow/mount/7": {"name": "No render", "creature_displays": []},
    "/data/wow/media/creature-display/2404": {"assets": [{"key": "zoom", "value": IMAGE}]},
}


@pytest.fixture
def blizzard(monkeypatch):
    """Fake Blizzard API. Returns the list of requests it received."""
    calls = []

    def handler(request):
        calls.append(request)
        if request.url.host == "oauth.battle.net":
            return httpx.Response(200, json={"access_token": "t0ken"})
        assert request.headers["authorization"] == "Bearer t0ken"
        assert request.url.params["namespace"] == "static-eu"
        body = API.get(request.url.path)
        return httpx.Response(200, json=body) if body else httpx.Response(404)

    real = httpx.AsyncClient
    monkeypatch.setattr(
        server.httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(handler), **kw),
    )
    monkeypatch.setattr(server, "BLIZZARD_CLIENT_ID", "id")
    monkeypatch.setattr(server, "BLIZZARD_CLIENT_SECRET", "s3cret")
    for cache in (server.mount_cache, server.blizzard_token_cache):
        monkeypatch.setattr(cache, "_store", {})
    return calls


@pytest.fixture
def client():
    return TestClient(server.app)


def test_without_key_answers_204(client, monkeypatch):
    monkeypatch.setattr(server, "BLIZZARD_CLIENT_ID", "")
    assert client.get("/azeroth/mount").status_code == 204


def test_random_mount_skips_those_without_render(client, blizzard):
    for _ in range(5):
        assert client.get("/azeroth/mount").json() == {
            "id": 6,
            "name": "Brown Horse",
            "description": "A horse.",
            "image": IMAGE,
        }


def test_mount_by_id_is_cached_and_never_leaks_credentials(client, blizzard):
    first = client.get("/azeroth/mount?id=6")
    n = len(blizzard)
    assert client.get("/azeroth/mount?id=6").json() == first.json()
    assert len(blizzard) == n
    assert "s3cret" not in first.text and "t0ken" not in first.text


def test_unknown_id_and_upstream_failure(client, blizzard, monkeypatch):
    assert client.get("/azeroth/mount?id=999").status_code == 404
    monkeypatch.delitem(API, "/data/wow/mount/6")
    assert client.get("/azeroth/mount?id=6").status_code == 502
