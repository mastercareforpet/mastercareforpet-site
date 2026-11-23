import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def test_agent_gatekeeper_files_exist_and_point_to_trio():
    agents_path = os.path.join(ROOT, "AGENTS.md")
    claude_path = os.path.join(ROOT, "CLAUDE.md")
    assert os.path.exists(agents_path), "AGENTS.md must exist at repo root"
    assert os.path.exists(claude_path), "CLAUDE.md (@AGENTS.md bridge) must exist at repo root"
    with open(agents_path, "r", encoding="utf-8") as f:
        lines = f.readlines()
    assert len(lines) < 60, f"AGENTS.md must stay compact (<60 lines), found {len(lines)}"
    txt = "".join(lines)
    for req in (".ai/STATE.md", ".ai/checkpoints/PROJECT_STATE.json", ".ai/MAP.html", "codegraph"):
        assert req in txt, f"AGENTS.md missing required reference: {req}"
    with open(claude_path, "r", encoding="utf-8") as f:
        assert f.read().strip().startswith("@AGENTS.md"), "CLAUDE.md must import @AGENTS.md"


def test_state_md_exists_and_compact():
    state_path = os.path.join(ROOT, ".ai", "STATE.md")
    assert os.path.exists(state_path), ".ai/STATE.md must exist"
    with open(state_path, "r", encoding="utf-8") as f:
        lines = f.readlines()
    assert len(lines) < 100, f".ai/STATE.md must stay under 100 lines, found {len(lines)}"
    txt = "".join(lines)
    assert "**Checkpoint:**" in txt
    for heading in ("## 1.", "## 2."):
        assert heading in txt, f".ai/STATE.md missing required heading: {heading}"


def test_project_state_json_valid():
    path = os.path.join(ROOT, ".ai", "checkpoints", "PROJECT_STATE.json")
    assert os.path.exists(path), ".ai/checkpoints/PROJECT_STATE.json must exist"
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    for key in ("project", "git_commit", "codegraph", "architecture_layers", "guided_tour"):
        assert key in data, f"PROJECT_STATE.json missing key: {key}"
    assert data["git_commit"] != "unknown", "PROJECT_STATE.json git_commit must be a real hash (run from a git repo with at least one commit)"


def test_map_html_exists():
    path = os.path.join(ROOT, ".ai", "MAP.html")
    assert os.path.exists(path), ".ai/MAP.html must exist"
    with open(path, "r", encoding="utf-8") as f:
        txt = f.read()
    assert "DEFAULT_TASKS" in txt
    assert "ROADMAP_VERSION" in txt
