"""Synchronize MasterCare For Pet catalog, detail pages, header menus, and search."""

from __future__ import annotations

import glob
import html
import json
import pathlib
import re
import unicodedata

from product_descriptions import render_product_description_html

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW_SOURCE = ROOT / ".ai" / "scratch" / "shopee-products.json"
CATALOG_JSON = ROOT / "cms" / "shopee-products.json"
PRODUCTS_IMG_DIR = ROOT / "assets" / "images" / "products"
PRODUCTS_HTML_DIR = ROOT / "san-pham"
SITE_CTA_JS = ROOT / "assets" / "js" / "site-cta.js"
PRODUCT_SLUGS_JS = ROOT / "cms" / "src" / "product-slugs.js"
CACHE_VERSION = "20261128f"

CATEGORIES = [
    ("sua-tam-nuoc-hoa", "🧴 Sữa tắm & Nước hoa", "Sữa tắm & Nước hoa", "SỮA TẮM & NƯỚC HOA"),
    ("ve-ran-tai-mat", "🛡️ Ve rận & Tai Mắt", "Ve rận & Tai Mắt", "VE RẬN, VỆ SINH TAI MẮT & KHỬ MÙI"),
    ("hat-dinh-duong", "🥣 Hạt & Dinh dưỡng", "Hạt & Dinh dưỡng", "HẠT & THỰC PHẨM DINH DƯỠNG"),
    ("banh-thuong-say-kho", "🥩 Bánh thưởng & Sấy khô", "Bánh thưởng & Sấy khô", "BÁNH THƯỞNG & THỊT SẤY KHÔ"),
    ("phu-kien", "🐾 Phụ kiện", "Phụ kiện", "PHỤ KIỆN & ĐỒ DÙNG CHĂM SÓC"),
]
CAT_META = {slug: (tab_label, short_label, sec_heading) for slug, tab_label, short_label, sec_heading in CATEGORIES}

PHU_KIEN_KW = (
    "cần câu",
    "khăn tắm",
    "lược",
    "găng tay",
    "bàn chải",
    "kềm cắt móng",
    "túi hốt phân",
)
BANH_THUONG_KW = (
    "sấy khô",
    "snack",
    "xương gặm",
    "bánh thưởng",
)
HAT_DINH_DUONG_KW = (
    "hạt ",
    "dầu cá",
    "canxi",
)
SUA_TAM_KW = (
    "sữa tắm",
    "nước hoa",
    "serum",
    "tinh dầu",
)


def classify_product(title: str) -> str:
    """Classify a product into one of the 5 approved website groups."""
    low = title.lower()
    if any(k in low for k in PHU_KIEN_KW):
        return "phu-kien"
    if any(k in low for k in BANH_THUONG_KW):
        return "banh-thuong-say-kho"
    if any(k in low for k in HAT_DINH_DUONG_KW):
        return "hat-dinh-duong"
    if any(k in low for k in SUA_TAM_KW):
        return "sua-tam-nuoc-hoa"
    return "ve-ran-tai-mat"


def slugify(text: str, max_len: int = 68) -> str:
    """Create a clean URL-safe ASCII slug from Vietnamese text."""
    text = text.replace("đ", "d").replace("Đ", "D")
    norm = unicodedata.normalize("NFKD", text)
    ascii_str = "".join(c for c in norm if not unicodedata.combining(c))
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_str.lower()).strip("-")
    if len(slug) > max_len:
        cut = slug[:max_len]
        if "-" in cut:
            cut = cut.rsplit("-", 1)[0]
        slug = cut.strip("-")
    return slug or "san-pham"


def resolve_local_image(img_url: str) -> str:
    fid = re.sub(r"[^a-zA-Z0-9._-]", "_", img_url.rstrip("/").split("/")[-1].split("?")[0])
    for ext in (".jpg", ".webp", ".png"):
        cand = PRODUCTS_IMG_DIR / f"{fid}{ext}"
        if cand.exists() and cand.stat().st_size > 0:
            return f"assets/images/products/{fid}{ext}"
    raise FileNotFoundError(f"Missing local product image for {img_url}")


def format_vnd(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + "₫"


def parse_shopee_items(raw_items: list[dict]) -> list[dict]:
    """Build normalized catalog list with unique slugs, original list price, and 5-group categories."""
    parsed: list[dict] = []
    used_slugs: set[str] = set()

    for entry in raw_items:
        lines = [ln.strip() for ln in entry.get("lines", []) if ln.strip()]
        if "Thư Cảm Ơn" in " ".join(lines):
            continue

        title = next(
            (ln for ln in lines if not re.fullmatch(r"\d+(?:\.\d+)?", ln)),
            lines[0],
        )
        sale_str = ""
        pct = 0
        sold_text = ""
        for ln in lines:
            if re.fullmatch(r"\d{1,3}(?:\.\d{3})+|\d{4,}", ln) and not sale_str:
                sale_str = ln
            elif re.fullmatch(r"-\d+%", ln):
                pct = int(ln[1:-1])
            elif "đã bán" in ln.lower():
                sold_text = ln

        sale_int = int(sale_str.replace(".", "")) if sale_str else 0
        if 0 < pct < 100 and sale_int > 0:
            orig_int = int(round((sale_int / (1.0 - pct / 100.0)) / 1000.0) * 1000)
        else:
            orig_int = int(round(sale_int / 1000.0) * 1000)

        sold_num = 0
        m_sold = re.search(r"([\d.,]+)\s*(k)?", sold_text.lower())
        if m_sold:
            val = float(m_sold.group(1).replace(",", "."))
            if m_sold.group(2) == "k":
                val *= 1000
            sold_num = int(val)

        base_slug = slugify(title)
        slug = base_slug
        n = 2
        while slug in used_slugs:
            slug = f"{base_slug}-{n}"
            n += 1
        used_slugs.add(slug)

        local_img = resolve_local_image(entry["img"])
        parsed.append(
            {
                "index": len(parsed),
                "slug": slug,
                "page_url": f"san-pham/{slug}.html",
                "title": title,
                "category": classify_product(title),
                "price_int": orig_int,
                "price": format_vnd(orig_int),
                "sale_int": sale_int,
                "discount_pct": pct,
                "sold_text": sold_text,
                "sold_num": sold_num,
                "img": local_img,
            }
        )
    return parsed


def render_card(item: dict, path_prefix: str = "") -> str:
    """Render one product card whose image, title, and Chi tiết button open its local detail page."""
    t_esc = html.escape(item["title"], quote=True)
    href_esc = html.escape(f"{path_prefix}{item['page_url']}", quote=True)
    p_esc = html.escape(item["price"], quote=True)
    img_attr = html.escape(item["img"], quote=True)
    img_src = html.escape(f"{path_prefix}{item['img']}", quote=True)
    return f"""        <div class="col large-3 medium-6 small-6 col-product" style="padding: 10px;">
            <div class="col-inner">
                <div class="product-small box has-hover box-normal box-text-bottom" style="background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 3px 12px rgba(0,0,0,0.08); transition:transform 0.3s ease, box-shadow 0.3s ease;">
                    <div class="box-image" style="position:relative; overflow:hidden;">
                        <a href="{href_esc}" title="{t_esc}" style="display:block;">
                            <img src="{img_src}" alt="{t_esc}" loading="lazy" decoding="async" style="width:100%; aspect-ratio:1/1; object-fit:cover; display:block; transition:transform 0.4s ease;" class="product-card-img" />
                        </a>
                    </div>
                    <div class="box-text text-center" style="padding:15px 12px;">
                        <div class="title-wrapper" style="min-height:44px; margin-bottom:8px;">
                            <a href="{href_esc}" style="color:#222; font-weight:600; font-size:14px; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; text-decoration:none;">
                                {t_esc}
                            </a>
                        </div>
                        <div class="price-wrapper" style="margin-bottom:12px;">
                            <span class="price" style="color:#d32f2f; font-weight:700; font-size:16px;">{p_esc}</span>
                        </div>
                        <div class="product-buttons" style="display:flex; gap:6px; justify-content:center;">
                            <a href="{href_esc}" class="button primary is-small" style="background:#1c3d5a; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; text-decoration:none; display:inline-block;">Chi tiết</a>
                            <button type="button" class="button secondary is-small btn-quick-order" data-name="{t_esc}" data-price="{p_esc}" data-img="{img_attr}" style="background:#0068ff; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; border:none; cursor:pointer;" title="Đặt mua nhanh qua Zalo 0776552555">Mua qua Zalo</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>"""


def render_catalog_inner(items: list[dict], total_all: int, is_home: bool) -> str:
    """Render 5-group filter tabs and sectioned product grids."""
    by_cat = {slug: [it for it in items if it["category"] == slug] for slug, _, _, _ in CATEGORIES}
    all_label = f"⭐ Sản phẩm nổi bật ({len(items)})" if is_home else f"⭐ Tất cả sản phẩm ({len(items)})"
    heading = "SẢN PHẨM NỔI BẬT" if is_home else f"DANH MỤC SẢN PHẨM ({len(items)})"
    sub = (
        f"Top {len(items)} sản phẩm bán chạy nhất theo 5 nhóm chăm sóc thú cưng"
        if is_home
        else "Chọn nhóm sản phẩm bên dưới để lọc nhanh theo nhu cầu của bé"
    )

    tab_btns = [
        f'<button type="button" class="home-tab-btn active" data-target="all" style="background:#1c3d5a; color:#fff; border:none; padding:10px 22px; border-radius:30px; font-weight:700; font-size:14px; cursor:pointer; box-shadow:0 3px 10px rgba(0,0,0,0.15); transition:all 0.3s;">{all_label}</button>'
    ]
    for slug, tab_label, _, _ in CATEGORIES:
        cnt = len(by_cat[slug])
        tab_btns.append(
            f'<button type="button" class="home-tab-btn" data-target="{slug}" style="background:#fff; color:#444; border:1px solid #ddd; padding:10px 22px; border-radius:30px; font-weight:600; font-size:14px; cursor:pointer; transition:all 0.3s;">{tab_label} ({cnt})</button>'
        )

    sections_html = []
    for slug, _, _, sec_heading in CATEGORIES:
        cards = "\n".join(render_card(it) for it in by_cat[slug])
        sections_html.append(
            f"""<div id="section-{slug}" style="margin-top:28px; margin-bottom:12px;"><h2 style="font-size:20px; font-weight:800; color:#1c3d5a; text-transform:uppercase; text-align:center;">{sec_heading}</h2></div>
<div id="grid-{slug}" class="row row-small align-equal" style="margin:0 -10px;">
{cards}
</div>"""
        )

    cta_html = ""
    if is_home:
        cta_html = f"""
<div class="row row-collapse row_xemthem" id="row-1197313217" style="margin-top:24px;">
    <div id="col-580862419" class="col small-12 large-12">
        <div class="col-inner text-center">
            <a href="shop.html" class="button primary is-link lowercase btn_xemthem" style="font-weight:600;"><span>Xem tất cả {total_all} sản phẩm →</span></a>
        </div>
    </div>
</div>"""

    tabs_joined = "\n                ".join(tab_btns)
    grids_joined = "\n".join(sections_html)
    return f"""<div id="san-pham"></div>
<div class="row row-collapse" style="margin-top: 30px; margin-bottom: 25px;">
    <div class="col small-12 large-12">
        <div class="col-inner text-center">
            <h2 style="font-size: 28px; font-weight: 800; color: #1c3d5a; margin-bottom: 10px; text-transform: uppercase;">{heading}</h2>
            <p style="color: #666; font-size: 15px; margin-bottom: 20px;">{sub}</p>
            <div class="home-cat-tabs" style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                {tabs_joined}
            </div>
        </div>
    </div>
</div>
<style>
#text-2798689330 {{
  text-align: center;
  color: rgb(0,0,0);
}}
#text-2798689330 > * {{
  color: rgb(0,0,0);
}}
</style>
{grids_joined}{cta_html}"""


def pick_home_featured(all_items: list[dict], per_group: int = 4) -> list[dict]:
    """Select top 4 bestsellers per category (4 x 5 = 20 balanced desktop/mobile cards)."""
    selected: list[dict] = []
    for slug, _, _, _ in CATEGORIES:
        cat_items = [it for it in all_items if it["category"] == slug]
        top_n = sorted(cat_items, key=lambda x: (-x["sold_num"], x["index"]))[:per_group]
        selected.extend(top_n)
    return selected


def build_product_submenu_items(prefix: str, is_mobile: bool, total_count: int) -> str:
    """Build grouped sub-menu <li> list under Sản phẩm for desktop dropdown and mobile drawer."""
    li_items = [
        ("shop.html", f"Tất cả sản phẩm ({total_count})", "menu-item-all-products"),
        ("shop.html?cat=sua-tam-nuoc-hoa", "Sữa tắm &amp; Nước hoa", "menu-item-cat-1"),
        ("shop.html?cat=ve-ran-tai-mat", "Ve rận &amp; Tai Mắt", "menu-item-cat-2"),
        ("shop.html?cat=hat-dinh-duong", "Hạt &amp; Dinh dưỡng", "menu-item-cat-3"),
        ("shop.html?cat=banh-thuong-say-kho", "Bánh thưởng &amp; Sấy khô", "menu-item-cat-4"),
        ("shop.html?cat=phu-kien", "Phụ kiện", "menu-item-cat-5"),
        ("khuyen-mai.html", "Khuyến mãi", "menu-item-2026"),
    ]
    out = []
    for href, label, cid in li_items:
        id_attr = f' id="{cid}"' if not is_mobile and cid == "menu-item-2026" else ""
        out.append(
            f'\t<li{id_attr} class="menu-item menu-item-type-post_type menu-item-object-page {cid}"><a href="{prefix}{href}">{label}</a></li>'
        )
    return "\n".join(out)


def update_menus_and_cache_all_43(total_count: int) -> int:
    """Update Sản phẩm dropdown (desktop & mobile) and bump CSS/JS cache busters across all 43 HTML files."""
    desktop_re = re.compile(
        r'(<li id="menu-item-2030"[^>]*><a href="[^"]*" class="nav-top-link">Sản phẩm<i class="icon-angle-down"[^>]*></i></a>\s*<ul class="sub-menu nav-dropdown nav-dropdown-simple">)(.*?)(</ul>\s*</li>)',
        re.S,
    )
    mobile_re = re.compile(
        r'(<li class="menu-item[^"]*menu-item-2030"><a href="[^"]*">Sản phẩm</a>\s*<ul class="sub-menu nav-sidebar-ul children">)(.*?)(</ul>\s*</li>)',
        re.S,
    )

    updated = 0
    for fstr in sorted(glob.glob(str(ROOT / "*.html")) + glob.glob(str(ROOT / "posts" / "*.html"))):
        p = pathlib.Path(fstr)
        prefix = "../" if p.parent.name == "posts" else ""
        txt = p.read_text(encoding="utf-8")

        txt, nd = desktop_re.subn(
            rf"\1\n{build_product_submenu_items(prefix, is_mobile=False, total_count=total_count)}\n\3", txt, count=1
        )
        txt, nm = mobile_re.subn(
            rf"\1\n{build_product_submenu_items(prefix, is_mobile=True, total_count=total_count)}\n\3", txt, count=1
        )
        assert nd == 1 and nm == 1, f"Menu pattern mismatch in {p} (desktop={nd}, mobile={nm})"

        txt = re.sub(r"site-cta\.js(?:\?v=[^\"'\s>]+)?", f"site-cta.js?v={CACHE_VERSION}", txt)
        txt = re.sub(r"header-fix\.css(?:\?v=[^\"'\s>]+)?", f"header-fix.css?v={CACHE_VERSION}", txt)
        p.write_text(txt, encoding="utf-8")
        updated += 1
    return updated


def patch_index_html(all_items: list[dict]) -> None:
    path = ROOT / "index.html"
    txt = path.read_text(encoding="utf-8")
    start_marker = '<section class="section sec_sp" id="section_1877735943">'
    end_marker = '<section class="section" id="section_540983006">'
    i_start = txt.find(start_marker)
    i_end = txt.find(end_marker)
    assert i_start != -1 and i_end != -1 and i_start < i_end, "index.html markers missing"

    inner = render_catalog_inner(all_items, total_all=len(all_items), is_home=False)
    replacement = f"""<section class="section sec_sp" id="section_1877735943">
\t<div class="bg section-bg fill bg-fill bg-loaded"></div>
\t<div class="section-content relative">
\t\t<div class="row row-collapse row_sp1" id="row-1656253929">
\t\t\t<div id="col-22648653" class="col small-12 large-12">
\t\t\t\t<div class="col-inner">
\t\t\t\t\t<div id="text-2798689330" class="text">
{inner}
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>
\t</div>
\t<style>
\t#section_1877735943 {{
\t  padding-top: 30px;
\t  padding-bottom: 30px;
\t}}
\t</style>
</section>

"""
    path.write_text(txt[:i_start] + replacement + txt[i_end:], encoding="utf-8")


def patch_shop_html(all_items: list[dict]) -> None:
    path = ROOT / "shop.html"
    txt = path.read_text(encoding="utf-8")
    start_marker = '<div id="text-2798689330" class="text">'
    end_marker = '<div id="comments" class="comments-area">'
    i_start = txt.find(start_marker)
    i_end = txt.find(end_marker)
    assert i_start != -1 and i_end != -1 and i_start < i_end, "shop.html markers missing"

    inner = render_catalog_inner(all_items, total_all=len(all_items), is_home=False)
    replacement = f'<div id="text-2798689330" class="text">\n{inner}\n</div>\n'
    path.write_text(txt[:i_start] + replacement + txt[i_end:], encoding="utf-8")


def _relativize_for_subdir(fragment: str) -> str:
    """Rewrite root-relative paths in header/footer shell so they resolve from /san-pham/."""
    fragment = re.sub(r'(src|href)=(["\'])(?:\./)?assets/', r'\1=\2../assets/', fragment)
    fragment = re.sub(r'(?<![a-zA-Z0-9_/:.-])(?:\./)?assets/', '../assets/', fragment)
    fragment = re.sub(
        r'href="((?:\./)?(?:[a-z0-9-]+\.html|posts/[a-z0-9-]+\.html)(?:[?#][^"]*)?)"',
        lambda m: f'href="../{m.group(1).lstrip("./")}"',
        fragment,
    )
    fragment = re.sub(
        r"href='((?:\./)?(?:[a-z0-9-]+\.html|posts/[a-z0-9-]+\.html)(?:[?#][^']*)?)'",
        lambda m: f"href='../{m.group(1).lstrip('./')}'",
        fragment,
    )
    return fragment


def generate_product_pages(all_items: list[dict]) -> int:
    """Generate SEO product pages in san-pham/<slug>.html from updated tin-tuc.html shell."""
    PRODUCTS_HTML_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any stale files if slugs changed
    expected_names = {f"{it['slug']}.html" for it in all_items}
    for old in PRODUCTS_HTML_DIR.glob("*.html"):
        if old.name not in expected_names:
            old.unlink()

    shell = (ROOT / "tin-tuc.html").read_text(encoding="utf-8")
    main_start = shell.find('<main id="main"')
    footer_start = shell.find('<footer id="footer"')
    assert main_start != -1 and footer_start != -1, "Missing main/footer markers in tin-tuc.html"

    head_shell = _relativize_for_subdir(shell[:main_start])
    footer_shell = _relativize_for_subdir(shell[footer_start:])
    head_shell = re.sub(r'<link[^>]*rel=["\']canonical["\'][^>]*>', "", head_shell, flags=re.I)

    by_cat = {slug: [it for it in all_items if it["category"] == slug] for slug, _, _, _ in CATEGORIES}

    for it in all_items:
        slug = it["slug"]
        title_esc = html.escape(it["title"], quote=True)
        price_esc = html.escape(it["price"], quote=True)
        cat_slug = it["category"]
        _, cat_short, _ = CAT_META[cat_slug]
        cat_esc = html.escape(cat_short, quote=True)
        img_attr = html.escape(it["img"], quote=True)
        img_src = html.escape(f"../{it['img']}", quote=True)

        desc_html, specs = render_product_description_html(it["title"], cat_slug, cat_short)
        meta_desc = html.escape(
            f"{it['title']} - Giá niêm yết {it['price']}. Hàng chính hãng MasterCare For Pet, đặt mua nhanh qua Zalo 0776552555.",
            quote=True,
        )

        # Pick 4 related items in same category
        same_cat = [x for x in by_cat[cat_slug] if x["slug"] != slug]
        related = same_cat[:4]
        related_cards = "\n".join(render_card(r, path_prefix="../") for r in related)

        head_custom = re.sub(
            r"<title>.*?</title>",
            f"<title>{title_esc} - MasterCare For Pet</title>",
            head_shell,
            count=1,
            flags=re.S,
        )
        head_custom = re.sub(r'<meta\s+name="description"[^>]*>', "", head_custom, flags=re.I)
        head_custom = head_custom.replace(
            "</head>",
            f'<meta name="description" content="{meta_desc}" />\n'
            f'<link rel="canonical" href="/san-pham/{slug}.html" />\n</head>',
            1,
        )

        main_html = f"""<main id="main" class="">
<div class="mc-pd-wrap">
    <nav class="mc-pd-breadcrumb" aria-label="Breadcrumb">
        <a href="../index.html">Trang chủ</a>
        <span>/</span>
        <a href="../shop.html">Sản phẩm</a>
        <span>/</span>
        <a href="../shop.html?cat={cat_slug}">{cat_esc}</a>
        <span>/</span>
        <span>{title_esc}</span>
    </nav>

    <div class="mc-pd-hero">
        <div class="mc-pd-imgbox">
            <img src="{img_src}" alt="{title_esc}" />
        </div>
        <div>
            <a class="mc-pd-cat-pill" href="../shop.html?cat={cat_slug}">{cat_esc}</a>
            <h1 class="mc-pd-title">{title_esc}</h1>
            <div class="mc-pd-price">{price_esc}</div>

            <table class="mc-pd-specs">
                <tbody>
                    <tr><th>Thương hiệu</th><td>{html.escape(specs['brand'])}</td></tr>
                    <tr><th>Nhóm sản phẩm</th><td>{cat_esc}</td></tr>
                    <tr><th>Quy cách</th><td>{html.escape(specs['pack'])}</td></tr>
                    <tr><th>Đối tượng</th><td>{html.escape(specs['pet'])}</td></tr>
                    <tr><th>Tình trạng</th><td>{html.escape(specs['origin'])}</td></tr>
                </tbody>
            </table>

            <div class="mc-pd-actions">
                <button type="button" class="button secondary btn-quick-order" data-name="{title_esc}" data-price="{price_esc}" data-img="{img_attr}">Đặt mua qua Zalo (0776552555)</button>
                <a href="tel:0776552555" class="mc-pd-call-btn">Gọi tư vấn: 0776552555</a>
            </div>

            <div class="mc-pd-trust">
                ✓ Cam kết sản phẩm chính hãng MasterCare For Pet.<br />
                ✓ Tư vấn chọn đúng sản phẩm phù hợp thể trạng thú cưng qua Zalo <strong>0776552555</strong>.
            </div>
        </div>
    </div>

    {desc_html}

    <div style="margin-top:36px;">
        <h2 style="font-size:20px; font-weight:800; color:#1c3d5a; text-transform:uppercase; margin-bottom:14px;">SẢN PHẨM CÙNG NHÓM {cat_esc.upper()}</h2>
        <div class="row row-small align-equal" style="margin:0 -10px;">
{related_cards}
        </div>
    </div>
</div>
</main>
"""
        out_path = PRODUCTS_HTML_DIR / f"{slug}.html"
        out_path.write_text(head_custom + main_html + footer_shell, encoding="utf-8")

    return len(all_items)


def update_site_cta_search(all_items: list[dict]) -> None:
    js = SITE_CTA_JS.read_text(encoding="utf-8")
    start_m = "// BEGIN_SHOPEE_SEARCH_ITEMS"
    end_m = "// END_SHOPEE_SEARCH_ITEMS"
    i_start = js.find(start_m)
    i_end = js.find(end_m)
    assert i_start != -1 and i_end != -1 and i_start < i_end, "Missing search markers in site-cta.js"

    entries = []
    for it in all_items:
        entries.append(
            "    "
            + json.dumps(
                {
                    "title": it["title"],
                    "url": it["page_url"],
                    "type": CAT_META[it["category"]][1],
                    "price": it["price"],
                },
                ensure_ascii=False,
            )
            + ","
        )
    block = f"{start_m}\n" + "\n".join(entries) + f"\n    {end_m}"
    SITE_CTA_JS.write_text(js[:i_start] + block + js[i_end + len(end_m) :], encoding="utf-8")


def write_product_slugs_js(all_items: list[dict]) -> None:
    slugs = [it["slug"] for it in all_items]
    PRODUCT_SLUGS_JS.write_text(
        "// Auto-generated by cms/sync_shopee_products.py\n"
        f"export const PRODUCT_SLUGS = {json.dumps(slugs, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )


def main() -> None:
    if RAW_SOURCE.exists():
        raw_items = json.loads(RAW_SOURCE.read_text(encoding="utf-8"))
        items = parse_shopee_items(raw_items)
        CATALOG_JSON.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    else:
        items = json.loads(CATALOG_JSON.read_text(encoding="utf-8"))

    # 1. Update menus & cache busters on all 43 files first (including tin-tuc.html)
    bumped = update_menus_and_cache_all_43(len(items))
    # 2. Patch shop.html and index.html with all products across 5 groups
    patch_shop_html(items)
    patch_index_html(items)
    # 3. Generate standalone product pages from updated tin-tuc.html shell
    n_pages = generate_product_pages(items)
    # 4. Update site search items + SEO sitemap slugs
    update_site_cta_search(items)
    write_product_slugs_js(items)

    counts = {s: sum(1 for x in items if x["category"] == s) for s, _, _, _ in CATEGORIES}
    print(f"Synced {len(items)} products ({counts}) identically on index.html & shop.html; built {n_pages} san-pham/*.html; updated {bumped} existing HTML menus.")


if __name__ == "__main__":
    main()
