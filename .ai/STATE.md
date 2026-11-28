# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Shopee Mall Product Catalog Sync (53 products + local images) (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `bdaa99b1`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Đồng bộ sản phẩm Shopee Mall)
- **Catalog Sync (`cms/sync_shopee_products.py`, `cms/shopee-products.json`):**
  - Nhập 55 mục từ Shopee Mall `shopee.vn/mastercareforpet#product_list`, lọc bỏ 2 mục `Thư Cảm Ơn` -> giữ **53 sản phẩm thật** chia 3 nhóm: `cham-soc` (`19`), `dinh-duong` (`22`), `phu-kien` (`12`).
  - Tải về **51 file ảnh gốc** (cho 53 sản phẩm) vào `assets/images/products/` (`loading="lazy"`).
  - Hiển thị **giá gốc niêm yết** (tính lại từ giá bán & % giảm, bỏ badge `-%` và bỏ `.old-price` gạch ngang), nút `Chi tiết` trỏ thẳng link Shopee từng sản phẩm (`target="_blank" rel="noopener"`), nút `Mua qua Zalo` giữ `btn-quick-order` mở `https://zalo.me/0776552555` + tracking `/api/track`.
  - **`shop.html`:** Hiển thị đủ **53 sản phẩm** theo 3 tab (`19` / `22` / `12`) và bỏ section lặp phía dưới.
  - **`index.html`:** Hiển thị **Top 12 sản phẩm bán chạy nhất** (`4` sản phẩm/nhóm) + nút `Xem tất cả 53 sản phẩm →` trỏ `shop.html`.
- **Search & Tabs (`assets/js/site-cta.js?v=20261128d`, `cms/src/post-shell.js`):**
  - Cập nhật `STATIC_SEARCH_ITEMS` với đủ 53 sản phẩm Shopee + tab filter `cham-soc` / `dinh-duong` / `phu-kien` trên `43/43` trang HTML.

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `bdaa99b1`)
- HTML tag balance: `index.html unclosed: []`, `shop.html unclosed: []`.
- Automated tests: `9/9` checks passed (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`) + `node --check assets/js/site-cta.js`.
- Browser live (`/?v=20261128d` & `/shop?v=20261128d`, `1280×800`): 12 card trang chủ + 53 card `/shop`, ảnh local HTTP 200 (0 lỗi ảnh), 0 badge giảm giá/gạch ngang, lọc tab hoạt động chuẩn, tìm kiếm `Cần Câu Mèo` hiển thị đúng sản phẩm `22.000₫`.

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Đổi mật khẩu`.
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
