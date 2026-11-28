# .ai/STATE.md — Hot-state handoff

**Checkpoint:** UI Polish & Browser Verified + CMS Draft/Preview (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `cc032af4`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Sửa lỗi UI + Chạy thử trình duyệt thực tế)
- **Public site UI (`assets/css/header-fix.css?v=20261128c`, `assets/js/site-cta.js?v=20261128c`, `cms/patch_ui_fixes.py`):**
  - Gỡ dấu `-` rác (`WooCommerce needed`) trên header và link Google Fonts lỗi (`ERR_BLOCKED_BY_ORB`) khỏi `43/43` file HTML + `cms/src/post-shell.js`.
  - Sửa **shop.html**: gỡ hẳn sidebar spam tiếng Anh/Ukraina (`flatsome_recent_posts-2`), mở rộng grid sản phẩm full-width (`large-12`), cập nhật footer về `CÔNG TY TRÁCH NHIỆM HỮU HẠN MASTERCAREFORPET` + MST `4202050339`.
  - Sửa bộ lọc danh mục (`.home-tab-btn`) ẩn/hiện đồng bộ cả `#section-*`, `#grid-*` và `.row_xemthem` trên `index.html` & `shop.html`.
  - Chống rớt dòng nút `Mua qua Zalo`/`Chi tiết` (stack dọc gọn trên mobile `<549px`), fix badge đỏ ôm sát chữ (`width: auto`), sửa nút `Xem thêm sản phẩm` sang pill `#1c3d5a` chữ trắng 1 dòng, chỉnh nút nổi `Liên hệ` (`#1c3d5a`), fix nền đặc menu mobile `#main-menu` + `.mfp-bg` che logo sạch, giữ mũi tên `>` liền dòng ở `/tin-tuc`, và fix modal tìm kiếm (nút `×` + báo lỗi khi Enter rỗng).
- **CMS `/quan-tri` UI (`cms/src/index.js`):**
  - Giao diện Login & Dashboard có logo MasterCare, tiếng Việt có dấu đầy đủ, nút Hiện/Ẩn mật khẩu, báo lỗi inline khi bỏ trống, link `← Về trang chủ` / `Xem trang web ↗`, và `.table-wrap` cuộn ngang mượt trên mobile.
  - Tính năng đã có: Lưu nháp, Xem trước (`/quan-tri/preview`), Xuất bản 1-click, Sửa bài (`PUT`), Tải ảnh nén WebP (`/api/upload`), Thống kê Zalo/Shopee, Khách đăng ký (`/api/leads`).

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `cc032af4`)
- Browser subagent (`1280x800` & `414x896` live `main.mastercareforpet.com/?v=ui20261128c`, `/shop?v=ui20261128c`, `/tin-tuc?v=ui20261128c`, `/quan-tri`):
  - PASS: Header sạch dấu `-`, hết lỗi console font, badge 1 dòng vừa khung đỏ, `Xem thêm sản phẩm` nền `#1c3d5a` 1 dòng, lọc danh mục `🧴 Mỹ phẩm chăm sóc` ẩn sạch grid + `.row_xemthem` thừa, menu mobile `#main-menu` nền trắng đặc + `.mfp-bg` che logo gọn, `/shop` hết sidebar spam & đúng footer công ty, `/tin-tuc` đủ 25 bài & mũi tên `>` thẳng hàng, `/quan-tri` đúng dấu + toggle mật khẩu + validate inline.
- Automated tests: `9/9` checks passed (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`) + `node --check`.

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Đổi mật khẩu`.
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media` (hiện đang dùng D1 `media` fallback).
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
