# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Posts D1 Migration, SSR `/posts/*.html` & CMS Editor Fix (2026-12-02)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `52f0c67c-2916-4dff-9a49-ef69975912b8`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Đồng bộ 25 bài viết lên D1 + Sửa toàn bộ luồng Viết/Sửa/Danh sách bài viết)
- **Seed đủ 25 bài viết cũ vào D1 `posts` (`cms/seed_posts_to_d1.py`, `cms/migrations/20261202_seed_25_posts.sql`):**
  - Chuyển toàn bộ 25 bài viết từ `cms/blog_articles_data.py` lên bảng D1 `posts` (idempotent `INSERT OR IGNORE`, tính điểm SEO thật qua `analyzePostSeo()`, điểm TB 92.0/100).
- **Worker SSR cho `/posts/*.html` & Chống trùng Sitemap (`cms/wrangler.toml`, `cms/src/index.js`, `cms/src/seo-routes.js`):**
  - Thêm `"/posts/*"` vào `run_worker_first` và route `GET /posts/:slug.html` đọc trực tiếp từ D1 `posts` (bảo vệ bài `draft`, fallback static asset khi lỗi DB), giữ nguyên 100% URL & canonical `/posts/:slug.html` cho 25 bài cũ và `/bai-viet/:slug` cho bài mới.
  - Cập nhật `/sitemap.xml` ưu tiên đọc D1 `posts` (không bị trùng lặp `/posts/*.html` và `/bai-viet/*`).
- **Phân quyền bài viết & Sửa UX trình soạn thảo `/quan-tri` (`cms/src/index.js`):**
  - `GET /api/posts`: dùng `LEFT JOIN users`, trả thêm `author_id`, `LIMIT 200`.
  - Phân quyền `staff` giống tab Sản phẩm: `staff` được xem & sửa mọi bài viết `published` + bài `draft` của mình; chỉ `admin` được `DELETE` bài viết.
  - Sửa trình soạn thảo & danh sách bài viết: chặn mất vùng chọn (`onmousedown="event.preventDefault()"` trên toolbar), thay chữ mẫu `<p>Nội dung bài viết...</p>` bằng CSS `data-placeholder`, thêm `try/catch` + khóa nút chống bấm đúp + banner thông báo trên đầu form kèm link mở bài & nút chuyển nhanh sang danh sách; thêm ô tìm kiếm, lọc chuyên mục, lọc `Đã đăng / Nháp` và empty state cho tab **Bài viết & Nháp**.
- **Đồng bộ 3 trang Tin tức (`cms/build_news_and_posts.py`, `tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html`):**
  - Đổi JS tải `/api/posts` sang thay thế danh sách theo D1 (giữ 25 thẻ tĩnh làm SSR fallback cho SEO) để tránh trùng gấp đôi và phản ánh ngay khi sửa/ẩn/chuyển Nháp/xóa trong `/quan-tri`.

- **Vá lỗi esbuild `__name is not defined` khi bấm Sửa bài (`cms/src/seo-analyzer.js`, `cms/src/index.js`, `tests/test_site_integrity.py`):**
  - Thêm shim `function __name(fn){return fn;}` vào đầu `getClientSeoScript()`, đổi `const addSeo` thành `function addSeo`, và chuyển `showTab(0)` lên trước `runLiveSeoCheck()` trong `editPost()`.
  - Đã kiểm chứng trên bản bundle `wrangler --dry-run` bằng Chromium headless (`errors: []`, `alerts: []`, chuyển sang `p0` nạp đúng bài nháp `#27`) + 18/18 tests PASS.

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `52f0c67c-2916-4dff-9a49-ef69975912b8`)
- Remote D1 seed `20261202_seed_25_posts.sql`: PASS (`25` bài viết, `avg SEO 92.0`).
- Rendered `dashboardPage` JS syntax check: PASS (`63,881` bytes).
- Suite 17 tests (`test_checkpoint_integrity.py`, `test_security_hardening.py`, `test_site_integrity.py`): 17/17 PASS.
- Live check `main.mastercareforpet.com`: `/api/posts` trả đủ `25` bài, `/posts/benh-parvo-o-cho.html` trả 200 SSR HTML với canonical chuẩn, `/sitemap.xml` đủ `96` URL không trùng.

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** tại `/quan-tri` -> tab `Đổi mật khẩu` (nếu chưa đổi).
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
