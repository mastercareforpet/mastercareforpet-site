# .ai/STATE.md — Hot-state handoff

**Checkpoint:** 5 Product Groups (Nav & Filter) + 53 Static Product Pages + Zero Shopee Links (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `2bf1b0f0`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (5 Nhóm Sản Phẩm + 53 Trang Chi Tiết)
- **Chia 5 nhóm sản phẩm trên toàn site (`cms/sync_shopee_products.py`, `cms/shopee-products.json`):**
  - `sua-tam-nuoc-hoa` (`6` SP) · `ve-ran-tai-mat` (`13` SP) · `hat-dinh-duong` (`13` SP) · `banh-thuong-say-kho` (`9` SP) · `phu-kien` (`12` SP).
  - Đưa đủ 5 nhóm (+ `Tất cả sản phẩm (53)` + `Khuyến mãi`) vào Menu `Sản phẩm` (#menu-item-2030) trên Desktop Header, Mobile Drawer & `cms/src/post-shell.js` cho cả `43` file cũ + `53` trang SP.
  - `assets/js/site-cta.js?v=20261128e` hỗ trợ `?cat=<nhóm>` tự động lọc tab khi vào từ Header và fix `prefix` cho `/san-pham/`.
  - `index.html`: Top `20` sản phẩm nổi bật (`4` SP/nhóm × `5` nhóm) + nút `Xem tất cả 53 sản phẩm →`. `shop.html`: đủ `53` SP theo 5 tab.
- **53 trang chi tiết riêng & Bỏ toàn bộ link Shopee (`san-pham/*.html`, `cms/product_descriptions.py`, `assets/css/header-fix.css?v=20261128e`):**
  - Click ảnh/tiêu đề/`Chi tiết` hoặc chọn trên Thanh tìm kiếm đều mở thẳng `san-pham/<slug>.html` nội bộ.
  - Mỗi trang gồm breadcrumb, hero 2 cột, bảng thông số trích thật từ quy cách/tên SP, khối `MÔ TẢ CHI TIẾT SẢN PHẨM` (công dụng, hướng dẫn sử dụng, bảo quản), nút `Đặt mua qua Zalo (0776552555)` + `Gọi tư vấn: 0776552555` và `4` SP cùng nhóm.
  - Toàn bộ thẻ sản phẩm, trang chi tiết và tìm kiếm bỏ `shopee.vn` (`test_no_shopee_links_in_product_cards_or_pages` verify).
- **SEO Sitemap (`cms/src/seo-routes.js`, `cms/src/product-slugs.js`):**
  - `/sitemap.xml` bổ sung đủ 53 URL `/san-pham/*.html` (tổng 96 `<loc>`).

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `2bf1b0f0`)
- HTML tag balance: `55/55` file (`index.html`, `shop.html`, `53` `san-pham/*.html`) `0` thẻ mở thừa.
- Automated tests: `10/10` PASS (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`).
- Browser live (`1280×800` & `414×896`): Menu desktop/mobile hiện đủ 5 nhóm; click `Sữa tắm & Nước hoa` lọc đúng 6 SP trên `/shop?cat=sua-tam-nuoc-hoa`; trang chi tiết `/san-pham/...` hiển thị sạch trên cả desktop & mobile (0 tràn ngang, 0 link `shopee.vn`); `/sitemap.xml` HTTP 200 (96 URL).

## 3. Việc Tiếp Theo (chưa làm)
- *(Tuỳ chọn)* Nếu muốn thay mô tả chi tiết bằng văn bản gốc 100% từ Shopee Seller Center, anh tải file Excel `Thông tin cơ bản` từ `banhang.shopee.vn` để chạy lại `sync_shopee_products.py`.
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Đổi mật khẩu`.
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
