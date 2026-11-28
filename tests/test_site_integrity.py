import os
import pathlib
import re

ROOT = pathlib.Path(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ROOT_HTMLS = sorted(ROOT.glob("*.html"))
POST_HTMLS = sorted((ROOT / "posts").glob("*.html"))
PRODUCT_HTMLS = sorted((ROOT / "san-pham").glob("*.html"))
ALL_HTMLS = ROOT_HTMLS + POST_HTMLS + PRODUCT_HTMLS


def test_html_counts_and_shared_scripts():
    assert len(ROOT_HTMLS) == 18, f"Expected 18 root html files, got {len(ROOT_HTMLS)}"
    assert len(POST_HTMLS) == 25, f"Expected 25 posts/*.html files, got {len(POST_HTMLS)}"
    assert len(PRODUCT_HTMLS) == 53, f"Expected 53 san-pham/*.html files, got {len(PRODUCT_HTMLS)}"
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
        is_subdir = f.parent.name in ("posts", "san-pham")
        for val in re.findall(r'(?:href|src)=["\']([^"\'#?]+)(?:[#?][^"\']*)?["\']', txt, re.I):
            val = val.strip()
            if not val or val.startswith(("http://", "https://", "mailto:", "tel:", "data:", "javascript:", "//", "{", "$", "/quan-tri", "/bai-viet/", "/media/", "/api/")):
                continue
            target = (ROOT / val.lstrip("/")).resolve() if val.startswith("/") else ((f.parent / val).resolve() if is_subdir else (ROOT / val).resolve())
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


def test_no_shopee_links_in_product_cards_or_pages():
    for fn in ("index.html", "shop.html"):
        txt = (ROOT / fn).read_text(encoding="utf-8", errors="ignore")
        for block in re.findall(r'<div class="product-small[\s\S]*?<div class="product-buttons"[\s\S]*?</div>', txt):
            assert "shopee.vn" not in block, f"Unexpected shopee.vn link inside product card in {fn}"
        for slug in ("sua-tam-nuoc-hoa", "ve-ran-tai-mat", "hat-dinh-duong", "banh-thuong-say-kho", "phu-kien"):
            assert f'data-target="{slug}"' in txt, f"Missing 5-group tab {slug} in {fn}"
    for p in PRODUCT_HTMLS:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        main_m = re.search(r'<main id="main"[\s\S]*?</main>', txt)
        assert main_m, f"Missing <main> in {p.name}"
        assert "shopee.vn" not in main_m.group(0), f"Unexpected shopee.vn link inside {p.name}"
        assert "btn-quick-order" in main_m.group(0), f"Missing Zalo order button in {p.name}"


def test_25_static_posts_have_unique_content():
    titles = set()
    for p in POST_HTMLS:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        assert 'id="post-3521"' not in txt, f"Legacy cloned post-3521 stub found in {p.name}"
        assert "mc-article-card" in txt, f"Missing mc-article-card layout in {p.name}"
        m_h1 = re.search(r'<h1 class="mc-article-title">(.*?)</h1>', txt, re.S)
        assert m_h1, f"Missing mc-article-title in {p.name}"
        h1_text = m_h1.group(1).strip()
        assert "Thương Hiệu Chăm Sóc Thú Cưng" not in h1_text, f"Cloned H1 in {p.name}"
        titles.add(h1_text)
    assert len(titles) == 25, f"Expected 25 unique post H1s, got {len(titles)}"
    for hub in ("tin-tuc.html", "kien-thuc-ve-thu-cung.html", "bi-quyet-cham-soc.html"):
        htxt = (ROOT / hub).read_text(encoding="utf-8", errors="ignore")
        assert 'id="post-3521"' not in htxt, f"Stale article post-3521 still stuck in {hub}"
        assert "mc-hcard" in htxt and "mc-sb-card" in htxt, f"Missing Option B layout in {hub}"
