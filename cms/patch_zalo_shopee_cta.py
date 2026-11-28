import pathlib
import re

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
root_htmls = sorted(root.glob("*.html"))
post_htmls = sorted((root / "posts").glob("*.html"))
all_htmls = root_htmls + post_htmls

# 1. Remove duplicate modal-2 entire block in index.html & dai-ly.html
PAT_DUP_BLOCK = re.compile(
    r"\s*<!-- QUICK ORDER MODAL -->\s*<div id=\"quick-order-modal-2\".*?// MOBILE HAMBURGER MENU TOGGLE.*?</script>\s*",
    re.S,
)

# 2. Remove primary <!-- QUICK ORDER MODAL --> up to right before <!-- SEARCH MODAL -->
PAT_QO_MODAL = re.compile(
    r"\s*<!-- QUICK ORDER MODAL -->\s*<div id=\"quick-order-modal\".*?(?=\s*<!-- SEARCH MODAL -->)",
    re.S,
)

# 3. Remove // QUICK ORDER MODAL LOGIC ... handleQuickOrder(...) up to // SUPPORT FLOATING WINDOW LOGIC
PAT_QO_JS = re.compile(
    r"// QUICK ORDER MODAL LOGIC.*?function handleQuickOrder\(e\)\s*\{.*?\n\}\s*",
    re.S,
)

# 4. Update .btn-quick-order button text & color to Zalo CTA
PAT_BTN = re.compile(
    r'(<button\b[^>]*class="[^"]*btn-quick-order[^"]*"[^>]*>)\s*Mua ngay\s*(</button>)',
    re.S,
)

# 5. Remove flatsome-live-search script tag & neutralize ajaxurl 404
PAT_LIVE_SEARCH = re.compile(
    r'\s*<script[^>]*id="flatsome-live-search-js"[^>]*></script>\s*',
    re.I,
)
PAT_AJAXURL = re.compile(r'"ajaxurl":"(?:\.\./|\./)?wp-admin/admin-ajax\.php"')

changed = 0
for f in all_htmls:
    orig = f.read_text(encoding="utf-8", errors="ignore")
    text = orig

    if f in root_htmls:
        text = PAT_DUP_BLOCK.sub("\n", text)
        text = PAT_QO_MODAL.sub("\n", text)
        text = PAT_QO_JS.sub("", text)

        def repl_btn(m):
            tag = m.group(1)
            # Switch red background to Zalo blue if inline style has #e53935
            tag = tag.replace("background:#e53935;", "background:#0068ff;")
            if "title=" not in tag:
                tag = tag[:-1] + ' title="Đặt mua nhanh qua Zalo 0776552555">'
            return f"{tag}Mua qua Zalo{m.group(2)}"

        text = PAT_BTN.sub(repl_btn, text)

    if f.name == "dai-ly.html":
        text = text.replace("https://zalo.me/https://zalo.me/0793976525", "https://zalo.me/0793976525")

    text = PAT_LIVE_SEARCH.sub("\n", text)
    text = PAT_AJAXURL.sub('"ajaxurl":""', text)

    rel_js = "../assets/js/site-cta.js" if f in post_htmls else "./assets/js/site-cta.js"
    script_tag = f'<script src="{rel_js}"></script>'
    if "site-cta.js" not in text:
        parts = text.rsplit("</body>", 1)
        if len(parts) == 2:
            text = f"{parts[0]}{script_tag}\n</body>{parts[1]}"
    elif text.count("site-cta.js") > 1:
        # Clean accidental double-injection in files with embedded </body>
        text = text.replace(f"{script_tag}\n</body>", "</body>")
        parts = text.rsplit("</body>", 1)
        if len(parts) == 2:
            text = f"{parts[0]}{script_tag}\n</body>{parts[1]}"

    if text != orig:
        f.write_text(text, encoding="utf-8")
        changed += 1

print(f"Updated Zalo/Shopee CTA & search in {changed}/{len(all_htmls)} files")
for kw in ("quick-order-modal", "handleQuickOrder", "admin-ajax.php", "zalo.me/https://"):
    rem = [str(f) for f in all_htmls if kw in f.read_text(encoding="utf-8", errors="ignore")]
    print(f"  Remaining '{kw}': {len(rem)}")
