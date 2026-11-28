"""Generate .ai/checkpoints/PROJECT_STATE.json for this repo (Trio checkpoint).

Dynamic facts only (git commit, codegraph stats, file counts). Never hardcode
version numbers or node/edge counts; always re-derive them.
"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DEFAULT_AGENTS_MD = """# AI Agent Onboarding Protocol (READ FIRST)

Before scanning files, answering questions about this codebase, or modifying code, **every AI agent MUST read these files in order**:

1. **`.ai/STATE.md`** — Hot-state handoff (<100 lines): latest commit, current session changes, test verification, and next tasks.
2. **`.ai/checkpoints/PROJECT_STATE.json`** — Compact architecture snapshot (~1.5k tokens), core file map, guided tour, and local `codegraph` AST commands (`codegraph callers/callees/impact <symbol>`). **Do NOT blindly read all repository files or large asset/data bundles.**
3. **`.ai/MAP.html`** — Interactive feature checklist (`DEFAULT_TASKS` + `ROADMAP_VERSION`) and repository tree.

## Mandatory Repo Hygiene Rules
- **AI workspace isolation**: Store ALL plans, specs, mockups, and checkpoints strictly inside `.ai/` (`plans/`, `specs/`, `sketches/`, `checkpoints/`). Never drop AI markdown/HTML files in repo root or `docs/`.
- **Secrets & runtime data safety**: Never read, print, or commit `.env*`, private keys, SQLite `.db` files, or `logs/*`.
- **Checkpoint sync after changes**: Update `.ai/STATE.md` + `.ai/MAP.html`, run `CAP_NHAT_CHECKPOINT.bat` (or `python scripts/generate_checkpoint.py`), and verify with `pytest -q tests/test_checkpoint_integrity.py`.
"""


def ensure_agent_gatekeeper(root_dir: str, default_agents_md: str) -> None:
    agents_path = os.path.join(root_dir, "AGENTS.md")
    claude_path = os.path.join(root_dir, "CLAUDE.md")
    if not os.path.exists(agents_path):
        with open(agents_path, "w", encoding="utf-8", newline="\n") as f:
            f.write(default_agents_md.strip() + "\n")
    if not os.path.exists(claude_path):
        with open(claude_path, "w", encoding="utf-8", newline="\n") as f:
            f.write("@AGENTS.md\n")


def run(cmd, cwd=ROOT):
    try:
        out = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, shell=False)
        return out.stdout.strip()
    except Exception as e:
        return f"<error: {e}>"


def get_git_commit():
    h = run(["git", "rev-parse", "HEAD"])
    if not h or "error" in h:
        return "unknown"
    return h


def get_git_commit_short():
    h = run(["git", "rev-parse", "--short", "HEAD"])
    if not h or "error" in h:
        return "unknown"
    return h


def get_codegraph_status():
    """Parse `codegraph status .` output for Files/Nodes/Edges. Returns dict."""
    candidates = [
        "codegraph.cmd",
        "codegraph",
        r"C:\Users\thien\AppData\Local\codegraph\current\bin\codegraph.cmd",
    ]
    out = None
    for c in candidates:
        try:
            r = subprocess.run([c, "status", "."], cwd=ROOT, capture_output=True, text=True, shell=False)
            if r.returncode == 0 and r.stdout:
                out = r.stdout
                break
        except Exception:
            continue
    stats = {"files": None, "nodes": None, "edges": None, "raw_available": out is not None}
    if not out:
        return stats
    for line in out.splitlines():
        line = line.strip()
        if line.startswith("Files:"):
            stats["files"] = line.split(":", 1)[1].strip()
        elif line.startswith("Nodes:"):
            stats["nodes"] = line.split(":", 1)[1].strip()
        elif line.startswith("Edges:"):
            stats["edges"] = line.split(":", 1)[1].strip()
    return stats


def main():
    ensure_agent_gatekeeper(ROOT, DEFAULT_AGENTS_MD)

    commit = get_git_commit()
    commit_short = get_git_commit_short()
    cg = get_codegraph_status()

    state = {
        "project": "mastercareforpet-site",
        "description": "MasterCare For Pet — static multipage site (WordPress/Flatsome export) + Cloudflare Worker CMS (D1-backed) serving main.mastercareforpet.com",
        "git_commit": commit,
        "git_commit_short": commit_short,
        "codegraph": cg,
        "architecture_layers": [
            {
                "layer": "static-site",
                "desc": "18 root *.html pages + posts/*.html (25 articles) = 43 html files. Shared CTA/search via assets/js/site-cta.js and responsive fix via assets/css/header-fix.css.",
            },
            {
                "layer": "header-fix-override",
                "desc": "assets/css/header-fix.css linked into all 43 html files (root+posts) to fix invisible mobile hamburger icon and 768-1024px nav overlap, without touching original theme CSS.",
            },
            {
                "layer": "cms-worker",
                "desc": "cms/src/index.js + seo-routes.js + post-shell.js — Cloudflare Worker. Routes: /api/login,/api/logout,/api/me,/api/users,/api/posts (CRUD),/api/upload & /media/* (R2-first + D1 fallback),/api/track & /api/stats,/api/leads,/bai-viet/:slug (shared Flatsome shell),/sitemap.xml & /robots.txt (dynamic), 301 WP redirects & 410 WP probes.",
            },
            {
                "layer": "d1-database",
                "desc": "D1 database mastercareforpet-cms: tables users (sha256 password hash, role admin/staff), posts, sessions, media, cta_clicks, leads.",
            },
        ],
        "guided_tour": [
            "1. cms/wrangler.toml — deploy target name MUST stay 'mastercareforpet-site' (existing worker bound to main.mastercareforpet.com custom domain). Deploy: cd cms && source ../.env.cf && npx wrangler deploy",
            "2. cms/src/index.js — all CMS logic: auth, posts CRUD, permission checks (admin can delete any post, staff only own).",
            "3. assets/css/header-fix.css — responsive header fixes, linked via <link id='header-fix-css'> right after flatsome-style-css in every html file.",
            "4. cms/patch_*.py — one-off migration scripts used to bulk-edit all html files (header fix injection, WooCommerce text removal, spam category removal). Re-run pattern: read targets via pathlib glob on root *.html + posts/*.html.",
            "5. .ai/sketches/*.html — Archify/brainstorm mockups and investigation reports (REA comparison, hack technical detail). Not served; reference only.",
        ],
        "codegraph_commands": [
            "codegraph callers <symbol>",
            "codegraph callees <symbol>",
            "codegraph impact <symbol>",
            "codegraph status .",
        ],
        "security_notes": [
            "mastercareforpet.com (original WordPress, NOT this repo) is actively compromised: spam SEO casino posts dated up to 2026-11-21, fake admin account 'administrator1' hidden via CSS 'tr#user-52{display:none!important}', hidden-link cloaking to celsius-casino.pro, rogue Google Ads tag AW-16763836858. User decided NOT to touch that WordPress install; this repo/Worker is fully independent (no DB link to WordPress).",
            ".env.cf holds real Cloudflare account id + API token — gitignored, never print/commit.",
        ],
        "do_not_read_bulk": [
            "posts/*.html (25 files, ~2000 lines each, inline CSS/JS from WP export)",
            "*.html at repo root (29 files, same reason)",
            ".env.cf",
        ],
    }

    out_dir = os.path.join(ROOT, ".ai", "checkpoints")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "PROJECT_STATE.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"[OK] Wrote {out_path}")
    print(f"     git_commit_short={commit_short} codegraph={cg}")


if __name__ == "__main__":
    main()
