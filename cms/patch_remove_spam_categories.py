import re, pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = list(root.glob("*.html")) + list((root / "posts").glob("*.html"))

# Danh sach ten category HOP LE (lien quan thu cung/kinh doanh thuc), giu lai.
# Tat ca category khac trong widget "Chuyen muc" la spam hack, xoa.
VALID_CATEGORY_NAMES = {
    "Bí quyết chăm sóc các bé",
    "Điểm bán đại lý",
    "Điểm bán Petshop",
    "Điểm bán Phòng khám thú y",
    "Kiến thức làm đẹp",
    "Kiến thức về thú cưng",
    "Review các dòng sản phẩm cho bé",
    "Tin tức",
}

# Pattern 1 <li> item trong widget category: <li class="cat-item cat-item-NNN"><a href="...">TEN</a>\n</li>
LI_PATTERN = re.compile(
    r'<li class="cat-item cat-item-\d+"><a href="[^"]*">([^<]*)</a>\s*\n</li>\s*\n?',
    re.MULTILINE,
)

changed = []
total_removed = 0
removed_names_seen = set()

for f in targets:
    text = f.read_text(encoding="utf-8")
    if 'widget_categories' not in text:
        continue

    def repl(m):
        global total_removed
        name = m.group(1).strip()
        if name in VALID_CATEGORY_NAMES:
            return m.group(0)  # giu nguyen
        total_removed += 1
        removed_names_seen.add(name)
        return ""  # xoa

    new_text, n = LI_PATTERN.subn(repl, text)
    if new_text != text:
        f.write_text(new_text, encoding="utf-8")
        changed.append(str(f))

print("FILES CHANGED:", len(changed))
print("TOTAL <li> SPAM REMOVED (occurrences across all files):", total_removed)
print("UNIQUE SPAM CATEGORY NAMES REMOVED:")
for n in sorted(removed_names_seen):
    print(" -", n)
