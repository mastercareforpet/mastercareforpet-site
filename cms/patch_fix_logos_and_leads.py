import pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = sorted(list(root.glob("*.html")) + list((root / "posts").glob("*.html")))

changed = 0
for f in targets:
    orig = f.read_text(encoding="utf-8", errors="ignore")
    text = orig.replace("assets/images/logoSaleNoti.png", "assets/images/logoSaleNoti_1.png")
    if text != orig:
        f.write_text(text, encoding="utf-8")
        changed += 1

print(f"Fixed logoSaleNoti.png -> logoSaleNoti_1.png in {changed}/{len(targets)} files")
