# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Gỡ nhãn/link Bộ Công Thương (`online.gov.vn/Home/WebDetails/121653`) ở footer 160 trang HTML + 3 ảnh `logoSaleNoti*.png` + rebuild `post-shell.js` + deploy live `a3499dfa` (2026-12-30)
**Domain live:** mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`) — DNS cut-over DA XONG, domain goc da tro thang vao Worker nay, khong con WordPress cu.
**Domain phu:** main.mastercareforpet.com (preview/staging cu, worker cung code).
## 0000d. Phien 2026-12-22 — Google Gemini API Key riêng cho từng tài khoản nhân viên
- **Schema & Mã hóa (`cms/schema.sql`, `cms/migrations/20261222_add_user_gemini_key.sql`, `cms/src/security.js`):** Thêm 4 cột `gemini_api_key_enc`, `gemini_key_mask`, `gemini_model`, `gemini_key_updated_at` vào bảng `users`. Thêm `encryptSecretValue()` / `decryptSecretValue()` (AES-GCM `v1$<iv>$<cipher>`, yêu cầu Worker Secret `USER_KEY_SECRET`, fail-closed HTTP 500 nếu thiếu secret) và `maskApiKey()`.
- **AI Writer & Test key/model (`cms/src/ai-writer.js`):** Thêm `DEFAULT_GEMINI_MODEL`, `GEMINI_MODEL_OPTIONS`, `isValidGeminiModelId()`, `listGeminiModels()`, `testGeminiKeyAndModel()` (check danh sách model + ping `generateContent` thật đo `latency_ms` + tự che key trong lỗi + gợi ý model khả dụng nếu 404). Cập nhật `generatePostWithGemini()` hỗ trợ `overrideModel`.
- **API & UI `/quan-tri` (`cms/src/index.js`, mockup `.ai/sketches/staff-google-api-key-mockup.html`):** Thêm `GET/PUT/DELETE /api/me/gemini-key` & `POST /api/me/gemini-key/test` (có CSRF Same-Origin + JSON Content-Type); cập nhật `/api/ai/status` & `/api/ai/generate` ưu tiên giải mã key của `user.id` (fallback `env.GEMINI_API_KEY`, không trừ quota server khi dùng key riêng); đổi tab `Đổi mật khẩu` → `Tài khoản & API Key`; bỏ cả `#aiUserGeminiKey` lẫn `#aiUserPexelsKey` khỏi popup AI (và chỗ tham chiếu ở Kho ảnh nhanh), thay bằng trạng thái key + nút `Test key & model` & `Quản lý key`; thêm cột `Google Key` (`Đã gắn (AIza...XXXX)` / `Chưa gắn`) ở bảng Admin `GET /api/users` (không lộ key gốc).
- **Kiểm thử:** `node --check` 3 file JS PASS, SQLite schema & migration PASS, `tests/test_security_hardening.py::test_ai_per_user_encrypted_gemini_key_and_model_test` cập nhật mới — **26/26 PASS**.
- **Deploy live (2026-12-22):** Migration D1 `20261222_add_user_gemini_key.sql` PASS (`4 queries`), đã đặt Worker Secret `USER_KEY_SECRET` (random 32-byte hex), Worker deployed Version ID `1bfbe63d-1feb-4f33-a538-4c7728ddd4f8` (`492.41 KiB / gzip: 112.43 KiB`). Bổ sung `benchmarkGeminiModels()` + `POST /api/me/gemini-key/test-models` (test song song tối đa 6 model viết bài, bỏ model embedding/imagen/tts/audio, tự xếp hạng & ưu tiên `#1`, trả đủ thông số `display_name`, `version`, `input_token_limit`, `output_token_limit`, `thinking`, `latency_ms`, `supported_methods`), bảng thông số + nút **Chọn dùng** / **Test lại** từng model + nút **Chọn model tốt nhất** trong popup AI. Verify live `mastercareforpet.com`: `/quan-tri` 200, `/api/me/gemini-key` 401; `pytest -q` **26/26 PASS**.
## 0000c. Phien 2026-12-22 — Kho ảnh trực tiếp, Chỉnh sửa ảnh/link, Mật độ TV & Nâng cấp editor
- **Backend & SEO (`cms/src/seo-analyzer.js`, `cms/src/index.js`):** Chỉnh `kw_density` theo khoảng cách lặp tự nhiên tiếng Việt (`1 lần / 90–320 từ` = Xanh, vẫn hiện `%` tham khảo; `< 60` = Đỏ nhồi nhét). Thêm `GET /api/media` (auth-only, R2 + D1 `media` mới nhất 40 ảnh).
- **UI `/quan-tri` (`cms/src/index.js`, mockup `.ai/sketches/editor-media-panel-mockup.html`):** Thêm thẻ **Kho ảnh nhanh** cột phải (kéo-thả/tải WebP + 3 tab **Miễn phí / Đã tải / SP Shop** + nút `Bìa` & `+ Chèn`). Thêm **Image Inspector** (ngoài khung cuộn: Alt, Caption `<figcaption>`, Size 50/75/100%, Align L/C/R, đặt bìa, đổi ảnh, ↑/↓, xóa) & **Link Inspector**. Nâng toolbar gọn (`↶ ↷ B I U S H2 H3 P • 1. “” — Bảng Tx ↑ Ảnh URL SP Link Tô từ khóa </> Phóng to`), `getCleanEditorHtml()` tự gỡ highlight khi lưu, tự lưu nháp `localStorage` (`mc_post_draft_v1`).
- **CSS & Cache-bust (`assets/css/header-fix.css?v=20261222b`):** Thêm style `.mc-fig-sm/md/full` + `.mc-align-left/center/right` + `figcaption` + `hr` (161 file).
- **Kiểm thử & Live deploy:** `pytest -q` **26/26** (thêm `DELETE /api/media/<key>` + nút `Xóa` ở tab **Đã tải**, RBAC admin/chính chủ, chặn xóa `409` nếu ảnh đang dùng trong bài/SP; thay 27 popup hệ thống; chèn ảnh/link **thêm trước sửa sau**; ô BYOK không lưu lại). Version ID `01625a34-990a-43f0-b3b3-e685e7b3c408` (`442.88 KiB / gzip 101.37 KiB`).
## 0000b. Phien 2026-12-22 — Tích hợp "AI Tạo từ Link" (`/quan-tri` + `cms/src/ai-writer.js`)
- **Backend (`cms/src/ai-writer.js`, `cms/src/index.js`):** Fetch & bóc tách text có bảo vệ SSRF (`isSafePublicHttpUrl`, `fetchWithSsrfGuard`, ≤3 redirect, ≤350KB); khớp link nội bộ D1 thật (`matchInternalLinksFromDb`) + khung `blockquote` gợi ý SP/bài (`buildRelatedBlockHtml`); dựng Prompt JSON + parser/sanitizer gỡ link rác/link bịa (`parseAndSanitizeAiJson`). Thêm 8 API `/api/ai/*` (auth + CSRF + JSON Content-Type + rate-limit `20 lượt/ngày`); `/api/ai/import-image` chỉ tải từ `images.pexels.com` + check magic-bytes → R2/D1 `media`.
- **UI `/quan-tri`:** Mockup `.ai/sketches/ai-tao-bai-tu-link-mockup.html`. Nút **AI Tạo từ Link** + modal 3 bước (URL/dán thủ công → Prompt ép xuất JSON trong code block ```` ```json ```` + từ khóa 2–5 từ + H2 chứa nguyên văn từ khóa / hoặc 1-click Gemini → tự động tìm ảnh 0-key **Openverse** / ưu tiên **Pexels** + dãy nút mở nhanh Google Ảnh, Pexels, Unsplash, Pixabay + ảnh SP D1) đổ vào form dạng **Nháp** + `runLiveSeoCheck()`. Khung `.editor` `max-height:520px` + `.toolbar` `sticky` + nút **Phóng to khung**.
- **Worker Secret tùy chọn:** `GEMINI_API_KEY` (mặc định `gemini-2.5-flash`) & `PEXELS_API_KEY`; không trả key về trình duyệt. **Live deploy (2026-12-22):** Version ID `c2b3c6f3-f2c0-44ad-b45e-b0995d64e602` (`382.06 KiB / gzip 88.84 KiB`, `23/23` tests PASS); live trước đó `6bdbb79a` đã verify `/quan-tri` 200, `/api/ai/status` 401, `/api/posts` 200, `header-fix.css?v=20261222a` 200. Chưa gắn `GEMINI_API_KEY` / `PEXELS_API_KEY`.
## 0000. Phien 2026-12-22 — Vá lỗi luồng tạo/sửa bài viết (`/quan-tri` + Worker API + CSS)
- **Backend (`cms/src/index.js`, `product-page.js`, `seo-analyzer.js`):** Hạ `<h1>`→`<h2>`; `normalizeSafeCoverUrl()` chặn scheme xấu; `buildCleanContentPreview()` làm sạch preview `/api/posts`; validate `category` theo bảng `categories`; bắt buộc có nội dung chữ khi `published` / `/publish` (và tính lại SEO); khóa đổi `slug` 25 bài cũ (`staff` 403, `admin` cần `unlock_legacy_slug: true`); sửa thông báo upload (`5MB`/`1.5MB`); 301 `/bai-viet/:slug/`; escape `catHref` & truyền `permalink` thật.
- **UI & CSS:** Lưu vùng chọn trước upload/chèn ảnh/link; escape đầy đủ + nút `P`; bắt `paste` ảnh tự nén WebP upload (và chặn sót `data:image/`); đồng bộ `#slug` nháp trùng; giữ chuyên mục ẩn bằng `ensureSelectOption()`; thêm `maxlength`, `onerror` ảnh bìa, `beforeunload`, `cancelEdit(keepNotice)`, đổi domain preview sang `mastercareforpet.com`. Bổ sung CSS `.mc-article-content` (`h3/ol/img/figure/blockquote/a/table`), bump `header-fix.css?v=20261222a` (161 file).
- **Kiểm thử:** Thêm `test_post_creation_guards_and_editor_fixes` + `test_ai_writer_module_and_endpoints` trong `tests/test_security_hardening.py` — **23/23 PASS** (`node --check` & `vm.Script` PASS). Đã deploy cùng phiên 2026-12-22 (`6bdbb79a-60a7-457a-807f-4e965c4e28b7`).
## 000. Phien 2026-12-21 — Thêm quản lý & tạo thêm chuyên mục động (Bài viết & Nhóm sản phẩm)
- **Schema & Migration:** Thêm bảng `categories (id, type, slug, name, icon, sort_order, status)` vào `cms/schema.sql` và migration idempotent `cms/migrations/20261221_add_categories_table.sql` (seed sẵn 5 nhóm SP + 3 chuyên mục bài viết cũ).
- **Worker API & SSR (`cms/src/index.js`, `cms/src/product-page.js`):**
  - Thêm `GET/POST /api/categories`, `PUT/DELETE /api/categories/:id` (bổ sung CSRF Same-Origin + JSON Content-Type).
  - Phân quyền: **Admin & Staff** đều tạo mới được (`POST` ép `status='active'` với staff); **chỉ Admin** được sửa/ẩn/xóa (`PUT`/`DELETE`).
  - Tự động đồng bộ khi admin đổi `slug` nhóm sản phẩm (`UPDATE products`) hoặc đổi `name` chuyên mục bài viết (`UPDATE posts`); chặn xóa (`409`) khi còn sản phẩm/bài viết đang dùng.
  - Fallback an toàn về danh sách mặc định nếu bảng `categories` chưa được migrate.
  - Cập nhật `POST/PUT /api/products`, `productPage()`, và `postPage()` đọc nhãn & breadcrumb từ D1.
- **Dashboard `/quan-tri`:** Thêm tab **Chuyên mục** (`catsTabIndex = 3`) + nút/modal **`+ Tạo mới`** ngay cạnh ô chọn chuyên mục bài viết và nhóm sản phẩm.
- **Frontend ngoài web (`assets/js/site-cta.js`, `assets/css/header-fix.css`, `tin-tuc.html`):**
  - Bump `?v=20261221a` trên 161 file (`*.html`, `posts/*.html`, `san-pham/*.html`, `cms/src/post-shell.js`).
  - Tự đồng bộ menu dropdown **Sản phẩm** trên header, live search, tab/section/grid nhóm SP mới trên `index.html`/`shop.html`, và chip lọc `?cat=<slug>` trên `tin-tuc.html`.
- **Kiểm thử:** `node --check assets/js/site-cta.js` PASS, `tin-tuc.html` 4/4 inline script PASS, migration SQLite chạy 2 lần idempotent (`post: 3`, `product: 5`), `pytest -q` toàn suite 21/21 PASS.
- **Deploy & Live Verify (2026-12-21):**
  - D1 production migration `20261221_add_categories_table.sql`: PASS (`changes: 8`, `num_tables: 9`, `post: 3`, `product: 5`, DB `0.99 MB`).
  - Worker `mastercareforpet-site` deployed: Version ID `b6a33d15-b14c-4adf-9b3e-ca2a20f1d213` (uploaded 162 assets).
  - Live `https://mastercareforpet.com`: `/api/categories?type=product` trả `5` nhóm, `/api/categories?type=post` trả `3` chuyên mục, `/tin-tuc.html` HTTP 200 (có `mc-hub-cat-chips` + `site-cta.js?v=20261221a`), `/shop.html` HTTP 200 (có `site-cta.js?v=20261221a`), trang chi tiết SP mẫu HTTP 200.
## 00. Phien 2026-12-17 — Cho phép sửa tên hiển thị của tài khoản admin trong `/quan-tri`
- **Vấn đề:** Trong tab **Quản lý nhân viên**, `loadUsers()` ẩn toàn bộ nút hành động với dòng `admin` và `PUT /api/users/:id` chặn `target.role === "admin"`, nên không sửa được `Họ tên hiển thị` của admin.
- **Fix (`cms/src/index.js`):**
  - Hiện nút **Sửa** cho cả dòng `admin` trong `loadUsers()` (vẫn giữ ẩn nút `Khóa / Mở khóa` đối với `admin`).
  - Cập nhật `PUT /api/users/:id` cho phép `admin` sửa thông tin của chính mình (`target.role === "admin" && target.id !== user.id` vẫn bị chặn), giữ session hiện tại nếu tự đổi mật khẩu, và bổ sung `users` vào `requiresJsonContentType()`.
  - Cập nhật trực tiếp `#hdrDisplayName` trên header khi `admin` tự đổi tên hiển thị.
- **Kiểm thử (`tests/test_security_hardening.py`):** Thêm `test_admin_can_edit_own_display_name_and_dashboard_js_valid` (Node ESM mock D1 + `vm.Script` kiểm tra cú pháp JS của dashboard); toàn bộ suite 20/20 PASS.
## 0. Phien 2026-12-13 — Doi mat khau admin CMS bi lo plaintext + xoa khoi git history
- **Van de (phat hien khi ra soat ban giao):** `.ai/STATE.md` cac commit cu tung ghi mat khau tam CMS admin dang plaintext, bi commit len GitHub public repo `mastercareforpet/mastercareforpet-site`.
- **Fix:**
  - Doi mat khau admin tren D1 production that (`UPDATE users SET password_hash = ...` voi hash PBKDF2 moi qua `hashPassword()` co san trong `cms/src/security.js`), da xac minh dang nhap thanh cong qua `POST /api/login` tren `mastercareforpet.com` (tra `{"ok":true}`).
  - Backup toan bo `.git` truoc khi sua (`mastercareforpet-site.bak_before_filter_repo_<timestamp>` canh thu muc goc).
  - Dung `git-filter-repo --replace-text` xoa chuoi mat khau cu khoi toan bo 31 commit lich su; xac minh `git log --all -p -S "<mat khau cu>"` tra ve 0 ket qua ca local lan remote sau khi force-push.
  - Force-push `origin master` (dung tai khoan GitHub `mastercareforpet`, la owner that cua org, qua `gh auth switch` + `gh auth setup-git`).
- **Mat khau moi:** da gui rieng cho anh qua kenh bao mat, KHONG ghi trong file nay hay bat ky noi nao trong repo.
- **Revoke session cu (phat hien sau khi anh hoi ro):** `UPDATE users` doi mat khau KHONG tu dong huy cookie `mc_session` dang song (bang D1 `sessions` doc lap voi `password_hash`, het han sau 14 ngay). Kiem tra thay **3 session con hieu luc** (het han 16/12, 24/12, 27/12/2026) — da `DELETE FROM sessions` xoa sach ca 3, xac minh con 0 dong. Moi cookie cu gio vo hieu, bat buoc dang nhap lai bang mat khau moi.
## 1. Phiên Hiện Tại (Gỡ nhãn Bộ Công Thương + Catalog 117 SP + 25 bài D1)
- **Gỡ Bộ Công Thương (2026-12-30):** Xóa khối ảnh hiển thị + khối `<div class="hidden">` chứa `online.gov.vn/Home/WebDetails/121653` trên 160/160 trang HTML (18 root, 25 `posts/`, 117 `san-pham/`), xóa 3 ảnh `assets/images/logoSaleNoti*.png`, rebuild `cms/src/post-shell.js` bằng `cms/build_post_shell.py`. Deploy live Version ID `a3499dfa-4241-41b6-a09d-902c99944309` (`505.08 KiB / gzip 115.34 KiB`, upload 160 assets). Lưu ý: còn script patch cũ `cms/patch_fix_logos_and_leads.py` chưa xóa.
- **Catalog Shopee:** từ 120 URL duy nhất, loại 2 card “Thư Cảm Ơn” và 1 listing Canxi trùng tên (giữ item `41476302062`), còn 117 sản phẩm; tải 58 ảnh mới (31,794,313 bytes).
- **Đồng bộ:** sinh 117 trang `san-pham/*.html`, cập nhật `index.html`, `shop.html`, tìm kiếm, menu 43 trang, sitemap và D1 bằng migration upsert `cms/migrations/20261214_sync_117_products.sql`.
- **Lỗi parser:** một badge rating `4` từng bị coi là tên/giá; parser giờ bỏ số rating khỏi tên và chỉ nhận giá dạng hàng nghìn/4+ chữ số; regression test đã thêm.
- **Deploy:** Worker version `cebbc3b6-5e87-4e7f-8773-6f17d55c3faf`; xác minh live `/api/products` = 117, `/sitemap.xml` = 117 product URL, mẫu `/shop.html` và trang chi tiết trả HTTP 200.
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
## 2. Bằng Chứng Kiểm Thử
- **Gỡ BCT (2026-12-30):** `node --check cms/src/post-shell.js` PASS; `test_site_integrity.py` 12/12 + `test_checkpoint_integrity.py` 4/4 PASS (chạy trực tiếp bằng Python vì máy thiếu `pytest`; chưa chạy `test_security_hardening.py`). Live `mastercareforpet.com`: 5 URL (`/`, `/tin-tuc.html`, `/posts/benh-parvo-o-cho.html`, `/san-pham/banh-thuong-ban-chan-cho-cho-meo-5g.html`, `/shop.html`) HTTP 200 `has_bct=False`; 3 ảnh `logoSaleNoti*.png` HTTP 404. User-facing bug: không còn.
- Full suite sau cập nhật catalog/checkpoint: 19/19 PASS; CodeGraph sync: 50 files, 718 nodes, 5,059 edges.
- D1 migration chạy hai lần trên SQLite sạch vẫn giữ 117 active; live D1 xác nhận 117 sản phẩm active; Wrangler deploy dry-run PASS.
- Live sau deploy: `/api/products` có 117 sản phẩm, `/sitemap.xml` có 117 URL sản phẩm; `/shop.html` và mẫu trang chi tiết trả HTTP 200.
- Remote D1 seed `20261202_seed_25_posts.sql`: PASS (`25` bài viết, `avg SEO 92.0`).
- Rendered `dashboardPage` JS syntax check: PASS (`63,881` bytes).
- Suite 17 tests (`test_checkpoint_integrity.py`, `test_security_hardening.py`, `test_site_integrity.py`): 17/17 PASS.
- Live check `main.mastercareforpet.com`: `/api/posts` trả đủ `25` bài, `/posts/benh-parvo-o-cho.html` trả 200 SSR HTML với canonical chuẩn, `/sitemap.xml` đủ `96` URL không trùng.
## 3. Việc Tiếp Theo (chưa làm)
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- Scan toàn bộ repo (git history + working tree) bằng gitleaks/trufflehog cho các secret khác chưa phát hiện (API key, token thứ 2 cấp).
- Clone-lại fresh từ GitHub ở máy khác để xác nhận force-push không làm vỡ workflow CI/CD nào đang dùng SHA cũ.
