# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Bao mat khan cap - Doi mat khau admin CMS + xoa khoi git history (2026-12-13)
**Domain live:** mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`) — DNS cut-over DA XONG, domain goc da tro thang vao Worker nay, khong con WordPress cu.
**Domain phu:** main.mastercareforpet.com (preview/staging cu, worker cung code).

## 0. Phien 2026-12-13 — Doi mat khau admin CMS bi lo plaintext + xoa khoi git history
- **Van de (phat hien khi ra soat ban giao):** `.ai/STATE.md` cac commit cu tung ghi mat khau tam CMS admin dang plaintext, bi commit len GitHub public repo `mastercareforpet/mastercareforpet-site`.
- **Fix:**
  - Doi mat khau admin tren D1 production that (`UPDATE users SET password_hash = ...` voi hash PBKDF2 moi qua `hashPassword()` co san trong `cms/src/security.js`), da xac minh dang nhap thanh cong qua `POST /api/login` tren `mastercareforpet.com` (tra `{"ok":true}`).
  - Backup toan bo `.git` truoc khi sua (`mastercareforpet-site.bak_before_filter_repo_<timestamp>` canh thu muc goc).
  - Dung `git-filter-repo --replace-text` xoa chuoi mat khau cu khoi toan bo 31 commit lich su; xac minh `git log --all -p -S "<mat khau cu>"` tra ve 0 ket qua ca local lan remote sau khi force-push.
  - Force-push `origin master` (dung tai khoan GitHub `mastercareforpet`, la owner that cua org, qua `gh auth switch` + `gh auth setup-git`).
- **Mat khau moi:** da gui rieng cho anh qua kenh bao mat, KHONG ghi trong file nay hay bat ky noi nao trong repo.
- **Revoke session cu (phat hien sau khi anh hoi ro):** `UPDATE users` doi mat khau KHONG tu dong huy cookie `mc_session` dang song (bang D1 `sessions` doc lap voi `password_hash`, het han sau 14 ngay). Kiem tra thay **3 session con hieu luc** (het han 16/12, 24/12, 27/12/2026) — da `DELETE FROM sessions` xoa sach ca 3, xac minh con 0 dong. Moi cookie cu gio vo hieu, bat buoc dang nhap lai bang mat khau moi.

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
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- Scan toàn bộ repo (git history + working tree) bằng gitleaks/trufflehog cho các secret khác chưa phát hiện (API key, token thứ 2 cấp).
- Clone-lại fresh từ GitHub ở máy khác để xác nhận force-push không làm vỡ workflow CI/CD nào đang dùng SHA cũ.
