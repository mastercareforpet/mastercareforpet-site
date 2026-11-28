import pathlib
import re

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
targets = sorted(list(root.glob("*.html")) + list((root / "posts").glob("*.html")))

PAT_USER52 = re.compile(r"\s*tr#user-52,tr#user_52\{display:none!important\}\s*\n?")
PAT_AW = re.compile(
    r"\s*<!-- Google tag \(gtag\.js\) -->\s*<script>\s*window\.dataLayer\s*=\s*window\.dataLayer\s*\|\|\s*\[\];\s*"
    r"function gtag\(\)\{dataLayer\.push\(arguments\);\}\s*gtag\('js',\s*new Date\(\)\);\s*"
    r"gtag\('config',\s*'AW-16763836858'\);\s*</script>\s*",
    re.S,
)

changed = 0
for f in targets:
    orig = f.read_text(encoding="utf-8", errors="ignore")
    text = PAT_USER52.sub("\n", orig)
    text = PAT_AW.sub("\n", text)
    if text != orig:
        f.write_text(text, encoding="utf-8")
        changed += 1

print(f"Cleaned hacker CSS/AW tag in {changed}/{len(targets)} files")
for kw in ("user-52", "user_52", "AW-16763836858"):
    rem = [str(f) for f in targets if kw in f.read_text(encoding="utf-8", errors="ignore")]
    print(f"  Remaining '{kw}': {len(rem)}")
