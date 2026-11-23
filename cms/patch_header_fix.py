import re, pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = []
for p in root.glob("*.html"):
    targets.append(p)
for p in (root / "posts").glob("*.html"):
    targets.append(p)

MARKER_ROOT = "<link rel='stylesheet' id='header-fix-css' href='./assets/css/header-fix.css' media='all' />"
MARKER_POST = "<link rel='stylesheet' id='header-fix-css' href='../assets/css/header-fix.css' media='all' />"

pattern = re.compile(r"(<link rel='stylesheet' id='flatsome-style-css' href='[^']*' media='all' />)")

changed = []
skipped_already = []
not_found = []

for f in targets:
    text = f.read_text(encoding="utf-8")
    if "header-fix-css" in text:
        skipped_already.append(str(f))
        continue
    m = pattern.search(text)
    if not m:
        not_found.append(str(f))
        continue
    is_post = "posts" in str(f.relative_to(root)).replace("\\", "/")
    marker = MARKER_POST if is_post else MARKER_ROOT
    new_text = text[:m.end()] + "\n" + marker + text[m.end():]
    f.write_text(new_text, encoding="utf-8")
    changed.append(str(f))

print("CHANGED:", len(changed))
print("ALREADY:", len(skipped_already))
print("NOT_FOUND:", len(not_found))
for x in not_found:
    print("  MISSING MARKER IN:", x)
