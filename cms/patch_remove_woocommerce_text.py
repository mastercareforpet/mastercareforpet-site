import pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = list(root.glob("*.html")) + list((root / "posts").glob("*.html"))

NEEDLE = "WooCommerce not Found\t\t\t</ul>"
REPLACEMENT = "</ul>"

changed = []
not_found = []

for f in targets:
    text = f.read_text(encoding="utf-8")
    if NEEDLE in text:
        new_text = text.replace(NEEDLE, REPLACEMENT)
        f.write_text(new_text, encoding="utf-8")
        changed.append(str(f))
    else:
        not_found.append(str(f))

print("CHANGED:", len(changed))
print("NOT_FOUND (should be 0):", len(not_found))
for x in not_found:
    print("  MISSING:", x)
