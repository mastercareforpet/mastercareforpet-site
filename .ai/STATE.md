# .ai/STATE.md — Hot-state handoff

**Checkpoint:** Login Buttons (Header/Mobile/Drawer/Footer) + UI Polish (2026-11-28)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`, Version `6dc1e171`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, cho DNS cut-over sau khi on

## 1. Phiên Hiện Tại (Nút Đăng nhập + Sửa lỗi UI + Lưu nháp/Xem trước)
- **Nút Đăng nhập (`/quan-tri`) trên cả `43/43` trang HTML + `post-shell.js` (`cms/patch_add_login_button.py`):**
  - Header desktop: pill navy **Đăng nhập** (`.mc-login-btn`) bên cạnh icon tìm kiếm.
  - Header mobile (`414×896`): icon user góc phải (`.mc-login-icon`) + mục **Đăng nhập quản trị** ở cuối menu mobile (`#main-menu`).
  - Footer: link **Đăng nhập quản trị** (`.footer-login-link`) cạnh dòng bản quyền.
- **Public site UI (`assets/css/header-fix.css?v=20261128d`, `assets/js/site-cta.js?v=20261128c`):**
  - Sửa `shop.html` (xóa sidebar spam `flatsome_recent_posts-2`, grid full-width `large-12`, cập nhật footer công ty mới), gỡ `-` thừa & Google Fonts lỗi khỏi `43/43` file, fix badge đỏ 1 dòng, nút `Xem thêm sản phẩm` `#1c3d5a`, bộ lọc `.home-tab-btn` ẩn cả grid & `.row_xemthem`, menu mobile nền trắng đặc + `.mfp-bg` che logo, mũi tên `>` `/tin-tuc` inline.
- **CMS `/quan-tri` (`cms/src/index.js`):**
  - Giao diện Việt hóa có dấu, logo MasterCare, Hiện/Ẩn mật khẩu, báo lỗi inline, `.table-wrap` cuộn ngang mobile, Lưu nháp, Xem trước (`/quan-tri/preview`), Xuất bản 1-click, Sửa bài (`PUT`), Tải ảnh nén WebP (`/api/upload`), Thống kê Zalo/Shopee, Khách đăng ký (`/api/leads`).

## 2. Bằng Chứng Kiểm Thử (sau deploy Version `6dc1e171`)
- Live `/?v=login2`: `header-login-li=True`, `header-login-mobile=True`, `menu-item-login=True`, `footer-login-link=True`.
- Browser (`/?v=login1` & `/?v=ui20261128c`, `1280×800` & `414×896`): nút **Đăng nhập** desktop & icon mobile click mở thẳng `/quan-tri`, không đè logo; toàn bộ badge, `Xem thêm sản phẩm`, lọc danh mục, menu mobile, `/shop`, `/tin-tuc`, `/quan-tri` đạt chuẩn.
- Automated tests: `9/9` checks passed (`tests/test_site_integrity.py` + `tests/test_checkpoint_integrity.py`).

## 3. Việc Tiếp Theo (chưa làm)
- **Admin CMS đổi mật khẩu tạm** `***REDACTED_OLD_TEMP_PASSWORD***` tại `/quan-tri` -> tab `Đổi mật khẩu`.
- *(Tùy chọn)* Bật R2 + cấp quyền R2 cho token để tạo bucket `mastercareforpet-media`.
- **Cut-over DNS:** Khi anh test ưng ý trên `main.mastercareforpet.com`, trỏ domain `mastercareforpet.com` sang Worker này.
