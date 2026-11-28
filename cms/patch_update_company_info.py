import re, pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = list(root.glob("*.html")) + list((root / "posts").glob("*.html"))

OLD_NAME = "CÔNG TY TNHH TNT ROYAL GROUP"
NEW_NAME = "CÔNG TY TRÁCH NHIỆM HỮU HẠN MASTERCAREFORPET"

OLD_ADDR = "Địa chỉ đăng ký: 26 Xô Viết Nghệ Tĩnh, Phường 19, Quận Bình Thạnh, Thành phố Hồ Chí Minh."
NEW_ADDR = "Địa chỉ đăng ký: 148 Nguyễn Trãi, Phường Nha Trang, Tỉnh Khánh Hòa, Việt Nam."

OLD_GPKD = "GPKD: 0317593623 cấp ngày 05/12/2022 tại Tp. Hồ Chí Minh."
NEW_GPKD = "Mã số thuế: 4202050339."

# Rieng khoi ngan hang trong chinh-sach-thanh-toan.html
OLD_BANK_BLOCK = (
    "<p><strong>Ngân hàng Vietcombank &#8211; Ngân hàng TMCP Ngoại Thương Việt Nam – CN Kỳ Đồng<br />\n"
    "</strong>CÔNG TY TNHH TNT ROYAL GROUP</p>\n"
    "<p>Số tài khoản: <strong>1033852601</strong></p>"
)
NEW_BANK_BLOCK = (
    "<p><strong>Ngân hàng Techcombank<br />\n"
    "</strong>CÔNG TY TRÁCH NHIỆM HỮU HẠN MASTERCAREFORPET</p>\n"
    "<p>Số tài khoản: <strong>889967979</strong></p>"
)

changed_name = []
changed_addr = []
changed_gpkd = []
changed_bank = []

for f in targets:
    text = f.read_text(encoding="utf-8")
    orig = text

    if OLD_BANK_BLOCK in text:
        text = text.replace(OLD_BANK_BLOCK, NEW_BANK_BLOCK)
        changed_bank.append(str(f))

    # Sau khi xu ly rieng khoi ngan hang, cac occurrence CON LAI cua ten cong ty
    # (footer "Lien he chung toi") thi doi binh thuong.
    n_name = text.count(OLD_NAME)
    if n_name:
        text = text.replace(OLD_NAME, NEW_NAME)
        changed_name.append((str(f), n_name))

    if OLD_ADDR in text:
        text = text.replace(OLD_ADDR, NEW_ADDR)
        changed_addr.append(str(f))

    if OLD_GPKD in text:
        text = text.replace(OLD_GPKD, NEW_GPKD)
        changed_gpkd.append(str(f))

    if text != orig:
        f.write_text(text, encoding="utf-8")

print("BANK BLOCK changed:", len(changed_bank))
for x in changed_bank:
    print("  -", x)
print("NAME changed (file, occurrences):", len(changed_name))
for x in changed_name:
    print("  -", x)
print("ADDR changed:", len(changed_addr))
print("GPKD changed:", len(changed_gpkd))
