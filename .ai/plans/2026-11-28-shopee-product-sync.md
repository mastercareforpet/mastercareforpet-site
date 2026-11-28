# Shopee Mall 5-Category Grouping, Full Descriptions & Dedicated Product Pages Plan

- **Date:** 2026-11-28
- **Phase 2 Approved Decisions (from /brainstorming clarify):**
  1. **5 Product Groups** (on both Navbar `Sản phẩm v` / Mobile Drawer AND `shop.html` / `index.html` filter tabs):
     - `sua-tam-nuoc-hoa` — Sữa tắm & Nước hoa
     - `ve-ran-tai-mat` — Ve rận & Tai Mắt (bao gồm chăm sóc sức khỏe, lau sàn diệt giun, khử mùi)
     - `hat-dinh-duong` — Hạt & Dinh dưỡng (hạt, dầu cá hồi, viên canxi)
     - `banh-thuong-say-kho` — Bánh thưởng & Sấy khô (thịt/gan/trứng sấy khô, snack, xương gặm)
     - `phu-kien` — Phụ kiện (khăn tắm, lược, găng tay, bàn chải, kềm cắt móng, cần câu, túi hốt phân)
  2. **Description Source:** Fetch authentic Shopee descriptions, attributes, gallery images, variants, and exact `price_before_discount` for all 53 items via authenticated Zen Browser Console (`shopee-product-details.json`).
  3. **53 Dedicated Static Product Pages:** Generate `san-pham/<slug>.html` for all 53 products (using clean site header/footer shell, image gallery, real Shopee original list price, full parsed description & attributes table, related products in same group, SEO metadata + sitemap update).
  4. **Zero External Shopee Links:** Remove all `https://shopee.vn/...` links on all 53 product cards and `san-pham/<slug>.html` pages; clicking product card / `Chi tiết` opens `san-pham/<slug>.html`, and ordering uses **Mua qua Zalo `0776552555`** only.

## Execution Checklist
- [ ] Receive `C:\Users\thien\Downloads\shopee-product-details.json` from user's Zen Browser export.
- [ ] Classify 53 products cleanly into the 5 groups and verify 0 missing descriptions.
- [ ] Extend `cms/sync_shopee_products.py` to download gallery images (optional/extra), generate all 53 `san-pham/<slug>.html` pages, update Header `Sản phẩm v` dropdown + mobile drawer across all HTML files + `cms/src/post-shell.js`, update `index.html` & `shop.html` 5-tab grids + remove Shopee links, update `site-cta.js` (`STATIC_SEARCH_ITEMS` + `tabGroups` + `?cat=` query auto-filter).
- [ ] Update `tests/test_site_integrity.py` & `cms/src/seo-routes.js` (`sitemap.xml` includes `san-pham/*.html`).
- [ ] Deploy, browser-verify menu dropdown, 5 category filters, and product detail pages, then sync `.ai/STATE.md`, `.ai/MAP.html`, and checkpoints.
