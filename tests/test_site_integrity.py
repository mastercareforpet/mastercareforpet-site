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
    assert len(PRODUCT_HTMLS) == 117, f"Expected 117 san-pham/*.html files, got {len(PRODUCT_HTMLS)}"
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


def test_shopee_product_rating_is_not_parsed_as_title_or_price():
    import sys

    sys.path.insert(0, str(ROOT / "cms"))
    import sync_shopee_products

    sync_shopee_products.resolve_local_image = lambda _url: "assets/images/products/test.jpg"

    product = sync_shopee_products.parse_shopee_items(
        [
            {
                "img": "https://example.invalid/product.jpg",
                "lines": ["4", "Lược Chải Ve rận cho Chó Mèo", "9.000", "₫"],
            }
        ]
    )[0]
    assert product["title"] == "Lược Chải Ve rận cho Chó Mèo"
    assert product["price_int"] == 9000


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


def test_25_static_posts_wordpress_seo_compliance():
    import json
    import sys

    sys.path.insert(0, str(ROOT / "cms"))
    from blog_articles_data import BLOG_ARTICLES

    assert len(BLOG_ARTICLES) == 25
    by_slug = {a["slug"]: a for a in BLOG_ARTICLES}
    for p in POST_HTMLS:
        slug = p.stem
        art = by_slug[slug]
        kw = art["focus_keyword"].lower()
        txt = p.read_text(encoding="utf-8", errors="ignore")

        m_desc = re.search(r'<meta\s+name="description"\s+content="([^"]*)"', txt, re.I)
        assert m_desc, f"{p.name} missing meta description"
        desc = m_desc.group(1)
        assert 120 <= len(desc) <= 160, f"{p.name} meta description length {len(desc)} not in 120..160"
        assert kw in desc.lower(), f"{p.name} meta description missing focus_keyword {kw!r}"

        assert 'property="og:type" content="article"' in txt, f"{p.name} missing og:type=article"
        assert 'property="og:title"' in txt, f"{p.name} missing og:title"
        assert 'property="og:description"' in txt, f"{p.name} missing og:description"
        assert 'property="og:image"' in txt, f"{p.name} missing og:image"
        assert 'name="twitter:card"' in txt, f"{p.name} missing twitter:card"

        ld_blocks = re.findall(r'<script\s+type="application/ld\+json"\s+data-mc-seo="1">(.*?)</script>', txt, re.S)
        assert len(ld_blocks) == 2, f"{p.name} expected 2 JSON-LD blocks, got {len(ld_blocks)}"
        types = {json.loads(b)["@type"] for b in ld_blocks}
        assert types == {"Article", "BreadcrumbList"}, f"{p.name} JSON-LD types {types}"

        m_body = re.search(r'<div class="mc-article-content">([\s\S]*?)</div>\s*<div class="mc-article-rec">', txt)
        assert m_body, f"{p.name} missing mc-article-content"
        body_html = m_body.group(1)
        assert "<h2>" in body_html, f"{p.name} missing H2 subheadings"
        plain = re.sub(r"<[^>]+>", " ", body_html)
        words = len(plain.split())
        assert words >= 300, f"{p.name} body words={words} < 300 (Yoast minimum)"
        assert kw in plain.lower(), f"{p.name} body missing focus_keyword {kw!r}"


def test_cms_worker_has_wordpress_seo_tools():
    idx = (ROOT / "cms" / "src" / "index.js").read_text(encoding="utf-8")
    analyzer = (ROOT / "cms" / "src" / "seo-analyzer.js").read_text(encoding="utf-8")
    schema = (ROOT / "cms" / "schema.sql").read_text(encoding="utf-8")
    for token in ("analyzePostSeo", "focusKeyword", "serpPreview", "metaDesc", "seoScoreBadge", "readChecksBox"):
        assert token in idx, f"cms/src/index.js missing SEO editor token {token}"
    for col in ("focus_keyword", "seo_title", "meta_description", "cover_image_alt", "seo_score", "readability_status"):
        assert col in schema, f"cms/schema.sql missing column {col}"
        assert col in idx, f"cms/src/index.js missing SQL column {col}"
    assert "export function analyzePostSeo" in analyzer


def test_cms_worker_has_products_crud_and_ssr():
    idx = (ROOT / "cms" / "src" / "index.js").read_text(encoding="utf-8")
    pp = (ROOT / "cms" / "src" / "product-page.js").read_text(encoding="utf-8")
    wr = (ROOT / "cms" / "wrangler.toml").read_text(encoding="utf-8")
    schema = (ROOT / "cms" / "schema.sql").read_text(encoding="utf-8")
    seed_sql = (ROOT / "cms" / "migrations" / "20261214_sync_117_products.sql").read_text(encoding="utf-8")
    assert '"/san-pham/*"' in wr, "wrangler.toml missing /san-pham/* in run_worker_first"
    assert "CREATE TABLE IF NOT EXISTS products" in schema
    assert seed_sql.count("INSERT INTO products") == 117
    for token in ("/api/products", "productPage(", "productsTable", "saveProduct", "toggleProductStatus"):
        assert token in idx, f"cms/src/index.js missing products token {token}"
    assert "export function productPage" in pp


def test_cms_worker_posts_d1_ssr_and_client_seo_shim():
    idx = (ROOT / "cms" / "src" / "index.js").read_text(encoding="utf-8")
    analyzer = (ROOT / "cms" / "src" / "seo-analyzer.js").read_text(encoding="utf-8")
    wr = (ROOT / "cms" / "wrangler.toml").read_text(encoding="utf-8")
    seed_sql = (ROOT / "cms" / "migrations" / "20261202_seed_25_posts.sql").read_text(encoding="utf-8")
    assert '"/posts/*"' in wr, "wrangler.toml missing /posts/* in run_worker_first"
    assert seed_sql.count("INSERT OR IGNORE INTO posts") == 25
    assert "function __name(fn){return fn;}" in analyzer, "getClientSeoScript must shim esbuild __name helper"
    assert "legacyPostMatch" in idx and "postSearchInput" in idx


def test_sidebar_news_counts_are_dynamic():
    idx = (ROOT / "cms" / "src" / "index.js").read_text(encoding="utf-8")
    cta = (ROOT / "assets" / "js" / "site-cta.js").read_text(encoding="utf-8")
    assert 'path === "/api/posts/counts"' in idx, "cms/src/index.js missing /api/posts/counts endpoint"
    assert "syncSidebarCounts" in cta and '"/api/posts/counts"' in cta, "site-cta.js missing dynamic sidebar count sync"
