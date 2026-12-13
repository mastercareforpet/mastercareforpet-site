"""Rebuild tin-tuc hubs (Option B layout) and all 25 static posts/*.html with unique content."""

from __future__ import annotations

import glob
import html
import json
import pathlib
import re
from urllib.parse import quote

from blog_articles_data import BLOG_ARTICLES

ROOT = pathlib.Path(__file__).resolve().parent.parent
PRODUCTS_JSON = ROOT / "cms" / "shopee-products.json"
CACHE_VERSION = "20261128f"

KNOWLEDGE_CAT = "Kiến thức về thú cưng"
CARE_CAT = "Bí quyết chăm sóc"


def render_sidebar(prefix: str, active_target: str, counts: dict[str, int]) -> str:
    """Render clean Option B left sidebar for hubs, static posts, and dynamic /bai-viet/:slug."""
    nav_items = [
        ("tin-tuc.html", "Tất cả bài viết", counts["all"]),
        ("kien-thuc-ve-thu-cung.html", "Kiến thức về thú cưng", counts["knowledge"]),
        ("bi-quyet-cham-soc.html", "Bí quyết chăm sóc các bé", counts["care"]),
        ("shop.html", "Sản phẩm MasterCare", counts["products"]),
    ]
    lis = []
    for href, label, cnt in nav_items:
        cls = "mc-sb-link active" if active_target == href else "mc-sb-link"
        lis.append(
            f'<li><a class="{cls}" href="{prefix}{href}"><span>{html.escape(label)}</span>'
            f'<span class="mc-sb-count">{cnt}</span></a></li>'
        )
    lis_html = "\n\t\t\t".join(lis)
    return f"""\t<div class="post-sidebar large-3 col">
\t\t<div id="secondary" class="widget-area" role="complementary">
\t\t\t<aside class="mc-sb-card">
\t\t\t\t<span class="mc-sb-title">Chuyên mục tin</span>
\t\t\t\t<ul class="mc-sb-list">
\t\t\t{lis_html}
\t\t\t\t</ul>
\t\t\t</aside>
\t\t\t<aside class="mc-sb-card mc-sb-zalo">
\t\t\t\t<span class="mc-sb-title">Tư vấn chăm sóc miễn phí</span>
\t\t\t\t<p>Đội ngũ MasterCare hỗ trợ chọn sữa tắm, thức ăn hạt &amp; trị ve rận phù hợp thể trạng từng bé.</p>
\t\t\t\t<a class="mc-sb-zalo-btn" href="https://zalo.me/0776552555" target="_blank" rel="noopener">Nhắn Zalo 0776552555</a>
\t\t\t</aside>
\t\t</div>
\t</div>"""


def render_hcard(art: dict, prefix: str = "", hidden: bool = False) -> str:
    """Render one Option B horizontal article card."""
    title_esc = html.escape(art["title"], quote=True)
    excerpt_esc = html.escape(art["excerpt"], quote=True)
    cat_esc = html.escape(art["cat"], quote=True)
    cat_cls = "mc-cat-knowledge" if art["cat"] == KNOWLEDGE_CAT else "mc-cat-care"
    href_esc = html.escape(f"{prefix}posts/{art['slug']}.html", quote=True)
    img_esc = html.escape(f"{prefix}{art['img']}", quote=True)
    style_attr = ' style="display:none;" data-paged-hidden="1"' if hidden else ""
    search_blob = html.escape((art["title"] + " " + art["excerpt"] + " " + art["cat"]).lower(), quote=True)
    return f"""<article class="mc-hcard" data-search="{search_blob}"{style_attr}>
\t<a class="mc-hcard-thumb" href="{href_esc}" title="{title_esc}">
\t\t<img src="{img_esc}" alt="{title_esc}" loading="lazy" decoding="async" />
\t</a>
\t<div class="mc-hcard-body">
\t\t<span class="mc-cat-tag {cat_cls}">{cat_esc}</span>
\t\t<h3 class="mc-hcard-title"><a href="{href_esc}">{title_esc}</a></h3>
\t\t<p class="mc-hcard-excerpt">{excerpt_esc}</p>
\t\t<div class="mc-hcard-foot">
\t\t\t<span>{html.escape(art['read_time'])}</span>
\t\t\t<a class="mc-hcard-more" href="{href_esc}">Đọc tiếp →</a>
\t\t</div>
\t</div>
</article>"""


def render_hub_right_col(items: list[dict], heading: str, subtitle: str, cat_filter: str | None) -> str:
    """Build Option B horizontal card hub column + CMS D1 prepender + 10-card load more."""
    page_size = 10
    cards_html = "\n".join(
        render_hcard(art, prefix="", hidden=(idx >= page_size))
        for idx, art in enumerate(items)
    )
    api_url = f"/api/posts?category={quote(cat_filter)}" if cat_filter else "/api/posts"
    remaining = max(0, len(items) - page_size)
    load_more_btn = (
        f'<div class="mc-load-more-wrap" id="mc-hub-more-wrap">'
        f'<button type="button" id="mc-hub-load-more">Xem thêm bài viết (còn {remaining} bài) ↓</button>'
        f"</div>"
        if remaining > 0
        else '<div class="mc-load-more-wrap" id="mc-hub-more-wrap" style="display:none;"><button type="button" id="mc-hub-load-more"></button></div>'
    )

    legacy_slugs_js = json.dumps([a["slug"] for a in BLOG_ARTICLES], ensure_ascii=False)
    return f"""\t<div class="large-9 col medium-col-first">
\t\t<div class="mc-news-head">
\t\t\t<h1>{html.escape(heading)}</h1>
\t\t\t<p>{html.escape(subtitle)}</p>
\t\t\t<div class="mc-hub-search-wrap">
\t\t\t\t<input type="text" id="mc-hub-search" placeholder="Tìm nhanh bài viết (vd: Parvo, Poodle, pate, sữa tắm...)" />
\t\t\t\t<span id="mc-hub-status">Đang hiện {min(page_size, len(items))} / {len(items)} bài viết</span>
\t\t\t</div>
\t\t</div>
\t\t<div id="mc-news-list">
{cards_html}
\t\t</div>
\t\t{load_more_btn}
<script>
(function(){{
  var PAGE_SIZE = {page_size};
  var shownLimit = PAGE_SIZE;
  var LEGACY_SLUGS = {legacy_slugs_js};
  var legacySet = Object.create(null);
  LEGACY_SLUGS.forEach(function(s){{ legacySet[s] = true; }});
  var listEl = document.getElementById("mc-news-list");
  var searchEl = document.getElementById("mc-hub-search");
  var statusEl = document.getElementById("mc-hub-status");
  var moreWrap = document.getElementById("mc-hub-more-wrap");
  var moreBtn = document.getElementById("mc-hub-load-more");

  function refreshView() {{
    var cards = Array.prototype.slice.call(listEl.querySelectorAll(".mc-hcard"));
    var q = (searchEl && searchEl.value || "").toLowerCase().trim();
    if (q) {{
      var matched = 0;
      cards.forEach(function(c) {{
        var blob = c.getAttribute("data-search") || "";
        var ok = blob.indexOf(q) !== -1;
        c.style.display = ok ? "" : "none";
        if (ok) matched++;
      }});
      if (statusEl) statusEl.textContent = "Tìm thấy " + matched + " / " + cards.length + " bài viết";
      if (moreWrap) moreWrap.style.display = "none";
      return;
    }}
    var visibleCount = 0;
    cards.forEach(function(c, idx) {{
      var show = idx < shownLimit;
      c.style.display = show ? "" : "none";
      if (show) visibleCount++;
    }});
    var left = Math.max(0, cards.length - visibleCount);
    if (statusEl) statusEl.textContent = "Đang hiện " + visibleCount + " / " + cards.length + " bài viết";
    if (moreWrap && moreBtn) {{
      if (left > 0) {{
        moreWrap.style.display = "";
        moreBtn.textContent = "Xem thêm bài viết (còn " + left + " bài) ↓";
      }} else {{
        moreWrap.style.display = "none";
      }}
    }}
  }}

  if (moreBtn) {{
    moreBtn.addEventListener("click", function() {{
      shownLimit += PAGE_SIZE;
      refreshView();
    }});
  }}
  if (searchEl) {{
    searchEl.addEventListener("input", refreshView);
  }}

  function stripHtml(raw) {{
    var div = document.createElement("div");
    div.innerHTML = raw || "";
    return (div.textContent || div.innerText || "").replace(/\\s+/g, " ").trim();
  }}

  fetch("{api_url}").then(function(r){{ return r.ok ? r.json() : null; }}).then(function(items){{
    if (!Array.isArray(items) || !items.length) return;
    listEl.innerHTML = "";
    items.forEach(function(p) {{
      var href = legacySet[p.slug] ? ("/posts/" + p.slug + ".html") : ("/bai-viet/" + p.slug);
      var card = document.createElement("article");
      card.className = "mc-hcard";
      var rawPreview = p.meta_description || stripHtml(p.content_preview || p.content || "");
      var excerpt = rawPreview.slice(0, 155);
      if (excerpt.length >= 150 && !p.meta_description) excerpt += "...";
      card.setAttribute("data-search", ((p.title || "") + " " + excerpt + " " + (p.category || "") + " " + (p.focus_keyword || "")).toLowerCase());

      var aThumb = document.createElement("a");
      aThumb.className = "mc-hcard-thumb";
      aThumb.href = href;
      aThumb.title = p.title || "";
      var img = document.createElement("img");
      img.src = p.cover_image_url || p.cover_image || "/assets/images/banner-website-2.jpg";
      img.alt = p.cover_image_alt || p.title || "";
      img.loading = "lazy";
      aThumb.appendChild(img);

      var body = document.createElement("div");
      body.className = "mc-hcard-body";
      var tag = document.createElement("span");
      var catName = p.category || "Tin tức";
      var catCls = catName === "{KNOWLEDGE_CAT}" ? "mc-cat-knowledge" : (catName === "{CARE_CAT}" ? "mc-cat-care" : "mc-cat-cms");
      tag.className = "mc-cat-tag " + catCls;
      tag.textContent = catName;
      var h3 = document.createElement("h3");
      h3.className = "mc-hcard-title";
      var aTitle = document.createElement("a");
      aTitle.href = href;
      aTitle.textContent = p.title || "";
      h3.appendChild(aTitle);
      var ex = document.createElement("p");
      ex.className = "mc-hcard-excerpt";
      ex.textContent = excerpt || "Xem bài viết chi tiết từ MasterCare For Pet.";
      var foot = document.createElement("div");
      foot.className = "mc-hcard-foot";
      var meta = document.createElement("span");
      meta.textContent = (p.author_name || "MasterCare For Pet") + (p.created_at ? " · " + p.created_at.slice(0, 10) : "");
      var more = document.createElement("a");
      more.className = "mc-hcard-more";
      more.href = href;
      more.textContent = "Đọc tiếp →";
      foot.appendChild(meta);
      foot.appendChild(more);

      body.appendChild(tag);
      body.appendChild(h3);
      body.appendChild(ex);
      body.appendChild(foot);
      card.appendChild(aThumb);
      card.appendChild(body);
      listEl.appendChild(card);
    }});
    refreshView();
  }}).catch(function(){{}});
}})();
</script>
\t</div>"""


def replace_main_inner(html_text: str, sidebar_html: str, right_col_html: str) -> str:
    """Replace from .post-sidebar down to </main> cleanly to eliminate stale article stubs."""
    sb_start = html_text.find('<div class="post-sidebar large-3 col">')
    main_end = html_text.find("</main>")
    assert sb_start != -1 and main_end != -1 and sb_start < main_end, "Missing sidebar/main markers"
    return html_text[:sb_start] + sidebar_html + "\n\n" + right_col_html + "\n\n</div>\n\n</div>\n\n" + html_text[main_end:]


def build_article_right_col(art: dict, by_slug: dict[str, dict], prod_by_slug: dict[str, dict]) -> str:
    """Render full structured article content, product box, and 3 related articles."""
    title_esc = html.escape(art["title"])
    cat_esc = html.escape(art["cat"])
    cat_cls = "mc-cat-knowledge" if art["cat"] == KNOWLEDGE_CAT else "mc-cat-care"
    img_src = html.escape(f"../{art['img']}", quote=True)

    sec_blocks = []
    for sec_title, sec_body, bullets in art["sections"]:
        ul_html = ""
        if bullets:
            lis = "\n".join(f"\t\t\t<li>{html.escape(b)}</li>" for b in bullets)
            ul_html = f"\n\t\t<ul>\n{lis}\n\t\t</ul>"
        sec_blocks.append(f"\t\t<h2>{html.escape(sec_title)}</h2>\n\t\t<p>{html.escape(sec_body)}</p>{ul_html}")
    body_html = "\n".join(sec_blocks)

    prod = prod_by_slug[art["product_slug"]]
    prod_name_esc = html.escape(prod["title"], quote=True)
    prod_price_esc = html.escape(prod["price"], quote=True)
    prod_href = html.escape(f"../{prod['page_url']}", quote=True)
    prod_img_attr = html.escape(prod["img"], quote=True)

    related = [a for a in BLOG_ARTICLES if a["cat"] == art["cat"] and a["slug"] != art["slug"]][:3]
    related_html = "\n".join(render_hcard(r, prefix="../", hidden=False) for r in related)

    return f"""\t<div class="large-9 col medium-col-first">
\t\t<article class="mc-article-card">
\t\t\t<nav class="mc-pd-breadcrumb" aria-label="Breadcrumb">
\t\t\t\t<a href="../index.html">Trang chủ</a>
\t\t\t\t<span>/</span>
\t\t\t\t<a href="../tin-tuc.html">Tin tức</a>
\t\t\t\t<span>/</span>
\t\t\t\t<a href="../{art['cat_hub']}">{cat_esc}</a>
\t\t\t</nav>
\t\t\t<span class="mc-cat-tag {cat_cls}">{cat_esc}</span>
\t\t\t<h1 class="mc-article-title">{title_esc}</h1>
\t\t\t<div class="mc-article-meta">MasterCare For Pet · {html.escape(art['read_time'])}</div>
\t\t\t<div class="mc-article-cover">
\t\t\t\t<img src="{img_src}" alt="{title_esc}" />
\t\t\t</div>
\t\t\t<div class="mc-article-content">
{body_html}
\t\t\t</div>
\t\t\t<div class="mc-article-rec">
\t\t\t\t<div style="flex:1 1 260px;">
\t\t\t\t\t<div style="font-size:11.5px;font-weight:800;color:#1c3d5a;text-transform:uppercase;margin-bottom:4px;">Gợi ý sản phẩm MasterCare phù hợp</div>
\t\t\t\t\t<div style="font-size:15px;font-weight:700;color:#0f172a;">{prod_name_esc}</div>
\t\t\t\t\t<div style="font-size:14px;font-weight:700;color:#d32f2f;margin-top:2px;">{prod_price_esc}</div>
\t\t\t\t</div>
\t\t\t\t<div class="mc-article-rec-actions">
\t\t\t\t\t<a href="{prod_href}" class="button primary is-small" style="background:#1c3d5a;border-radius:8px;padding:9px 14px;color:#fff;text-decoration:none;font-size:13px;font-weight:700;margin:0;">Xem chi tiết</a>
\t\t\t\t\t<button type="button" class="button secondary is-small btn-quick-order" data-name="{prod_name_esc}" data-price="{prod_price_esc}" data-img="{prod_img_attr}" style="background:#0068ff;border-radius:8px;padding:9px 14px;color:#fff;border:none;font-size:13px;font-weight:700;cursor:pointer;margin:0;">Mua qua Zalo</button>
\t\t\t\t</div>
\t\t\t</div>
\t\t</article>
\t\t<div style="margin-top:28px;">
\t\t\t<h2 style="font-size:19px;font-weight:800;color:#1c3d5a;text-transform:uppercase;margin-bottom:14px;">Bài viết cùng chuyên mục</h2>
{related_html}
\t\t</div>
\t</div>"""


def main() -> None:
    products = json.loads(PRODUCTS_JSON.read_text(encoding="utf-8"))
    prod_by_slug = {p["slug"]: p for p in products}
    by_slug = {a["slug"]: a for a in BLOG_ARTICLES}
    assert len(BLOG_ARTICLES) == 25
    for a in BLOG_ARTICLES:
        assert a["product_slug"] in prod_by_slug, f"Unknown product slug {a['product_slug']}"
        assert (ROOT / a["img"]).exists(), f"Missing article image {a['img']}"

    counts = {
        "all": len(BLOG_ARTICLES),
        "knowledge": sum(1 for a in BLOG_ARTICLES if a["cat"] == KNOWLEDGE_CAT),
        "care": sum(1 for a in BLOG_ARTICLES if a["cat"] == CARE_CAT),
        "products": len(products),
    }

    hub_specs = [
        ("tin-tuc.html", BLOG_ARTICLES, "TIN TỨC & CẨM NANG CHĂM SÓC", "Tổng hợp kiến thức thú y, dinh dưỡng và bí quyết chăm sóc chó mèo thực tế từ MasterCare For Pet", None),
        ("kien-thuc-ve-thu-cung.html", [a for a in BLOG_ARTICLES if a["cat"] == KNOWLEDGE_CAT], "KIẾN THỨC VỀ THÚ CƯNG", "Nhận biết dấu hiệu bệnh lý, chế độ dinh dưỡng và cách chăm sóc khoa học cho chó mèo", KNOWLEDGE_CAT),
        ("bi-quyet-cham-soc.html", [a for a in BLOG_ARTICLES if a["cat"] == CARE_CAT], "BÍ QUYẾT CHĂM SÓC CÁC BÉ", "Hướng dẫn tắm rửa, trị ve rận, khử mùi và huấn luyện thú cưng dễ áp dụng tại nhà", CARE_CAT),
    ]

    for fn, items, heading, subtitle, cat_filter in hub_specs:
        p = ROOT / fn
        txt = p.read_text(encoding="utf-8")
        sb = render_sidebar(prefix="", active_target=fn, counts=counts)
        col9 = render_hub_right_col(items, heading=heading, subtitle=subtitle, cat_filter=cat_filter)
        p.write_text(replace_main_inner(txt, sb, col9), encoding="utf-8")
        print(f"Updated hub {fn}: {len(items)} cards")

    import sys
    if "--hubs-only" in sys.argv:
        return

    for art in BLOG_ARTICLES:
        p = ROOT / "posts" / f"{art['slug']}.html"
        txt = p.read_text(encoding="utf-8")
        meta_desc = html.escape(art["excerpt"], quote=True)
        title_esc = html.escape(art["title"], quote=True)
        canon_url = f"https://main.mastercareforpet.com/posts/{art['slug']}.html"
        img_url = f"https://main.mastercareforpet.com/{art['img']}"
        txt = re.sub(r'<meta\s+name="description"[^>]*>\s*', "", txt, flags=re.I)
        txt = re.sub(r'<meta\s+property="og:[^"]*"[^>]*>\s*', "", txt, flags=re.I)
        txt = re.sub(r'<meta\s+name="twitter:[^"]*"[^>]*>\s*', "", txt, flags=re.I)
        txt = re.sub(r'<script\s+type="application/ld\+json"\s+data-mc-seo="1">[\s\S]*?</script>\s*', "", txt, flags=re.I)

        ld_article = {
            "@context": "https://schema.org",
            "@type": "Article",
            "headline": art["title"],
            "description": art["excerpt"],
            "image": [img_url],
            "mainEntityOfPage": {"@type": "WebPage", "@id": canon_url},
            "author": {"@type": "Organization", "name": "MasterCare For Pet"},
            "publisher": {
                "@type": "Organization",
                "name": "MasterCare For Pet",
                "logo": {"@type": "ImageObject", "url": "https://main.mastercareforpet.com/assets/images/Logo-MasterCare-For-Pet-Moi-09-1024x512.png"},
            },
        }
        ld_breadcrumb = {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Trang chủ", "item": "https://main.mastercareforpet.com/"},
                {"@type": "ListItem", "position": 2, "name": "Tin tức", "item": "https://main.mastercareforpet.com/tin-tuc.html"},
                {"@type": "ListItem", "position": 3, "name": art["cat"], "item": f"https://main.mastercareforpet.com/{art['cat_hub']}"},
                {"@type": "ListItem", "position": 4, "name": art["title"], "item": canon_url},
            ],
        }
        ld_article_json = json.dumps(ld_article, ensure_ascii=False).replace("<", "\\u003c")
        ld_breadcrumb_json = json.dumps(ld_breadcrumb, ensure_ascii=False).replace("<", "\\u003c")
        seo_head = "\n".join([
            f'<meta name="description" content="{meta_desc}" />',
            '<meta property="og:type" content="article" />',
            f'<meta property="og:title" content="{title_esc} - MasterCare For Pet" />',
            f'<meta property="og:description" content="{meta_desc}" />',
            f'<meta property="og:url" content="{html.escape(canon_url, quote=True)}" />',
            f'<meta property="og:image" content="{html.escape(img_url, quote=True)}" />',
            '<meta name="twitter:card" content="summary_large_image" />',
            f'<script type="application/ld+json" data-mc-seo="1">{ld_article_json}</script>',
            f'<script type="application/ld+json" data-mc-seo="1">{ld_breadcrumb_json}</script>',
        ])
        txt = txt.replace("</head>", f"{seo_head}\n</head>", 1)
        sb = render_sidebar(prefix="../", active_target=art["cat_hub"], counts=counts)
        col9 = build_article_right_col(art, by_slug=by_slug, prod_by_slug=prod_by_slug)
        p.write_text(replace_main_inner(txt, sb, col9), encoding="utf-8")

    # Bump header-fix.css and site-cta.js across all 96 HTML files
    bumped = 0
    all_htmls = sorted(glob.glob(str(ROOT / "*.html")) + glob.glob(str(ROOT / "posts" / "*.html")) + glob.glob(str(ROOT / "san-pham" / "*.html")))
    for fstr in all_htmls:
        fp = pathlib.Path(fstr)
        s = fp.read_text(encoding="utf-8")
        ns = re.sub(r"header-fix\.css(?:\?v=[^\"'\s>]+)?", f"header-fix.css?v={CACHE_VERSION}", s)
        ns = re.sub(r"site-cta\.js(?:\?v=[^\"'\s>]+)?", f"site-cta.js?v={CACHE_VERSION}", ns)
        if ns != s:
            fp.write_text(ns, encoding="utf-8")
            bumped += 1

    print(f"Rebuilt all {len(BLOG_ARTICLES)} static posts/*.html and bumped asset cache-busters in {bumped} HTML files.")


if __name__ == "__main__":
    main()
