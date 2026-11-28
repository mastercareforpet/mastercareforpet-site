import re, pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = list(root.glob("*.html")) + list((root / "posts").glob("*.html"))

OLD_BLOCK = (
    "Địa chỉ đăng ký: 148 Nguyễn Trãi, Phường Nha Trang, Tỉnh Khánh Hòa, Việt Nam.\n"
    "\n"
    "Hotline:\u00a0<a href=\"tel:0776552555\" aria-describedby=\"a11y-external-message\">0776552555</a>\n"
    "\n"
    "\n"
    "\n"
    "Hotline hỗ trợ đại lý:\u00a0<a href=\"tel:0776552555\" aria-describedby=\"a11y-external-message\">0776552555</a>\n"
    "\n"
    "Email:\u00a0<a title=\"mailto:nacavietnam@gmail.com\" href=\"mailto:mastercareforpet@gmail.com\" aria-describedby=\"a11y-external-message\">mastercareforpet@gmail.com</a>\n"
    "\n"
    "\n"
    "\n"
    "Mã số thuế: 4202050339."
)

NEW_BLOCK = (
    "Địa chỉ đăng ký: 148 Nguyễn Trãi, Phường Nha Trang, Tỉnh Khánh Hòa, Việt Nam.<br>\n"
    "Hotline:\u00a0<a href=\"tel:0776552555\" aria-describedby=\"a11y-external-message\">0776552555</a><br>\n"
    "Hotline hỗ trợ đại lý:\u00a0<a href=\"tel:0776552555\" aria-describedby=\"a11y-external-message\">0776552555</a><br>\n"
    "Email:\u00a0<a title=\"mailto:nacavietnam@gmail.com\" href=\"mailto:mastercareforpet@gmail.com\" aria-describedby=\"a11y-external-message\">mastercareforpet@gmail.com</a><br>\n"
    "Mã số thuế: 4202050339."
)

changed = []
for f in targets:
    text = f.read_text(encoding="utf-8")
    if OLD_BLOCK in text:
        text = text.replace(OLD_BLOCK, NEW_BLOCK)
        f.write_text(text, encoding="utf-8")
        changed.append(str(f))

print("CHANGED:", len(changed))
for c in changed:
    print(" -", c)
