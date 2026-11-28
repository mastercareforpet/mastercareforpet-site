# .ai/STATE.md — Hot-state handoff

**Checkpoint:** News Hubs Option B + 25 Blog Articles + 23 Bespoke 16:9 WebP Covers (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `7bc33113`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Hình minh họa 16:9 khớp tiêu đề cho 25 bài viết)
- **Bộ ảnh minh họa mới (`assets/images/blog/*.webp`, 23 ảnh `960×540` `16:9`, tổng ~1.05 MB / TB ~45.5 KB/ảnh):**
  - Tạo mới 3 ảnh editorial AI (`benh-parvo-o-cho`, `dau-hieu-nhan-biet-meo-mang-thai`, `hat-cho-cho-tot-nhat-hien-nay`) + tuyển chọn & tối ưu 20 ảnh thực tế miễn phí bản quyền Pexels cho các bài còn lại, giữ nguyên ảnh sản phẩm thật MasterCare cho 2 bài hướng dẫn sản phẩm (`huong-dan-su-dung-pate-va-hat-mastercare-for-pet`, `sua-tam-cho-cho`).
  - Cập nhật `cms/blog_articles_data.py` và chạy lại `cms/build_news_and_posts.py` + `cms/build_post_shell.py` để đồng bộ cả 3 trang hub (`tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html`), 25 trang `posts/*.html` và `cms/src/post-shell.js`.
- **Giao diện Tin tức Phương án B (`cms/build_news_and_posts.py`, `assets/css/header-fix.css?v=20261128f`):**
  - Dọn sạch Sidebar trái (`.post-sidebar`): bỏ 8 mục WordPress cũ (`Điểm bán đại lý`, `Petshop`, `Review...`), thay bằng `.mc-sb-card` gồm 3 chuyên mục tin tức (`Tất cả bài viết 25`, `Kiến thức về thú cưng 11`, `Bí quyết chăm sóc các bé 14`), `Sản phẩm MasterCare 53` và hộp **Tư vấn Zalo `0776552555`**.
  - Cột phải 3 trang hub (`tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html`): gỡ bài `<article id="post-3521">` kẹt ở đáy, thay bằng `.mc-news-head` + tìm kiếm nhanh `#mc-hub-search` + thẻ ngang `.mc-hcard` có ảnh bìa & tóm tắt, tự động nạp bài CMS D1 (`/api/posts`) lên đầu danh sách, mặc định hiện `10` bài kèm nút `Xem thêm bài viết ↓`.
  - Rebuild `cms/src/post-shell.js` để `/bai-viet/:slug` từ CMS dùng chung Sidebar & CSS mới.
- **Chuẩn hóa 25 bài viết `posts/*.html` (`cms/blog_articles_data.py`):**
  - Thay ruột bài trùng lặp cũ (`post-3521`) bằng **25 bài viết chuyên sâu riêng** khớp từng tiêu đề (bệnh Parvo, ung thư, suy thận, tiêu chảy, Poodle, cách tắm, trị ve rận, làm pate...), có ảnh bìa, hộp gợi ý sản phẩm dẫn nội bộ tới `../san-pham/<slug>.html` + `Mua qua Zalo` và 3 bài liên quan cuối bài.

- **Trio 3-in-1 Checkpoint (`/trio`):**
  - Cập nhật `scripts/generate_checkpoint.py` khớp `96` trang HTML (`18` root + `25` bài + `53` sản phẩm) và sinh sơ đồ kiến trúc Archify chuẩn showcase tại `.ai/checkpoints/diagrams/mastercare-architecture.html`.

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `7bc33113`)
- Automated tests: `11/11` PASS (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`).
- Headless Edge visual check: `tin-tuc.html` (`1280×1200` + mobile `500×860`), `bi-quyet-cham-soc.html` (`1280×1200`), `posts/benh-parvo-o-cho.html` — ảnh ngang `16:9` sắc nét, khớp tiêu đề, không vỡ khung/tràn ngang.
- Live check `main.mastercareforpet.com`: HTTP 200 cho `tin-tuc.html`, `kien-thuc-ve-thu-cung.html`, `bi-quyet-cham-soc.html`, `posts/benh-parvo-o-cho.html` và ảnh WebP mới.

## 3. Việc Tiếp Theo (chưa làm)
- *(Tuỳ chọn)* Nếu muốn thay mô tả chi tiết 53 sản phẩm bằng văn bản gốc Shopee Seller Center, anh tải file Excel `Thông tin cơ bản` từ `banhang.shopee.vn` để chạy lại `sync_shopee_products.py`.
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Đổi mật khẩu`.
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
