import re, pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = list(root.glob("*.html")) + list((root / "posts").glob("*.html"))

# Widget "Bai viet moi" (flatsome_recent_posts) hard-code 5 bai GIA
# (tieu de tieng Anh/Ukraina lam-dating, link deu tro ve "./tin-tuc.html"
# hoac "../tin-tuc.html", khong phai bai viet thuc cua MasterCare).
# Xoa nguyen khoi <aside id="flatsome_recent_posts...">...</aside>.
PATTERN = re.compile(
    r'<aside id="flatsome_recent_posts[^"]*" class="widget flatsome_recent_posts">.*?</aside>',
    re.DOTALL,
)

changed = []
total_removed = 0

for f in targets:
    text = f.read_text(encoding="utf-8")
    if "flatsome_recent_posts" not in text:
        continue
    new_text, n = PATTERN.subn("", text)
    if n > 0:
        f.write_text(new_text, encoding="utf-8")
        changed.append(str(f))
        total_removed += n

print("FILES CHANGED:", len(changed))
print("TOTAL WIDGET BLOCKS REMOVED:", total_removed)
for f in changed:
    print(" -", f)
