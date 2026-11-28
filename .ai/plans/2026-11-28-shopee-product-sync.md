# Shopee Mall Product Catalog Sync Plan

- **Date:** 2026-11-28
- **Source:** `.ai/scratch/shopee-products.json` (55 items extracted from authenticated Zen Browser session on `https://shopee.vn/mastercareforpet#product_list`)
- **Approved Decisions:**
  1. Exclude 2 `Thư Cảm Ơn` gift listings → keep **53 real products**.
  2. `shop.html`: render all **53 products** under 3 category sections; `index.html`: render **top 12 bestselling products** (plus `"Xem tất cả 53 sản phẩm"` CTA linking to `shop.html`).
  3. Replace old 3 categories (`thuc-an-tuoi`, `thuc-an-say-kho`, `my-pham`) with 3 Shopee categories (`cham-soc`, `dinh-duong`, `phu-kien`) plus `tat-ca`.
  4. Pricing & badge display per user direction (`"không hiện giảm, chỉ hiện giá gốc"`): hide `-XX%` discount badge and dual sale/struck-through pricing; display single clean price.

## Steps
1. Inspect exact HTML block boundaries in `index.html` and `shop.html` (`#text-2798689330` / `.row_xemthem` / tabs).
2. Download and deduplicate product images into `assets/images/products/`.
3. Build `cms/sync_shopee_products.py` to generate product grids, update `index.html` and `shop.html`, update `STATIC_SEARCH_ITEMS` & `tabGroups` in `assets/js/site-cta.js`, bump `?v=` cache-busters across all 43 HTML files, and rebuild `cms/src/post-shell.js`.
4. Verify JS syntax, HTML tag balance, all 9 automated tests, deploy to Cloudflare Workers (`mastercareforpet-site`), and visually verify live `/` and `/shop` in the browser subagent.
5. Update `.ai/STATE.md` and `.ai/MAP.html`, run `codegraph sync .` and `scripts/generate_checkpoint.py`, commit cleanly.
