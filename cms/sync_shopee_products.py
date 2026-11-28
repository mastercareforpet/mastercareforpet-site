"""Synchronize MasterCare For Pet Shopee Mall products into static site HTML and search index."""

from __future__ import annotations

import glob
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW_SOURCE = ROOT / ".ai" / "scratch" / "shopee-products.json"
CATALOG_JSON = ROOT / "cms" / "shopee-products.json"
PRODUCTS_IMG_DIR = ROOT / "assets" / "images" / "products"
SITE_CTA_JS = ROOT / "assets" / "js" / "site-cta.js"
CACHE_VERSION = "20261128d"

CATEGORIES = [
    ("cham-soc", "🧴 Chăm sóc & Mỹ phẩm", "CHĂM SÓC & MỸ PHẨM"),
    ("dinh-duong", "🥣 Thức ăn & Dinh dưỡng", "THỨC ĂN & DINH DƯỠNG"),
    ("phu-kien", "🐾 Phụ kiện & Vệ sinh", "PHỤ KIỆN & VỆ SINH"),
]

PHU_KIEN_KW = (
    "cần câu",
    "khăn tắm",
    "lược",
    "găng tay",
    "bàn chải",
    "kềm cắt móng",
    "túi hốt phân",
)
DINH_DUONG_KW = (
    "hạt ",
    "dầu cá",
    "canxi",
    "sấy khô",
    "snack",
    "xương gặm",
    "bánh thưởng",
)


def classify_product(title: str) -> str:
    """Map Shopee product title to one of the 3 store categories."""
    low = title.lower()
    if any(k in low for k in PHU_KIEN_KW):
        return "phu-kien"
    if any(k in low for k in DINH_DUONG_KW):
        return "dinh-duong"
    return "cham-soc"


def resolve_local_image(img_url: str) -> str:
    """Return site-relative asset path for an already-downloaded Shopee image."""
    fid = re.sub(r"[^a-zA-Z0-9._-]", "_", img_url.rstrip("/").split("/")[-1].split("?")[0])
    for ext in (".jpg", ".webp", ".png"):
        cand = PRODUCTS_IMG_DIR / f"{fid}{ext}"
        if cand.exists() and cand.stat().st_size > 0:
            return f"assets/images/products/{fid}{ext}"
    raise FileNotFoundError(f"Missing local product image for {img_url}")


def format_vnd(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + "₫"


def parse_shopee_items(raw_items: list[dict]) -> list[dict]:
    """Filter out gift cards, parse sale/discount, compute original list price, and classify."""
    parsed: list[dict] = []
    for idx, entry in enumerate(raw_items):
        lines = [ln.strip() for ln in entry.get("lines", []) if ln.strip()]
        joined = " ".join(lines)
        if "Thư Cảm Ơn" in joined:
            continue

        title = lines[0]
        sale_str = ""
        pct = 0
        sold_text = ""
        for ln in lines:
            if re.fullmatch(r"[\d.]+", ln) and not sale_str:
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

        clean_url = entry["url"].split("?")[0]
        local_img = resolve_local_image(entry["img"])
        parsed.append(
            {
                "index": len(parsed),
                "title": title,
                "category": classify_product(title),
                "price_int": orig_int,
                "price": format_vnd(orig_int),
                "sale_int": sale_int,
                "discount_pct": pct,
                "sold_text": sold_text,
                "sold_num": sold_num,
                "url": clean_url,
                "img": local_img,
            }
        )
    return parsed


def render_card(item: dict) -> str:
    """Render one responsive product card with clean original price (no discount badge)."""
    t_esc = html.escape(item["title"], quote=True)
    u_esc = html.escape(item["url"], quote=True)
    p_esc = html.escape(item["price"], quote=True)
    i_esc = html.escape(item["img"], quote=True)
    return f"""        <div class="col large-3 medium-6 small-6 col-product" style="padding: 10px;">
            <div class="col-inner">
                <div class="product-small box has-hover box-normal box-text-bottom" style="background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 3px 12px rgba(0,0,0,0.08); transition:transform 0.3s ease, box-shadow 0.3s ease;">
                    <div class="box-image" style="position:relative; overflow:hidden;">
                        <a href="{u_esc}" target="_blank" rel="noopener" title="{t_esc}" style="display:block;">
                            <img src="{i_esc}" alt="{t_esc}" loading="lazy" decoding="async" style="width:100%; aspect-ratio:1/1; object-fit:cover; display:block; transition:transform 0.4s ease;" class="product-card-img" />
                        </a>
                    </div>
                    <div class="box-text text-center" style="padding:15px 12px;">
                        <div class="title-wrapper" style="min-height:44px; margin-bottom:8px;">
                            <a href="{u_esc}" target="_blank" rel="noopener" style="color:#222; font-weight:600; font-size:14px; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; text-decoration:none;">
                                {t_esc}
                            </a>
                        </div>
                        <div class="price-wrapper" style="margin-bottom:12px;">
                            <span class="price" style="color:#d32f2f; font-weight:700; font-size:16px;">{p_esc}</span>
                        </div>
                        <div class="product-buttons" style="display:flex; gap:6px; justify-content:center;">
                            <a href="{u_esc}" target="_blank" rel="noopener" class="button primary is-small" style="background:#1c3d5a; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; text-decoration:none; display:inline-block;">Chi tiết</a>
                            <button type="button" class="button secondary is-small btn-quick-order" data-name="{t_esc}" data-price="{p_esc}" data-img="{i_esc}" style="background:#0068ff; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; border:none; cursor:pointer;" title="Đặt mua nhanh qua Zalo 0776552555">Mua qua Zalo</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>"""


def render_catalog_inner(items: list[dict], total_all: int, is_home: bool) -> str:
    """Render category filter tabs + sectioned product grids."""
    by_cat = {
        slug: [it for it in items if it["category"] == slug]
        for slug, _, _ in CATEGORIES
    }
    all_label = f"⭐ Sản phẩm nổi bật ({len(items)})" if is_home else f"⭐ Tất cả sản phẩm ({len(items)})"
    heading = "SẢN PHẨM NỔI BẬT" if is_home else f"DANH MỤC SẢN PHẨM ({len(items)})"
    sub = (
        "Top 12 sản phẩm bán chạy nhất tại MasterCare Shopee Mall"
        if is_home
        else "Chọn danh mục bên dưới để lọc và đặt hàng chính hãng MasterCare For Pet"
    )

    tab_btns = [
        f'<button type="button" class="home-tab-btn active" data-target="all" style="background:#1c3d5a; color:#fff; border:none; padding:10px 22px; border-radius:30px; font-weight:700; font-size:14px; cursor:pointer; box-shadow:0 3px 10px rgba(0,0,0,0.15); transition:all 0.3s;">{all_label}</button>'
    ]
    for slug, label, _ in CATEGORIES:
        cnt = len(by_cat[slug])
        tab_btns.append(
            f'<button type="button" class="home-tab-btn" data-target="{slug}" style="background:#fff; color:#444; border:1px solid #ddd; padding:10px 22px; border-radius:30px; font-weight:600; font-size:14px; cursor:pointer; transition:all 0.3s;">{label} ({cnt})</button>'
        )

    sections_html = []
    for slug, _, sec_heading in CATEGORIES:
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


def pick_home_top12(all_items: list[dict]) -> list[dict]:
    """Select top 4 bestsellers per category by Shopee sold count (4 x 3 = 12)."""
    selected: list[dict] = []
    for slug, _, _ in CATEGORIES:
        cat_items = [it for it in all_items if it["category"] == slug]
        top4 = sorted(cat_items, key=lambda x: (-x["sold_num"], x["index"]))[:4]
        selected.extend(top4)
    return selected


def patch_index_html(top12: list[dict], total_all: int) -> None:
    path = ROOT / "index.html"
    txt = path.read_text(encoding="utf-8")
    start_marker = '<section class="section sec_sp" id="section_1877735943">'
    end_marker = '<section class="section" id="section_540983006">'
    i_start = txt.find(start_marker)
    i_end = txt.find(end_marker)
    assert i_start != -1 and i_end != -1 and i_start < i_end, "index.html section markers missing"

    inner = render_catalog_inner(top12, total_all=total_all, is_home=True)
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
                    "url": it["url"],
                    "type": "Sản phẩm",
                    "price": it["price"],
                },
                ensure_ascii=False,
            )
            + ","
        )
    block = f"{start_m}\n" + "\n".join(entries) + f"\n    {end_m}"
    SITE_CTA_JS.write_text(js[:i_start] + block + js[i_end + len(end_m) :], encoding="utf-8")


def bump_cache_busters(version_tag: str) -> int:
    count = 0
    for fstr in sorted(glob.glob(str(ROOT / "*.html")) + glob.glob(str(ROOT / "posts" / "*.html"))):
        p = pathlib.Path(fstr)
        txt = p.read_text(encoding="utf-8")
        new_txt, n = re.subn(r"site-cta\.js(?:\?v=[^\"'\s>]+)?", f"site-cta.js?v={version_tag}", txt)
        if n > 0 and new_txt != txt:
            p.write_text(new_txt, encoding="utf-8")
            count += 1
    return count


def main() -> None:
    if RAW_SOURCE.exists():
        raw_items = json.loads(RAW_SOURCE.read_text(encoding="utf-8"))
        items = parse_shopee_items(raw_items)
        CATALOG_JSON.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    else:
        items = json.loads(CATALOG_JSON.read_text(encoding="utf-8"))

    top12 = pick_home_top12(items)
    patch_shop_html(items)
    patch_index_html(top12, total_all=len(items))
    update_site_cta_search(items)
    bumped = bump_cache_busters(CACHE_VERSION)
    print(f"Synced {len(items)} Shopee products (top {len(top12)} on index.html); bumped site-cta.js in {bumped} HTML files.")


if __name__ == "__main__":
    main()
