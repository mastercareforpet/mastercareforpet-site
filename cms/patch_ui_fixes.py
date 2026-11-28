import pathlib
import re

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
all_htmls = sorted(list(root.glob("*.html")) + list((root / "posts").glob("*.html")))

PAT_STRAY_WC_DASH = re.compile(r'<li><a class="element-error tooltip" title="WooCommerce needed">-</a></li>\s*')
PAT_BROKEN_GFONTS = re.compile(r"<link[^>]*id=['\"]flatsome-googlefonts-css['\"][^>]*>\s*", re.I)

changed_common = 0
for f in all_htmls:
    orig = f.read_text(encoding="utf-8", errors="ignore")
    text = PAT_STRAY_WC_DASH.sub("", orig)
    text = PAT_BROKEN_GFONTS.sub("", text)
    if f.name in ("tin-tuc.html", "kien-thuc-ve-thu-cung.html", "bi-quyet-cham-soc.html"):
        text = text.replace("rộng rãi.Cam kết", "rộng rãi. Cam kết")
    text = re.sub(r"header-fix\.css(?:\?v=[a-zA-Z0-9_-]+)?", "header-fix.css?v=20261128c", text)
    text = re.sub(r"site-cta\.js(?:\?v=[a-zA-Z0-9_-]+)?", "site-cta.js?v=20261128c", text)
    if text != orig:
        f.write_text(text, encoding="utf-8")
        changed_common += 1
print(f"Removed stray '-' & broken Google Fonts in {changed_common}/{len(all_htmls)} files")

# Fix index.html: remove old inline HOME CATEGORY TABS script (now handled by site-cta.js for both section + grid)
# and differentiate duplicate 'KHÁCH HÀNG PHẢN HỒI' column title
idx_path = root / "index.html"
idx = idx_path.read_text(encoding="utf-8", errors="ignore")
idx_orig = idx
idx = re.sub(
    r"<script>\s*// HOME CATEGORY TABS SWITCH SCRIPT.*?</script>\s*",
    "",
    idx,
    flags=re.S,
)
# Replace 2nd occurrence of <h2>KHÁCH HÀNG PHẢN HỒI</h2>
parts = idx.split("<h2>KHÁCH HÀNG PHẢN HỒI</h2>")
if len(parts) == 2:
    idx = parts[0] + "<h2>FEEDBACK TỪ KHÁCH HÀNG</h2>" + parts[1]
if idx != idx_orig:
    idx_path.write_text(idx, encoding="utf-8")
    print("Updated index.html (removed old category tab script + differentiated duplicate feedback heading)")

# Fix shop.html:
# 1) Remove spam left sidebar (<div class="post-sidebar large-3 col">...</div>) and widen main col to large-12
# 2) Update old TNT ROYAL GROUP / 0783889888 footer to CONG TY TRACH NHIEM HUU HAN MASTERCAREFORPET
shop_path = root / "shop.html"
shop = shop_path.read_text(encoding="utf-8", errors="ignore")
shop_orig = shop

shop = re.sub(
    r'\s*<div class="post-sidebar large-3 col">.*?</div>\s*(?=\s*<div class="large-9 col medium-col-first">)',
    "\n",
    shop,
    flags=re.S,
)
shop = shop.replace('<div class="large-9 col medium-col-first">', '<div class="large-12 col">')

OLD_SHOP_FOOTER = re.compile(
    r'<h4>CÔNG TY TNHH TNT ROYAL GROUP</h4>.*?GPKD:\s*0317593623[^<]*',
    re.S,
)
NEW_SHOP_FOOTER = (
    "<h4>CÔNG TY TRÁCH NHIỆM HỮU HẠN MASTERCAREFORPET</h4>\n\n"
    "Địa chỉ đăng ký: 148 Nguyễn Trãi, Phường Nha Trang, Tỉnh Khánh Hòa, Việt Nam.<br>\n"
    'Hotline:\u00a0<a href="tel:0776552555" aria-describedby="a11y-external-message">0776552555</a><br>\n'
    'Hotline hỗ trợ đại lý:\u00a0<a href="tel:0776552555" aria-describedby="a11y-external-message">0776552555</a><br>\n'
    'Email:\u00a0<a title="mailto:mastercareforpet@gmail.com" href="mailto:mastercareforpet@gmail.com" aria-describedby="a11y-external-message">mastercareforpet@gmail.com</a><br>\n'
    "Mã số thuế: 4202050339."
)
shop = OLD_SHOP_FOOTER.sub(NEW_SHOP_FOOTER, shop)

if shop != shop_orig:
    shop_path.write_text(shop, encoding="utf-8")
    print("Updated shop.html (removed spam sidebar, widened product grid, updated company footer)")
