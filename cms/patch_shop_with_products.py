import pathlib

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
shop_path = root / "shop.html"
text = shop_path.read_text(encoding="utf-8")

start_marker = '<article id="post-3521"'
start = text.find(start_marker)
end_marker = "</article>"
end = text.find(end_marker, start) + len(end_marker)

old_article = text[start:end]
print("old article length:", len(old_article))

product_block = (root / "cms" / "_extracted_product_block.html").read_text(encoding="utf-8")

new_text = text[:start] + product_block + text[end:]
shop_path.write_text(new_text, encoding="utf-8")
print("WRITTEN. new size:", len(new_text), "old size:", len(text))
