import os
import tempfile
import pytest
from fastapi.testclient import TestClient

# Use an isolated temp SQLite database for tests
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name.replace(chr(92), '/')}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_profiles_and_pin(client):
    r = client.get("/api/profiles")
    assert r.status_code == 200
    profiles = r.json()
    assert len(profiles) >= 2
    assert any(p["role"] == "adult" for p in profiles)
    assert any(p["role"] == "preteen" for p in profiles)

    r_pin = client.post("/api/settings/verify-pin", json={"pin": "1234"})
    assert r_pin.status_code == 200
    assert r_pin.json()["valid"] is True

    r_bad = client.post("/api/settings/verify-pin", json={"pin": "9999"})
    assert r_bad.json()["valid"] is False


def test_dashboard_and_context_filters(client):
    r = client.get("/api/dashboard/today")
    assert r.status_code == 200
    data = r.json()
    assert "active_momentum" in data
    assert "preteen_routine_strip" in data
    assert "skill_pulse" in data
    # Multi-step project should surface its next uncompleted subtask with Step X of Y
    oil_steps = [item for item in data["active_momentum"] if item.get("project_title") == "Get oil changed"]
    assert len(oil_steps) == 1
    assert oil_steps[0]["step_index"] == 2
    assert oil_steps[0]["step_total"] == 3

    # Context filters
    for f in ["10m", "low_energy", "quick_finish", "try_new"]:
        rf = client.get(f"/api/dashboard/today?context_filter={f}")
        assert rf.status_code == 200


def test_partial_logging_and_rollup(client):
    # Create a parent project with two subtasks
    p = client.post("/api/tasks", json={"title": "Test Project", "manual_est_mins": 60}).json()
    s1 = client.post("/api/tasks", json={"title": "Step 1", "parent_id": p["id"], "manual_est_mins": 10}).json()
    s2 = client.post("/api/tasks", json={"title": "Step 2", "parent_id": p["id"], "manual_est_mins": 20}).json()

    # Log partial progress on s1
    log_r = client.post(f"/api/tasks/{s1['id']}/log", json={"minutes_logged": 5, "progress_delta": 50})
    assert log_r.status_code == 200
    assert log_r.json()["task"]["progress_pct"] == 50

    # Complete s1
    done_r = client.post(f"/api/tasks/{s1['id']}/log", json={"minutes_logged": 5, "mark_done": True})
    assert done_r.status_code == 200
    assert done_r.json()["task"]["status"] == "done"

    # Parent calc_est_mins should now be 20 (only s2 remains)
    tasks = client.get("/api/tasks").json()
    parent_after = next(t for t in tasks if t["id"] == p["id"])
    assert parent_after["calc_est_mins"] == 20
    assert parent_after["progress_pct"] == 50


def test_rolling_recurrence_completion(client):
    t = client.post(
        "/api/tasks",
        json={
            "title": "Water plants",
            "manual_est_mins": 10,
            "recurrence": {"mode": "rolling", "interval_days": 7},
        },
    ).json()
    r = client.post(f"/api/tasks/{t['id']}/log", json={"minutes_logged": 8, "mark_done": True})
    assert r.status_code == 200
    res = r.json()
    assert res["completed_cycle"] is True
    # Rolling task stays active with progress reset to 0 and due_date pushed forward
    assert res["task"]["status"] == "active"
    assert res["task"]["progress_pct"] == 0
    assert res["task"]["due_date"] is not None
    assert res["task"]["calc_est_mins"] == 8


def test_skill_matrix_and_leveling(client):
    m = client.get("/api/skills/matrix").json()
    assert len(m["profiles"]) >= 2
    assert len(m["skills"]) >= 6
    assert len(m["cells"]) >= 12

    cell = m["cells"][0]
    r_mvs = client.post(
        "/api/skills/log-mvs",
        json={"user_id": cell["user_id"], "skill_id": cell["skill_id"], "minutes_logged": 5},
    )
    assert r_mvs.status_code == 200
    assert r_mvs.json()["bar_progress_pct"] >= cell["bar_progress_pct"]

    # Pick for today
    r_pick = client.post(
        "/api/skills/pick-for-today",
        json={"user_id": cell["user_id"], "skill_id": cell["skill_id"], "session_size": "mvs"},
    )
    assert r_pick.status_code == 201
    assert r_pick.json()["session_size"] == "mvs"


def test_assistant_deterministic_fallback(client):
    r = client.post(
        "/api/assistant/suggest",
        json={"mode": "breakdown", "title": "Clean out hall closet"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["source"] == "deterministic"
    assert len(data["suggestions"]) >= 3
