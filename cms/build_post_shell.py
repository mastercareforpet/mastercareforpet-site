import json
import pathlib
import re

root = pathlib.Path(r"D:/Projects_Hermes/mastercareforpet-site")
tt = (root / "tin-tuc.html").read_text(encoding="utf-8")

head_marker = '<div class="large-9 col medium-col-first">'
footer_marker = '<footer id="footer" class="footer-wrapper">'

pos_main = tt.find(head_marker)
pos_footer = tt.find(footer_marker)
assert pos_main != -1 and pos_footer != -1, "Missing markers in tin-tuc.html"

prefix_html = tt[: pos_main + len(head_marker)]
# Close main-content wrappers right before footer
suffix_html = "\n</div>\n</div>\n</div>\n</main>\n" + tt[pos_footer:]

ROOT_HTML_FILES = [p.name for p in sorted(root.glob("*.html"))]

def absolutize_paths(html: str) -> str:
    html = re.sub(r'(?<![a-zA-Z0-9_/:.-])(?:\./)?assets/', '/assets/', html)
    html = re.sub(r'href="(?:\./)?([a-z0-9-]+\.html(?:[?#][^"]*)?)"', r'href="/\1"', html)
    html = re.sub(r"href='(?:\./)?([a-z0-9-]+\.html(?:[?#][^']*)?)'", r"href='/\1'", html)
    html = re.sub(r"<title>.*?</title>", "<title>{{TITLE}} - MasterCare For Pet</title>", html, flags=re.S)
    html = re.sub(r'<link rel="canonical"[^>]*>', "", html)
    html = re.sub(r'<meta\s+name="description"[^>]*>', "", html, flags=re.I)
    html = re.sub(r'<meta\s+property="og:[^"]*"[^>]*>', "", html, flags=re.I)
    html = html.replace("</head>", '<link rel="canonical" href="{{CANONICAL}}" />\n{{META_SEO}}\n</head>')
    return html

prefix_html = absolutize_paths(prefix_html)
suffix_html = absolutize_paths(suffix_html)

# Add post article styling inside prefix_html </head>
post_style = (
    "<style>"
    ".mc-post-body img{max-width:100%;height:auto;border-radius:6px;margin:10px 0;}"
    ".mc-post-body h2,.mc-post-body h3{color:#1c3d5a;margin-top:20px;}"
    ".mc-post-back{display:inline-block;margin-bottom:14px;color:#1c3d5a;font-weight:600;text-decoration:none;}"
    "</style>\n</head>"
)
prefix_html = prefix_html.replace("</head>", post_style, 1)

out_path = root / "cms" / "src" / "post-shell.js"
js_code = (
    "// Auto-generated from tin-tuc.html by cms/build_post_shell.py\n"
    f"export const POST_SHELL_PREFIX = {json.dumps(prefix_html, ensure_ascii=False)};\n"
    f"export const POST_SHELL_SUFFIX = {json.dumps(suffix_html, ensure_ascii=False)};\n"
)
out_path.write_text(js_code, encoding="utf-8")
print(f"Wrote {out_path} (prefix={len(prefix_html)} chars, suffix={len(suffix_html)} chars)")
