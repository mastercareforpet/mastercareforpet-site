# Implementation Plan — Phương án B: Web Thương hiệu & SEO + Zalo/Shopee + CMS D1/R2

**Ngày lập:** 2026-11-28  
**Trạng thái:** [x] COMPLETED (Deployed live `1e98bf6b` trên `main.mastercareforpet.com`; R2 chờ cấp quyền token, tạm chạy D1 `media` fallback)  
**Mốc commit nền:** `c481f16` (đã commit sạch mọi thay đổi trước đó)

---

## 1. Quyết định đã chốt từ anh

| # | Câu hỏi | Đáp án đã chốt |
|---|---|---|
| 1 | Hành vi nút `Mua ngay` sau khi bỏ `#quick-order-modal` giả | **Gộp thành 1 nút `Mua qua Zalo`** (mở Zalo kèm sẵn tên sản phẩm), nút `Chi tiết` vẫn mở **Shopee** |
| 2 | Link Zalo nhận đơn & tư vấn chính thức | Giữ **`https://zalo.me/0776552555`** trên toàn site + sửa link bị lặp tại `dai-ly.html` (`0793976525`) |
| 3 | Upload ảnh R2 cho CMS (`/quan-tri`) | Tạo R2 bucket mới **`mastercareforpet-media`** + route `/media/:key` trên Worker + cập nhật `cms/wrangler.toml` |
| 4 | Chiến lược URL khi thay `mastercareforpet.com` | Giữ nguyên `*.html` + `/posts/*.html` + `/bai-viet/:slug` hiện tại, thêm **301 Redirect** trong Worker cho URL WordPress cũ |

---

## 2. Bản đồ ánh xạ dữ liệu & Lỗi ngầm phát hiện (Data Mapping)

### Lỗi ngầm nghiêm trọng cần xử lý trước (Phase 1)
| Lỗi ngầm phát hiện trong repo | Hậu quả thực tế | Vị trí (`file:line`) |
|---|---|---|
| Còn sót CSS ẩn user hacker `tr#user-52,tr#user_52{display:none!important}` | Rác code từ site bị hack | `43/43` file HTML (`tin-tuc.html` cuối `<head>`) |
| Còn sót Google Ads tag của hacker `AW-16763836858` | Gửi dữ liệu traffic của anh sang tài khoản Ads lạ | `43/43` file HTML (ngay trước `</head>`) |
| `#quick-order-modal` giả (`handleQuickOrder` chỉ hiện `alert`) + trùng `id="quick-order-form"` | Khách tưởng đã đặt được hàng, shop mất đơn | `15` file HTML; trùng ID tại `index.html:3462,3709` và `dai-ly.html:1602,2333` |
| Link Zalo lỗi double-prefix `https://zalo.me/https://zalo.me/0793976525` | Bấm vào bị lỗi không mở được Zalo | `dai-ly.html:1570`, `dai-ly.html:1586` |
| `flatsomeVars.ajaxurl` trỏ `./wp-admin/admin-ajax.php` | Live search mặc định của theme gọi 404 | `43/43` file HTML + `assets/js/flatsome-live-search.js` |
| 24/25 bài viết trong `posts/*.html` bị "mồ côi" | Không hiện trên `tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html` | `tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html` |

### Data Mapping (Code hiện tại -> Thiết kế mới)
| Thành phần | Nguồn hiện tại | Đích mới trong Phương án B | Ghi chú |
|---|---|---|---|
| Nút `Mua ngay` (`btn-quick-order`) | `index.html`, `shop.html` (24 nút/trang, 12 SP) + 13 trang root khác | Nút/Link **`Mua qua Zalo`**: copy text *"Mình muốn đặt mua: [Tên SP] ([Giá])"* + toast hướng dẫn ngắn + mở `https://zalo.me/0776552555` + gửi tracking click | Không dùng form giả |
| Nút `Chi tiết` | Thẻ sản phẩm (`index.html`, `shop.html`) | Giữ nguyên link Shopee (`https://shopee.vn/mastercareforpet` hoặc link `s.shopee.vn/...` riêng nếu có) + gắn tracking click | Mở tab mới |
| Bảng tracking click (tùy chọn nhẹ) | Chưa có | Bảng D1 `cta_clicks (id, channel, product_name, page_path, created_at)` + `POST /api/track` (`sendBeacon`) + xem thống kê 7/30 ngày ở `/quan-tri` | Gọn, không nặng DB |
| Bảng bài viết D1 | `posts` (`id, slug, title, category, content_html, cover_image_url, author_id, created_at, updated_at`) | Giữ schema, bổ sung `PUT /api/posts/:id` (sửa bài) + escape/sanitize HTML | Đã có `updated_at` trong `cms/schema.sql` |
| Media ảnh CMS | Dán URL tay (`insertImg()` dùng `prompt`) | R2 bucket `mastercareforpet-media` (`binding = "MEDIA"`), `POST /api/upload`, `GET /media/:key` | Tối đa 5MB/ảnh, chỉ nhận jpg/png/webp/gif |
| Trang chi tiết bài viết D1 | `postPage(post)` (`cms/src/index.js:279-297`) | Dùng layout Header + Footer Flatsome trích chuẩn từ `tin-tuc.html` + sidebar danh mục hợp lệ | Đồng nhất giao diện toàn site |
| Redirect & Sitemap cut-over | `sitemap.xml` tĩnh trỏ `mastercareforpet.com` | Worker route `/sitemap.xml` (tĩnh 43 trang + động D1 theo `url.origin`) + bảng 301 Redirect cho URL WP cũ | Chuẩn bị sẵn cho ngày đổi DNS |

---

## 3. Lộ trình thực thi theo 3 Phase

### Phase 1: Dọn sạch mã độc sót + Chuyển toàn bộ CTA sang Zalo / Shopee
1. Viết script `cms/patch_clean_hacker_tags.py`:
   - Gỡ `tr#user-52,tr#user_52{display:none!important}` và script `AW-16763836858` khỏi cả `43/43` file HTML.
2. Viết script `cms/patch_zalo_shopee_cta.py`:
   - Gỡ toàn bộ `#quick-order-modal` (kể cả bản trùng ở `index.html`, `dai-ly.html`) và `handleQuickOrder` JS khỏi `15` file root HTML.
   - Đổi toàn bộ nút `.btn-quick-order` (giữ `data-name`, `data-price`) thành nhãn **`Mua qua Zalo`**, gắn handler mới: copy sẵn nội dung đặt hàng vào clipboard, hiện toast nhẹ góc dưới 3s (*"Đã chép tên sản phẩm, đang mở Zalo 0776552555..."*), gửi `sendBeacon('/api/track')`, mở `https://zalo.me/0776552555` (`target="_blank" rel="noopener"`).
   - Gắn tracking click cho nút `Chi tiết` (Shopee).
   - Sửa 2 link `zalo.me/https://zalo.me/0793976525` tại `dai-ly.html:1570,1586` -> `https://zalo.me/0793976525`.
   - Ngăn `searchform` gọi `./wp-admin/admin-ajax.php` (chuyển submit form search trên header sang mở `#search-modal` + bổ sung đủ 12 sản phẩm + 25 bài viết tĩnh + bài từ `/api/posts` vào modal tìm kiếm).

### Phase 2: Nâng cấp CMS Worker (`cms/src/index.js` + `cms/wrangler.toml` + D1/R2)
1. Tạo R2 bucket `mastercareforpet-media` bằng Wrangler CLI, khai báo `[[r2_buckets]]` trong `cms/wrangler.toml`.
2. Bổ sung vào `cms/src/index.js`:
   - `POST /api/upload` (auth cookie): nhận `multipart/form-data` hoặc binary ảnh, validate type & size (<=5MB), lưu vào `env.MEDIA`, trả về `{ ok: true, url: "/media/..." }`.
   - `GET /media/*`: đọc từ `env.MEDIA` và trả về kèm `Cache-Control: public, max-age=31536000, immutable`.
   - `PUT /api/posts/:id` (auth: admin hoặc đúng `author_id`): sửa bài viết trong tab **Bài đã đăng** (nút `Sửa` nạp lại lên trình soạn thảo).
   - Escape HTML cho `title`/`author_name`/`category` và strip `<script>`/`on*`/`javascript:` khi lưu & render `content_html`.
   - Nâng cấp `postPage(post)` dùng đúng khung Header/Footer/CSS của site để `/bai-viet/:slug` đồng bộ 100% với `posts/*.html`.
   - Thêm `POST /api/track` + `GET /api/stats` (admin/staff xem lượt bấm Zalo/Shopee theo sản phẩm trong `/quan-tri`).
3. Nâng cấp `tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html`:
   - Nối đủ **25 bài viết tĩnh `posts/*.html`** theo đúng chuyên mục + giữ block bài viết mới fetch động từ `/api/posts`.

### Phase 3: Chuẩn bị SEO & Cut-over thay thế `mastercareforpet.com`
1. Thêm bảng **301 Redirect** trong `cms/src/index.js`:
   - `/shop`, `/shop/` -> `/shop.html`
   - `/tin-tuc`, `/tin-tuc/` -> `/tin-tuc.html`
   - `/lien-he/`, `/gioi-thieu/`, `/khuyen-mai/`, `/dai-ly/`, `/dai-ly-mastercare/`, `/kien-thuc-ve-thu-cung/`, `/bi-quyet-cham-soc/`, `/sua-tam-cho/`, `/xit-ve-ran/`, `/tui-tien-pet/`, `/chinh-sach-*`, `/dieu-khoan/` -> bản `.html` tương ứng.
   - `/<slug>` và `/<slug>/` trùng tên với 25 file trong `posts/` -> `301` tới `/posts/<slug>.html`.
   - `/wp-admin*`, `/wp-login.php`, `/xmlrpc.php` -> `410 Gone`.
2. Route động `/sitemap.xml` và `/robots.txt` trong Worker (dùng `url.origin` hiện tại, gộp 43 trang tĩnh + bài viết động trong D1).
3. Chuẩn hóa `<link rel="canonical">` và `og:url` tương đối trong HTML sang đường dẫn chuẩn.
4. Kiểm thử toàn bộ trước khi cut-over DNS:
   - Verify HTML balance, không còn `AW-16763836858`, `user-52`, `quick-order-modal`, `admin-ajax.php` 404.
   - Verify `curl` live trên `main.mastercareforpet.com`: R2 upload/hiển thị ảnh, sửa bài, `/bai-viet/:slug`, `/sitemap.xml`, `301` redirect các URL cũ.
   - Cập nhật `.ai/STATE.md`, `.ai/MAP.html`, chạy `generate_checkpoint.py` & `test_checkpoint_integrity.py`.

---

## 4. Lưu ý an toàn & ngoài code
- **Admin password:** Sau khi deploy, anh nhớ đổi mật khẩu tạm `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Doi mat khau` (nếu chưa đổi).
- **R2 trên Cloudflare:** Nếu tài khoản Cloudflare chưa bật dịch vụ R2 lần đầu (Dashboard yêu cầu xác nhận phương thức thanh toán Free-tier 10GB), lệnh `wrangler r2 bucket create` sẽ báo lỗi cần anh bấm kích hoạt R2 1 lần trên Cloudflare Dashboard.
- **LadiPage form (`dai-ly.html`, `xit-ve-ran.html`):** Hiện vẫn giữ nguyên form LadiPage gốc; nếu khi thay domain mà form LadiPage không gửi được, ta sẽ thay bằng `/api/leads` lưu D1 ở bước bổ sung.
