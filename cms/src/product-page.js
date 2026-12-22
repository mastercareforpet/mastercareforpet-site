// SSR product detail renderer & shared HTML/product helpers
import { POST_SHELL_PREFIX, POST_SHELL_SUFFIX } from "./post-shell.js";

export const PRODUCT_CATEGORIES = {
  "sua-tam-nuoc-hoa": "Sữa tắm & Nước hoa",
  "ve-ran-tai-mat": "Ve rận & Tai Mắt",
  "hat-dinh-duong": "Hạt & Dinh dưỡng",
  "banh-thuong-say-kho": "Bánh thưởng & Sấy khô",
  "phu-kien": "Phụ kiện",
};

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ALLOWED_TAGS = new Set([
  "p", "br", "hr",
  "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li",
  "b", "strong", "i", "em", "u", "s",
  "blockquote", "pre", "code",
  "a", "img", "div", "span",
  "table", "thead", "tbody", "tr", "th", "td",
  "figure", "figcaption",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

function decodeBasicEntities(str) {
  return String(str || "")
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#(\d+);?/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&colon;/gi, ":")
    .replace(/&tab;/gi, "\t")
    .replace(/&newline;/gi, "\n")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function sanitizeUrl(rawUrl, { allowMailto = false, allowTel = false, allowHash = false } = {}) {
  const trimmed = String(rawUrl ?? "").trim();
  if (!trimmed) return "";
  // Decode entities and strip control characters / whitespace before checking scheme
  const normalized = decodeBasicEntities(trimmed).replace(/[\u0000-\u0020\u007f]+/g, "");
  if (!normalized) return "";
  if (allowHash && normalized.startsWith("#")) return trimmed;
  // Relative path (reject protocol-relative "//evil.com" and backslash tricks)
  if (normalized.startsWith("/") && !normalized.startsWith("//") && !normalized.startsWith("/\\")) {
    return trimmed;
  }
  const lower = normalized.toLowerCase();
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    return trimmed;
  }
  if (allowMailto && lower.startsWith("mailto:")) {
    return trimmed;
  }
  if (allowTel && lower.startsWith("tel:")) {
    return trimmed;
  }
  return "";
}

function parseAttributes(rawAttrs) {
  const attrs = [];
  // Treat leading "/" (e.g. <img/src=x/onerror=1>) as separator like HTML parsers do
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`\/]+)))?/g;
  let m;
  while ((m = attrRe.exec(rawAttrs)) !== null) {
    const name = m[1].toLowerCase();
    const val = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : "";
    attrs.push([name, val]);
  }
  return attrs;
}

export function sanitizeHtml(html) {
  let s = String(html ?? "");
  // 1. Strip dangerous container blocks completely (loop to defeat nested tags like <scr<script>ipt>)
  let prev;
  do {
    prev = s;
    s = s.replace(/<!--[\s\S]*?-->/g, "");
    s = s.replace(/<(script|style|iframe|object|embed|svg|math|form|textarea|title|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, "");
    s = s.replace(/<(script|style|iframe|object|embed|svg|math|form|link|meta|base|input|button|select|option)\b[^>]*>/gi, "");
  } while (s !== prev);

  // 1b. Demote embedded <h1> to <h2> so articles keep a single H1 title
  s = s.replace(/<(\/?)\s*h1\b([^>]*)>/gi, "<$1h2$2>");

  // 2. Allowlist-filter every remaining HTML tag and its attributes
  s = s.replace(/<(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)((?:[\s/][^>]*)?)>/g, (_, isClose, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (isClose) {
      return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
    }

    const parsed = parseAttributes(rawAttrs || "");
    const out = [];
    let hasBlankTarget = false;

    for (const [name, rawVal] of parsed) {
      if (name.startsWith("on") || name === "style") continue;
      const val = decodeBasicEntities(rawVal).trim();

      if (name === "class") {
        const cleanClass = val.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
        if (cleanClass) out.push(`class="${escapeHtml(cleanClass)}"`);
      } else if (tag === "a" && name === "href") {
        const safeHref = sanitizeUrl(val, { allowMailto: true, allowTel: true, allowHash: true });
        if (safeHref) out.push(`href="${escapeHtml(safeHref)}"`);
      } else if (tag === "a" && name === "target") {
        if (val === "_blank") {
          hasBlankTarget = true;
          out.push('target="_blank"');
        }
      } else if (tag === "a" && name === "title") {
        if (val) out.push(`title="${escapeHtml(val.slice(0, 200))}"`);
      } else if (tag === "img" && name === "src") {
        const safeSrc = sanitizeUrl(val);
        if (safeSrc) out.push(`src="${escapeHtml(safeSrc)}"`);
      } else if (tag === "img" && (name === "alt" || name === "title")) {
        out.push(`${name}="${escapeHtml(val.slice(0, 240))}"`);
      } else if (tag === "img" && (name === "width" || name === "height")) {
        if (/^\d{1,4}$/.test(val)) out.push(`${name}="${val}"`);
      } else if (tag === "img" && name === "loading") {
        if (val === "lazy" || val === "eager") out.push(`loading="${val}"`);
      } else if (tag === "img" && name === "decoding") {
        if (val === "async" || val === "sync") out.push(`decoding="${val}"`);
      } else if ((tag === "td" || tag === "th") && (name === "colspan" || name === "rowspan")) {
        if (/^\d{1,2}$/.test(val)) out.push(`${name}="${val}"`);
      }
    }

    if (tag === "a" && hasBlankTarget) {
      out.push('rel="noopener noreferrer"');
    }

    const attrStr = out.length ? " " + out.join(" ") : "";
    return `<${tag}${attrStr}>`;
  });

  return s;
}

export function formatVnd(priceInt) {
  const n = Math.max(0, Math.round(Number(priceInt) || 0));
  if (!n) return "Liên hệ";
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "₫";
}

export function normalizeProductImg(url) {
  const u = String(url || "").trim();
  if (!u) return "/assets/images/banner-website-2.jpg";
  const candidate = u.startsWith("http://") || u.startsWith("https://") || u.startsWith("/") ? u : "/" + u;
  return sanitizeUrl(candidate) || "/assets/images/banner-website-2.jpg";
}

function renderRelatedCard(item) {
  const tEsc = escapeHtml(item.title);
  const hrefEsc = escapeHtml(`/san-pham/${item.slug}.html`);
  const pEsc = escapeHtml(formatVnd(item.price_int));
  const imgSrc = escapeHtml(normalizeProductImg(item.image_url));
  const imgAttr = escapeHtml(normalizeProductImg(item.image_url).replace(/^\//, ""));

  return `        <div class="col large-3 medium-6 small-6 col-product" style="padding: 10px;">
            <div class="col-inner">
                <div class="product-small box has-hover box-normal box-text-bottom" style="background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 3px 12px rgba(0,0,0,0.08); transition:transform 0.3s ease, box-shadow 0.3s ease;">
                    <div class="box-image" style="position:relative; overflow:hidden;">
                        <a href="${hrefEsc}" title="${tEsc}" style="display:block;">
                            <img src="${imgSrc}" alt="${tEsc}" loading="lazy" decoding="async" style="width:100%; aspect-ratio:1/1; object-fit:cover; display:block; transition:transform 0.4s ease;" class="product-card-img" />
                        </a>
                    </div>
                    <div class="box-text text-center" style="padding:15px 12px;">
                        <div class="title-wrapper" style="min-height:44px; margin-bottom:8px;">
                            <a href="${hrefEsc}" style="color:#222; font-weight:600; font-size:14px; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; text-decoration:none;">
                                ${tEsc}
                            </a>
                        </div>
                        <div class="price-wrapper" style="margin-bottom:12px;">
                            <span class="price" style="color:#d32f2f; font-weight:700; font-size:16px;">${pEsc}</span>
                        </div>
                        <div class="product-buttons" style="display:flex; gap:6px; justify-content:center;">
                            <a href="${hrefEsc}" class="button primary is-small" style="background:#1c3d5a; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; text-decoration:none; display:inline-block;">Chi tiết</a>
                            <button type="button" class="button secondary is-small btn-quick-order" data-name="${tEsc}" data-price="${pEsc}" data-img="${imgAttr}" style="background:#0068ff; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; border:none; cursor:pointer;" title="Đặt mua nhanh qua Zalo 0776552555">Mua qua Zalo</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

function getProductShellParts() {
  const mainIdx = POST_SHELL_PREFIX.indexOf('<main id="main"');
  const headShell = mainIdx !== -1 ? POST_SHELL_PREFIX.slice(0, mainIdx) : POST_SHELL_PREFIX;
  const footerIdx = POST_SHELL_SUFFIX.indexOf('<footer id="footer"');
  const footerShell = footerIdx !== -1 ? POST_SHELL_SUFFIX.slice(footerIdx) : POST_SHELL_SUFFIX;
  return { headShell, footerShell };
}

export function productPage(product, relatedProducts, origin, isHiddenPreview = false, catMap = null) {
  const { headShell, footerShell } = getProductShellParts();
  const effectiveCats = catMap && typeof catMap === "object" ? catMap : PRODUCT_CATEGORIES;
  const rawCat = String(product.category || "").trim();
  const catSlug = effectiveCats[rawCat] || PRODUCT_CATEGORIES[rawCat] ? rawCat : "phu-kien";
  const catLabel = effectiveCats[catSlug] || PRODUCT_CATEGORIES[catSlug] || rawCat || "Sản phẩm";
  const priceText = formatVnd(product.price_int);
  const seoTitle = (product.seo_title || "").trim() || product.title;
  const metaDesc =
    (product.meta_description || "").trim() ||
    `${product.title} - Giá niêm yết ${priceText}. Hàng chính hãng MasterCare For Pet, đặt mua nhanh qua Zalo 0776552555.`;

  const safeTitle = escapeHtml(product.title);
  const safeSeoTitle = escapeHtml(seoTitle);
  const safeCat = escapeHtml(catLabel);
  const safePrice = escapeHtml(priceText);
  const imgSrc = normalizeProductImg(product.image_url);
  const safeImgSrc = escapeHtml(imgSrc);
  const safeImgAttr = escapeHtml(imgSrc.replace(/^\//, ""));
  const canonical = `${origin}/san-pham/${product.slug}.html`;
  const safeCanonical = escapeHtml(canonical);
  const absImg = imgSrc.startsWith("http") ? imgSrc : `${origin}${imgSrc}`;
  const safeMetaDesc = escapeHtml(metaDesc);

  const ldProduct = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    image: [absImg],
    description: metaDesc,
    brand: { "@type": "Brand", name: product.brand || "MasterCare For Pet" },
    offers: {
      "@type": "Offer",
      url: canonical,
      priceCurrency: "VND",
      price: Number(product.price_int) || 0,
      availability: product.status === "active" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  const ldBreadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: "Sản phẩm", item: `${origin}/shop.html` },
      { "@type": "ListItem", position: 3, name: catLabel, item: `${origin}/shop.html?cat=${catSlug}` },
      { "@type": "ListItem", position: 4, name: product.title, item: canonical },
    ],
  };

  const metaSeoHtml = [
    `<meta name="description" content="${safeMetaDesc}" />`,
    `<meta property="og:type" content="product" />`,
    `<meta property="og:title" content="${safeSeoTitle} - MasterCare For Pet" />`,
    `<meta property="og:description" content="${safeMetaDesc}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
    `<meta property="og:image" content="${escapeHtml(absImg)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    isHiddenPreview ? '<meta name="robots" content="noindex,nofollow" />' : "",
    `<script type="application/ld+json">${JSON.stringify(ldProduct).replace(/</g, "\\u003c")}</script>`,
    `<script type="application/ld+json">${JSON.stringify(ldBreadcrumb).replace(/</g, "\\u003c")}</script>`,
  ]
    .filter(Boolean)
    .join("\n");

  const head = headShell
    .replace(/\{\{TITLE\}\}/g, safeSeoTitle)
    .replace(/\{\{CANONICAL\}\}/g, safeCanonical)
    .replace(/\{\{META_SEO\}\}/g, metaSeoHtml);

  const hiddenBanner = isHiddenPreview
    ? '<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:10px 14px;border-radius:8px;font-size:13px;font-weight:bold;margin-bottom:16px;">SẢN PHẨM ĐANG ẨN &mdash; Chỉ nhân viên/admin đã đăng nhập mới xem được trang này.</div>'
    : "";

  const descHtml = sanitizeHtml(product.description_html || "");
  const relatedCards = (relatedProducts || []).map(renderRelatedCard).join("\n");
  const relatedBlock = relatedCards
    ? `    <div style="margin-top:36px;">
        <h2 style="font-size:20px; font-weight:800; color:#1c3d5a; text-transform:uppercase; margin-bottom:14px;">SẢN PHẨM CÙNG NHÓM ${safeCat.toUpperCase()}</h2>
        <div class="row row-small align-equal" style="margin:0 -10px;">
${relatedCards}
        </div>
    </div>`
    : "";

  const mainHtml = `<main id="main" class="">
<div class="mc-pd-wrap">
    ${hiddenBanner}
    <nav class="mc-pd-breadcrumb" aria-label="Breadcrumb">
        <a href="/index.html">Trang chủ</a>
        <span>/</span>
        <a href="/shop.html">Sản phẩm</a>
        <span>/</span>
        <a href="/shop.html?cat=${catSlug}">${safeCat}</a>
        <span>/</span>
        <span>${safeTitle}</span>
    </nav>

    <div class="mc-pd-hero">
        <div class="mc-pd-imgbox">
            <img src="${safeImgSrc}" alt="${safeTitle}" />
        </div>
        <div>
            <a class="mc-pd-cat-pill" href="/shop.html?cat=${catSlug}">${safeCat}</a>
            <h1 class="mc-pd-title">${safeTitle}</h1>
            <div class="mc-pd-price">${safePrice}</div>

            <table class="mc-pd-specs">
                <tbody>
                    <tr><th>Thương hiệu</th><td>${escapeHtml(product.brand || "MasterCare For Pet")}</td></tr>
                    <tr><th>Nhóm sản phẩm</th><td>${safeCat}</td></tr>
                    <tr><th>Quy cách</th><td>${escapeHtml(product.pack || "Tiêu chuẩn chính hãng")}</td></tr>
                    <tr><th>Đối tượng</th><td>${escapeHtml(product.pet || "Chó & Mèo")}</td></tr>
                    <tr><th>Tình trạng</th><td>${escapeHtml(product.origin || "Chính hãng — Giao hàng toàn quốc")}</td></tr>
                </tbody>
            </table>

            <div class="mc-pd-actions">
                <button type="button" class="button secondary btn-quick-order" data-name="${safeTitle}" data-price="${safePrice}" data-img="${safeImgAttr}">Đặt mua qua Zalo (0776552555)</button>
                <a href="tel:0776552555" class="mc-pd-call-btn">Gọi tư vấn: 0776552555</a>
            </div>

            <div class="mc-pd-trust">
                ✓ Cam kết sản phẩm chính hãng MasterCare For Pet.<br />
                ✓ Tư vấn chọn đúng sản phẩm phù hợp thể trạng thú cưng qua Zalo <strong>0776552555</strong>.
            </div>
        </div>
    </div>

    ${descHtml}

    ${relatedBlock}
</div>
</main>
`;

  return head + mainHtml + footerShell;
}
