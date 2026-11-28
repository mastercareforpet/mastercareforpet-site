import html as html_lib
import pathlib
import re

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
root_htmls = sorted(root.glob("*.html"))
post_htmls = sorted((root / "posts").glob("*.html"))
all_htmls = root_htmls + post_htmls

# Classify 25 static posts into Knowledge vs Care Tips (all 25 also shown on tin-tuc.html)
KNOWLEDGE_SLUGS = {
    "benh-parvo-o-cho",
    "cho-bi-ung-thu",
    "cho-cho-an-dung-cach",
    "cho-di-ngoai-ra-mau",
    "dau-hieu-nhan-biet-meo-mang-thai",
    "hat-cho-cho-tot-nhat-hien-nay",
    "meo-bi-ran-tai",
    "meo-bi-tieu-chay",
    "suy-than-o-cho",
    "thuc-an-cho-cho-poodle",
    "thuc-an-cho-meo",
}

posts_meta = []
for p in post_htmls:
    txt = p.read_text(encoding="utf-8", errors="ignore")
    m_title = re.search(r"<title>(.*?)</title>", txt, re.S | re.I)
    raw_title = html_lib.unescape(m_title.group(1)).strip() if m_title else p.stem
    title = re.sub(r"\s*[-–|]\s*MasterCare\s+For\s+Pet\s*$", "", raw_title, flags=re.I).strip()
    cat = "Kiến thức về thú cưng" if p.stem in KNOWLEDGE_SLUGS else "Bí quyết chăm sóc"
    posts_meta.append({"slug": p.stem, "file": f"posts/{p.name}", "title": title, "cat": cat})


def build_archive_html(items, heading):
    cards = []
    for it in items:
        t_esc = html_lib.escape(it["title"])
        c_esc = html_lib.escape(it["cat"])
        cards.append(
            f'<div style="padding:12px 0;border-bottom:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">'
            f'<a href="{it["file"]}" style="font-weight:700;color:#1c3d5a;text-decoration:none;font-size:15px;">{t_esc}</a>'
            f'<span style="font-size:11px;background:#f3f4f6;color:#4b5563;padding:2px 8px;border-radius:10px;white-space:nowrap;">{c_esc}</span>'
            f"</div>"
        )
    return (
        f'<div id="mc-static-archive" style="margin:24px 0 32px;padding:18px 20px;background:#fff;border:1px solid #e5e7eb;border-radius:10px;">\n'
        f'  <h2 style="font-size:20px;color:#1c3d5a;margin:0 0 10px;">{html_lib.escape(heading)} ({len(items)} bài viết)</h2>\n'
        + "\n".join(cards)
        + "\n</div>\n"
    )


def build_cms_block(cat_filter=None):
    api_url = "/api/posts"
    if cat_filter:
        from urllib.parse import quote
        api_url = "/api/posts?category=" + quote(cat_filter)
    return (
        '<div id="cms-posts-block" style="margin-bottom:24px;">\n'
        '\t<h2 style="font-size:20px;margin-bottom:12px;">Tin tức mới cập nhật</h2>\n'
        '\t<div id="cms-posts-list" style="font-size:14px;color:#6b7280;">Đang tải...</div>\n'
        '</div>\n'
        '<script>\n'
        '(function(){\n'
        '\tvar el = document.getElementById("cms-posts-list");\n'
        f'\tfetch("{api_url}").then(function(r){{ return r.json(); }}).then(function(items){{\n'
        '\t\tif(!items || !items.length){ el.textContent = ""; el.parentNode.style.display="none"; return; }\n'
        '\t\tel.innerHTML = "";\n'
        '\t\titems.slice(0, 12).forEach(function(p){\n'
        '\t\t\tvar row = document.createElement("div");\n'
        '\t\t\trow.style.padding = "10px 0";\n'
        '\t\t\trow.style.borderBottom = "1px solid #e5e7eb";\n'
        '\t\t\tvar a = document.createElement("a");\n'
        '\t\t\ta.href = "/bai-viet/" + p.slug;\n'
        '\t\t\ta.textContent = p.title;\n'
        '\t\t\ta.style.fontWeight = "bold";\n'
        '\t\t\ta.style.color = "#141414";\n'
        '\t\t\ta.style.display = "block";\n'
        '\t\t\tvar meta = document.createElement("span");\n'
        '\t\t\tmeta.style.fontSize = "12px";\n'
        '\t\t\tmeta.style.color = "#6b7280";\n'
        '\t\t\tmeta.textContent = p.author_name + " · " + p.created_at + " · " + p.category;\n'
        '\t\t\trow.appendChild(a);\n'
        '\t\t\trow.appendChild(meta);\n'
        '\t\t\tel.appendChild(row);\n'
        '\t\t});\n'
        '\t}).catch(function(){ el.parentNode.style.display = "none"; });\n'
        '})();\n'
        '</script>\n'
    )


# 1. Fix canonical & og:url across all 43 files
PAT_CANON = re.compile(r'\s*<link[^>]*rel=["\']canonical["\'][^>]*>\s*', re.I)
PAT_OGURL = re.compile(r'<meta[^>]*property=["\']og:url["\'][^>]*>', re.I)

canon_changed = 0
for f in all_htmls:
    orig = f.read_text(encoding="utf-8", errors="ignore")
    rel = f.relative_to(root).as_posix()
    canon_path = "/" if rel == "index.html" else f"/{rel}"

    text = PAT_CANON.sub("\n", orig)
    text = text.replace("</head>", f'<link rel="canonical" href="{canon_path}" />\n</head>', 1)
    text = PAT_OGURL.sub(f'<meta property="og:url" content="{canon_path}" />', text)

    if text != orig:
        f.write_text(text, encoding="utf-8")
        canon_changed += 1

print(f"Normalized canonical/og:url in {canon_changed}/{len(all_htmls)} files")

# 2. Inject/update #cms-posts-block and #mc-static-archive on the 3 hub pages
HUB_CONFIG = {
    "tin-tuc.html": (posts_meta, "Cẩm nang & Bài viết MasterCare For Pet", None),
    "kien-thuc-ve-thu-cung.html": (
        [p for p in posts_meta if p["cat"] == "Kiến thức về thú cưng"],
        "Kiến thức về thú cưng",
        "Kiến thức về thú cưng",
    ),
    "bi-quyet-cham-soc.html": (
        [p for p in posts_meta if p["cat"] == "Bí quyết chăm sóc"],
        "Bí quyết chăm sóc các bé",
        "Bí quyết chăm sóc",
    ),
}

PAT_OLD_CMS = re.compile(r'<div id="cms-posts-block".*?</script>\s*', re.S)
PAT_OLD_ARCHIVE = re.compile(r'<div id="mc-static-archive".*?</div>\s*(?=<article\b)', re.S)

for fname, (items, heading, cat_filter) in HUB_CONFIG.items():
    fp = root / fname
    text = fp.read_text(encoding="utf-8")
    text = PAT_OLD_CMS.sub("", text)
    text = PAT_OLD_ARCHIVE.sub("", text)

    marker = '<article id="post-3521"'
    pos = text.find(marker)
    assert pos != -1, f"Missing article marker in {fname}"
    injection = build_cms_block(cat_filter) + "\n" + build_archive_html(items, heading)
    new_text = text[:pos] + injection + text[pos:]
    fp.write_text(new_text, encoding="utf-8")
    print(f"Updated hub {fname}: {len(items)} static posts linked")
