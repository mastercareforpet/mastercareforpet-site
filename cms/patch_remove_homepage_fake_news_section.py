import re, pathlib

f = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site/index.html")
text = f.read_text(encoding="utf-8")

# Section "TIN TUC MOI" tren trang chu: 3 the bai viet GIA (hack, cung noi dung
# spam da xoa khoi widget sidebar) + nut "Xem them san pham". Xoa nguyen section.
PATTERN = re.compile(
    r'\t<section class="section" id="section_937826189">.*?\n\t</section>\n',
    re.DOTALL,
)

m = PATTERN.search(text)
print("match found:", bool(m))
if m:
    print("matched length:", len(m.group(0)))
    print("--- context before (60 chars) ---")
    print(repr(text[m.start()-60:m.start()]))
    print("--- context after (60 chars) ---")
    print(repr(text[m.end():m.end()+60]))
    new_text = text[:m.start()] + text[m.end():]
    f.write_text(new_text, encoding="utf-8")
    print("WRITTEN. new size:", len(new_text), "old size:", len(text))
else:
    print("NO MATCH - file not modified")
