# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Plan B + LadiPage Leads + Integrity Suite (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `38baecef`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Phương án B: Brand/SEO + Zalo/Shopee + CMS D1/R2)
- **Phase 1 — Dọn tàn dư hack & CTA Zalo/Shopee thật:**
  - Gỡ `tr#user-52,tr#user_52{display:none!important}` và thẻ Google Ads lạ `AW-16763836858` khỏi `43/43` file HTML (`cms/patch_clean_hacker_tags.py`).
  - Gỡ `#quick-order-modal` giả (kể cả bản trùng ở `index.html`, `dai-ly.html`), `handleQuickOrder(e)`, và `flatsome-live-search.js` gọi `./wp-admin/admin-ajax.php` 404 (`cms/patch_zalo_shopee_cta.py`).
  - Đổi `24` nút ở `index.html` + `24` nút ở `shop.html` thành **`Mua qua Zalo`**; sửa link lỗi `zalo.me/https://zalo.me/0793976525` ở `dai-ly.html`.
  - Tạo [assets/js/site-cta.js](file:///d:/Projects_Hermes/mastercareforpet-site/assets/js/site-cta.js) gắn trên `43/43` file: bấm `Mua qua Zalo` copy tên+giá SP, hiện toast, gửi `sendBeacon('/api/track')`, mở `https://zalo.me/0776552555`; bấm Shopee cũng ghi tracking; tìm kiếm mọi trang dùng modal chung; form `ladi-form` (`dai-ly.html`, `xit-ve-ran.html`) gửi lead thật về `/api/leads` thay vì redirect hỏng sang `tuitienpet.com`.
- **Phase 2 — CMS Worker, Leads D1 & Kết nối 25 bài viết:**
  - `cms/schema.sql`: thêm bảng `media`, `cta_clicks`, `leads` (6 bảng tổng cộng trên D1 `mastercareforpet-cms`).
  - `cms/src/index.js` + `cms/src/post-shell.js`: sửa bài (`GET/PUT /api/posts/:id`), upload ảnh (`POST /api/upload`, `GET /media/*`, R2-first + D1 WebP fallback), thống kê click (`POST /api/track`, `GET /api/stats`), quản lý khách đăng ký (`POST/GET /api/leads`, `POST /api/leads/:id/toggle`), chống XSS, Header/Footer Flatsome cho `/bai-viet/:slug`.
  - Nối đủ `25` bài tĩnh `posts/*.html` vào `tin-tuc.html` (25), `kien-thuc-ve-thu-cung.html` (11), `bi-quyet-cham-soc.html` (14) + sửa 404 `logoSaleNoti.png` -> `logoSaleNoti_1.png` trên `43/43` file (`cms/patch_fix_logos_and_leads.py`).
- **Phase 3 — SEO & Cut-over:**
  - `cms/src/seo-routes.js` + `cms/wrangler.toml`: `301` redirect URL WP cũ, `410` `/wp-admin*`/`/wp-login.php`, `/sitemap.xml` & `/robots.txt` động theo `url.origin`, chuẩn hóa `canonical` & `og:url` trên `43/43` file.
  - Thêm bộ test tự động `tests/test_site_integrity.py` (5 test HTML/asset/orphan/canonical) + `tests/test_checkpoint_integrity.py` (4 test).

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `38baecef`)
- `9/9` checks passed (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`) + `node --check` pass cho `site-cta.js` & `cms/src/*.js`.
- Live: `/assets/images/logoSaleNoti_1.png` -> `200`, `/api/leads` POST rỗng -> `400` & GET chưa login -> `401`, `/dai-ly?v=planb3` -> `200` (`bad_logo=False`, `site-cta=True`).
- Live (Version `1e98bf6b` trước đó, giữ nguyên route): `/benh-parvo-o-cho/` -> `301`, `/cua-hang` -> `301`, `/wp-admin/` -> `410`, `/sitemap.xml` -> `200` (43 `<url>`), `/?v=planb2` / `/shop?v=planb2` / `/tin-tuc?v=planb2` -> `200`, `0` từ khóa hack/modal.
- `wrangler r2 bucket list` báo `Authentication error [code: 10000]` (token `.env.cf` thiếu quyền R2 / chưa bật R2) -> đang dùng D1 `media` fallback.

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Doi mat khau`.
- *(Tùy chọn)* Bật R2 trên Cloudflare Dashboard + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
