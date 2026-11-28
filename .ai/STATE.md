# .ai/STATE.md — Hot-state handoff

**Checkpoint:** CMS Draft & Live Preview + Plan B (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `fabec971`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Phương án B + Lưu nháp / Xem trước)
- **Lưu nháp & Xem trước bài viết (`/quan-tri`):**
  - `cms/schema.sql` & D1 `mastercareforpet-cms`: thêm cột `posts.status` (`'draft' | 'published'`, mặc định `'published'`).
  - `cms/src/index.js`: thêm nút **Lưu nháp** (`submitPost('draft')`), **Xem trước** (`POST /quan-tri/preview` mở tab mới với banner nháp + `noindex,nofollow` trước khi cần lưu), badge `Nháp`/`Đã đăng` & nút **Xuất bản** 1-click (`POST /api/posts/:id/publish`) trong tab `Bai viet & Nhap`.
  - Bảo mật nháp: `GET /api/posts` công khai, `GET /sitemap.xml` (`cms/src/seo-routes.js`), và `GET /bai-viet/:slug` (khi chưa đăng nhập) đều ẩn 100% bài `draft`.
- **Phase 1-3 Phương án B (đã deploy trước đó):**
  - Gỡ tag hacker `AW-16763836858`, CSS `user-52`, `logoSaleNoti.png` 404, `#quick-order-modal` giả và `admin-ajax.php` 404 khỏi `43/43` file HTML (`cms/patch_*.py`).
  - Nút sản phẩm đổi thành **`Mua qua Zalo`** (`https://zalo.me/0776552555` + copy tên SP + tracking `POST /api/track`) & **`Chi tiết` (Shopee)**; tìm kiếm chung mọi trang + form LadiPage (`dai-ly.html`, `xit-ve-ran.html`) nối vào `POST /api/leads` ([site-cta.js](file:///d:/Projects_Hermes/mastercareforpet-site/assets/js/site-cta.js)).
  - Nối đủ `25` bài tĩnh `posts/*.html` vào `tin-tuc.html`/`kien-thuc-ve-thu-cung.html`/`bi-quyet-cham-soc.html`; thêm `301` redirect URL WP cũ, `410` `/wp-admin*`, `/sitemap.xml` & `/robots.txt` động.
  - Upload ảnh (`/api/upload`, `/media/*`): nén WebP client, R2-first + D1 `media` fallback.

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `fabec971`)
- Live: `/quan-tri/preview` (POST chưa login) -> `401`, `/api/posts?include_drafts=1` (chưa login) -> `200 []`, `/sitemap.xml?v=draft1` -> `200` (43 `<url>`), `/quan-tri` -> `200`.
- `9/9` checks passed (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`), `node --check` pass cho `cms/src/index.js` & `cms/src/seo-routes.js`.

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Doi mat khau` (và test viết nháp -> xem trước -> xuất bản).
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi test ổn định trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
