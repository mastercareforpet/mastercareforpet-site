import os
import pathlib
import re

ROOT = pathlib.Path(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ROOT_HTMLS = sorted(ROOT.glob("*.html"))
POST_HTMLS = sorted((ROOT / "posts").glob("*.html"))
ALL_HTMLS = ROOT_HTMLS + POST_HTMLS


def test_html_counts_and_shared_scripts():
    assert len(ROOT_HTMLS) == 18, f"Expected 18 root html files, got {len(ROOT_HTMLS)}"
    assert len(POST_HTMLS) == 25, f"Expected 25 posts/*.html files, got {len(POST_HTMLS)}"
    for f in ALL_HTMLS:
        txt = f.read_text(encoding="utf-8", errors="ignore")
        assert "site-cta.js" in txt, f"{f.name} missing site-cta.js"
        assert "header-fix.css" in txt, f"{f.name} missing header-fix.css"
        assert "/quan-tri" in txt, f"{f.name} missing /quan-tri login link"
        assert txt.count("site-cta.js") == 1, f"{f.name} has duplicate site-cta.js"


def test_no_hacker_or_broken_modal_remnants():
    forbidden = (
        "AW-16763836858",
        "user-52",
        "user_52",
        "quick-order-modal",
        "handleQuickOrder",
        "admin-ajax.php",
        "zalo.me/https://",
        "WooCommerce not Found",
        "WooCommerce needed",
        "flatsome-googlefonts-css",
        "TNT ROYAL",
        "flatsome_recent_posts",
        "Supply Chain",
        "0783889888",
    )
    for f in ALL_HTMLS:
        txt = f.read_text(encoding="utf-8", errors="ignore")
        for kw in forbidden:
            assert kw not in txt, f"Forbidden token {kw!r} found in {f}"


def test_no_missing_local_assets_or_links():
    missing = []
    for f in ALL_HTMLS:
        txt = f.read_text(encoding="utf-8", errors="ignore")
        is_post = f.parent.name == "posts"
        for val in re.findall(r'(?:href|src)=["\']([^"\'#?]+)(?:[#?][^"\']*)?["\']', txt, re.I):
            val = val.strip()
            if not val or val.startswith(("http://", "https://", "mailto:", "tel:", "data:", "javascript:", "//", "{", "$", "/quan-tri", "/bai-viet/", "/media/", "/api/")):
                continue
            target = (ROOT / val.lstrip("/")).resolve() if val.startswith("/") else ((f.parent / val).resolve() if is_post else (ROOT / val).resolve())
            try:
                rel = target.relative_to(ROOT.resolve())
            except Exception:
                continue
            if str(rel) in (".", "") or val in ("./", "../", "/"):
                continue
            if not target.exists():
                missing.append((f.name, val))
    assert not missing, f"Missing local assets/links: {missing[:10]}"


def test_no_orphan_static_posts():
    hub_text = "\n".join(
        (ROOT / name).read_text(encoding="utf-8", errors="ignore")
        for name in ("tin-tuc.html", "kien-thuc-ve-thu-cung.html", "bi-quyet-cham-soc.html")
    )
    for p in POST_HTMLS:
        assert f"posts/{p.name}" in hub_text, f"Orphan static post not linked in any hub: {p.name}"


def test_canonicals_unique_and_valid():
    for f in ALL_HTMLS:
        txt = f.read_text(encoding="utf-8", errors="ignore")
        cans = re.findall(r'<link[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']+)["\']', txt, re.I)
        assert len(cans) == 1, f"{f.name} expected 1 canonical, got {cans}"
        rel = f.relative_to(ROOT).as_posix()
        expected = "/" if rel == "index.html" else f"/{rel}"
        assert cans[0] == expected, f"{f.name} canonical {cans[0]!r} != {expected!r}"
