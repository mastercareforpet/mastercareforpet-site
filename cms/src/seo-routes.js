import { PRODUCT_SLUGS } from "./product-slugs.js";

const ROOT_SLUGS = [
  "bi-quyet-cham-soc",
  "chinh-sach-bao-mat",
  "chinh-sach-doi-tra",
  "chinh-sach-giao-hang",
  "chinh-sach-thanh-toan",
  "dai-ly-mastercare",
  "dai-ly",
  "dieu-khoan",
  "gioi-thieu",
  "khuyen-mai",
  "kien-thuc-ve-thu-cung",
  "lien-he",
  "shop",
  "sua-tam-cho",
  "tin-tuc",
  "tui-tien-pet",
  "xit-ve-ran",
];

export const POST_SLUGS = [
  "benh-parvo-o-cho",
  "cach-cap-cuu-cho-meo",
  "cach-cham-soc-cho-con-khoe-manh",
  "cach-cham-soc-cho-poodle-khoe-manh",
  "cach-day-meo-di-ve-sinh-dung-cho-don-gian",
  "cach-giup-cho-meo-song-hoa-thuan",
  "cach-khu-mui-hoi-cho-meo",
  "cach-lam-pate-cho-meo",
  "cach-tam-cho-cho-luon-sach-se",
  "cach-tri-rung-long-cho-hieu-qua-nhanh",
  "cach-tri-ve-cho-don-gian-tan-goc",
  "cham-soc-cho-sau-triet-san",
  "cho-bi-ung-thu",
  "cho-cho-an-dung-cach",
  "cho-di-ngoai-ra-mau",
  "dau-hieu-nhan-biet-meo-mang-thai",
  "hat-cho-cho-tot-nhat-hien-nay",
  "huong-dan-su-dung-pate-va-hat-mastercare-for-pet",
  "meo-bi-ran-tai",
  "meo-bi-tieu-chay",
  "sua-tam-cho-cho",
  "suy-than-o-cho",
  "tam-cho-meo-bang-sua-tam-nguoi-duoc-khong",
  "thuc-an-cho-cho-poodle",
  "thuc-an-cho-meo",
];

const REDIRECT_MAP = new Map();
for (const slug of ROOT_SLUGS) {
  REDIRECT_MAP.set(`/${slug}`, `/${slug}.html`);
}
for (const slug of POST_SLUGS) {
  REDIRECT_MAP.set(`/${slug}`, `/posts/${slug}.html`);
}
REDIRECT_MAP.set("/index", "/");
REDIRECT_MAP.set("/trang-chu", "/");
REDIRECT_MAP.set("/cua-hang", "/shop.html");
REDIRECT_MAP.set("/san-pham", "/shop.html");
REDIRECT_MAP.set("/tin-tuc/kien-thuc-ve-thu-cung", "/kien-thuc-ve-thu-cung.html");
REDIRECT_MAP.set("/tin-tuc/bi-quyet-cham-soc", "/bi-quyet-cham-soc.html");
REDIRECT_MAP.set("/wp-sitemap.xml", "/sitemap.xml");

function xmlEscape(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function handleSeoAndRedirects(path, url, env) {
  const lower = path.toLowerCase();

  // Block legacy WordPress attack/probe & secret-file endpoints cleanly
  if (
    lower === "/wp-login.php" ||
    lower === "/xmlrpc.php" ||
    lower === "/wp-config.php" ||
    lower.startsWith("/wp-admin") ||
    lower.startsWith("/wp-json") ||
    lower.startsWith("/wp-includes") ||
    lower.startsWith("/wp-content") ||
    lower.startsWith("/.env") ||
    lower.startsWith("/.git") ||
    lower.endsWith(".php")
  ) {
    return new Response("Gone", { status: 410 });
  }

  // Normalize trailing slash for redirect lookup (except "/")
  const normalized = lower.length > 1 && lower.endsWith("/") ? lower.slice(0, -1) : lower;
  const target = REDIRECT_MAP.get(normalized);
  if (target) {
    return Response.redirect(url.origin + target + url.search, 301);
  }

  if (path === "/robots.txt") {
    const body =
      "User-agent: *\nAllow: /\nDisallow: /quan-tri\nDisallow: /api/\n\n" +
      `Sitemap: ${url.origin}/sitemap.xml\n`;
    return new Response(body, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
    });
  }

  if (path === "/sitemap.xml") {
    const urls = ["/"];
    for (const s of ROOT_SLUGS) urls.push(`/${s}.html`);
    const legacyPostSet = new Set(POST_SLUGS);
    let addedProductsFromDb = false;
    try {
      const pRows = await env.DB.prepare(
        "SELECT slug FROM products WHERE status = 'active' ORDER BY sort_order ASC, id ASC LIMIT 500"
      ).all();
      if (pRows.results && pRows.results.length > 0) {
        for (const p of pRows.results) {
          urls.push(`/san-pham/${p.slug}.html`);
        }
        addedProductsFromDb = true;
      }
    } catch (_) {}
    if (!addedProductsFromDb) {
      for (const s of PRODUCT_SLUGS) urls.push(`/san-pham/${s}.html`);
    }
    let addedPostsFromDb = false;
    try {
      const rows = await env.DB.prepare("SELECT slug, updated_at FROM posts WHERE status = 'published' ORDER BY created_at DESC LIMIT 500").all();
      if (rows.results && rows.results.length > 0) {
        for (const r of rows.results) {
          urls.push(legacyPostSet.has(r.slug) ? `/posts/${r.slug}.html` : `/bai-viet/${r.slug}`);
        }
        addedPostsFromDb = true;
      }
    } catch (_) {}
    if (!addedPostsFromDb) {
      for (const s of POST_SLUGS) urls.push(`/posts/${s}.html`);
    }

    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map((u) => `  <url><loc>${xmlEscape(url.origin + u)}</loc></url>`).join("\n") +
      "\n</urlset>\n";

    return new Response(xml, {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=1800" },
    });
  }

  return null;
}
