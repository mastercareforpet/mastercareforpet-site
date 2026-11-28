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

const POST_SLUGS = [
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

  // Block legacy WordPress attack/probe endpoints cleanly
  if (
    lower === "/wp-login.php" ||
    lower === "/xmlrpc.php" ||
    lower.startsWith("/wp-admin") ||
    lower.startsWith("/wp-json")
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
    for (const s of POST_SLUGS) urls.push(`/posts/${s}.html`);
    for (const s of PRODUCT_SLUGS) urls.push(`/san-pham/${s}.html`);
    try {
      const rows = await env.DB.prepare("SELECT slug, updated_at FROM posts WHERE status = 'published' ORDER BY created_at DESC LIMIT 500").all();
      for (const r of rows.results || []) {
        urls.push(`/bai-viet/${r.slug}`);
      }
    } catch (_) {}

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
