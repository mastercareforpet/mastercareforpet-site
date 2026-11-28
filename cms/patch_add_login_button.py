import pathlib
import re

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = sorted(list(root.glob("*.html")) + list((root / "posts").glob("*.html")))

DESKTOP_LOGIN_LI = '<li class="html header-login-li"><a href="/quan-tri" class="mc-login-btn" title="Đăng nhập quản trị">Đăng nhập</a></li>'
MOBILE_LOGIN_LI = (
    '<li class="nav-icon has-icon header-login-mobile">'
    '<a href="/quan-tri" aria-label="Đăng nhập quản trị" title="Đăng nhập quản trị" class="mc-login-icon">'
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
    "</svg></a></li>"
)
DRAWER_LOGIN_LI = '<li class="menu-item menu-item-login"><a href="/quan-tri">Đăng nhập quản trị</a></li>'

PAT_DESKTOP_RIGHT = re.compile(
    r'(<ul class="header-nav header-nav-main nav nav-right\s+nav-size-large">.*?)(</ul>\s*</div>\s*<!-- Mobile Right Elements -->)',
    re.S,
)
PAT_MOBILE_RIGHT = re.compile(
    r'(<ul class="mobile-nav nav nav-right\s*">)(.*?)(</ul>)',
    re.S,
)
PAT_DRAWER_END = re.compile(
    r'(<li class="menu-item[^"]*menu-item-4615"><a[^>]*>Cách thức để trở thành đại lý của MasterCare</a></li>\s*</ul>\s*</li>)(\s*</ul>)',
    re.S,
)

changed = 0
for f in targets:
    orig = f.read_text(encoding="utf-8", errors="ignore")
    text = orig

    if "header-login-li" not in text:
        text = PAT_DESKTOP_RIGHT.sub(rf"\1{DESKTOP_LOGIN_LI}\n            \2", text, count=1)

    if "header-login-mobile" not in text:
        text = PAT_MOBILE_RIGHT.sub(rf"\1\n              {MOBILE_LOGIN_LI}\n            \3", text, count=1)

    if "menu-item-login" not in text:
        text = PAT_DRAWER_END.sub(rf"\1\n{DRAWER_LOGIN_LI}\2", text, count=1)

    if 'footer-login-link' not in text:
        text = re.sub(
            r'(<div class="copyright-footer">.*?All rights reserved\.)',
            r'\1 &middot; <a class="footer-login-link" href="/quan-tri" style="color:#cbd5e1;text-decoration:underline;">Đăng nhập quản trị</a>',
            text,
            count=1,
            flags=re.S,
        )

    text = re.sub(r"header-fix\.css(?:\?v=[a-zA-Z0-9_-]+)?", "header-fix.css?v=20261128d", text)

    if text != orig:
        f.write_text(text, encoding="utf-8")
        changed += 1

print(f"Added login button/links in {changed}/{len(targets)} files")
for kw in ("header-login-li", "header-login-mobile", "menu-item-login"):
    cnt = sum(1 for f in targets if kw in f.read_text(encoding="utf-8", errors="ignore"))
    print(f"  {kw}: {cnt}/{len(targets)}")
