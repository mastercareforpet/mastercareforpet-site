# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Plan B Phase 1-3 deployed (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `1e98bf6b`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Phương án B: Brand/SEO + Zalo/Shopee + CMS D1/R2)
- **Phase 1 — Dọn tàn dư hack & CTA Zalo/Shopee thật:**
  - Gỡ `tr#user-52,tr#user_52{display:none!important}` và thẻ Google Ads lạ `AW-16763836858` khỏi cả `43/43` file HTML (`cms/patch_clean_hacker_tags.py`).
  - Gỡ toàn bộ `#quick-order-modal` giả (kể cả bản trùng ở `index.html`, `dai-ly.html`), gỡ `handleQuickOrder(e)` và `flatsome-live-search.js` gọi `./wp-admin/admin-ajax.php` 404 (`cms/patch_zalo_shopee_cta.py`).
  - Sửa `24` nút trên `index.html` + `24` nút trên `shop.html` thành **`Mua qua Zalo`**; sửa link lỗi `zalo.me/https://zalo.me/0793976525` ở `dai-ly.html`.
  - Tạo [assets/js/site-cta.js](file:///d:/Projects_Hermes/mastercareforpet-site/assets/js/site-cta.js) gắn trên `43/43` file: bấm `Mua qua Zalo` tự copy tên+giá SP, hiện toast, gửi `sendBeacon('/api/track')`, mở `https://zalo.me/0776552555`; bấm Shopee cũng ghi tracking; form tìm kiếm mọi trang mở modal tìm kiếm chung (12 SP + 25 bài + `/api/posts`).
- **Phase 2 — Nâng cấp CMS Worker & kết nối bài viết:**
  - `cms/schema.sql`: thêm bảng `media` (fallback D1 khi R2 chưa bật) và `cta_clicks` (`zalo`/`shopee`), đã chạy remote migration lên D1 `mastercareforpet-cms` (5 bảng).
  - `cms/src/index.js` + `cms/src/post-shell.js` (`cms/build_post_shell.py`): thêm sửa bài (`GET/PUT /api/posts/:id`), upload ảnh (`POST /api/upload`, `GET /media/*`, R2-first + D1 fallback, client nén `<canvas>` WebP), chống XSS (`escapeHtml`/`sanitizeHtml`), thống kê click (`POST /api/track`, `GET /api/stats`), và dùng chung Header/Footer Flatsome cho `/bai-viet/:slug`.
  - Nối đủ `25` bài viết tĩnh `posts/*.html` vào `tin-tuc.html` (25), `kien-thuc-ve-thu-cung.html` (11), `bi-quyet-cham-soc.html` (14) kèm block `/api/posts` (`cms/patch_seo_and_posts_hub.py`).
- **Phase 3 — SEO & Cut-over:**
  - `cms/src/seo-routes.js` + `cms/wrangler.toml` (`run_worker_first = ["/sitemap.xml", "/robots.txt"]`): `301` redirect cho URL WordPress cũ (`/<slug>/` -> `/posts/<slug>.html`, `/cua-hang` -> `/shop.html`, ...), `410 Gone` cho `/wp-admin*`, `/wp-login.php`, `/xmlrpc.php`, `/wp-json*`, và `/sitemap.xml` + `/robots.txt` động theo `url.origin`.
  - Chuẩn hóa `<link rel="canonical">` & `og:url` trên `43/43` file HTML.

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `1e98bf6b`)
- `/benh-parvo-o-cho/` -> `HTTP 301` -> `/posts/benh-parvo-o-cho.html`; `/cua-hang` -> `HTTP 301` -> `/shop.html`; `/wp-admin/` & `/wp-login.php` -> `HTTP 410`.
- `/sitemap.xml` -> `HTTP 200` (43 `<url>` dùng `https://main.mastercareforpet.com/`); `/robots.txt` -> `HTTP 200`.
- `/?v=planb2`, `/shop?v=planb2`, `/tin-tuc?v=planb2`, `/kien-thuc-ve-thu-cung?v=planb2`, `/bi-quyet-cham-soc?v=planb2`, `/posts/benh-parvo-o-cho?v=planb2` -> `HTTP 200`, `0` match `AW-16763836858`/`user-52`/`quick-order-modal`/`admin-ajax.php`, `MuaQuaZalo=24` trên home & shop, `mc-static-archive` có mặt trên cả 3 trang hub.
- `/quan-tri` -> `HTTP 200`, `/api/posts` -> `HTTP 200`, `/api/track` (invalid test) -> `HTTP 400`.
- `wrangler r2 bucket list` bị `Authentication error [code: 10000]` do token `.env.cf` thiếu quyền R2 / chưa bật R2 — tạm lưu ảnh vào D1 `media` (nén WebP client).

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Doi mat khau`.
- *(Tùy chọn)* Bật R2 trên Cloudflare Dashboard + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media` (code `/api/upload` & `/media/*` đã hỗ trợ sẵn `env.MEDIA`).
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, đổi domain `mastercareforpet.com` trỏ sang Worker này và cập nhật canonical `https://mastercareforpet.com/...`.
