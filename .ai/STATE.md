# .ai/STATE.md — Hot-state handoff

**Checkpoint:** cb372b3 — Remove hacked spam categories (2026-11-23)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, user chot bo qua

## 1. Phiên Hiện Tại
- Fix header responsive: icon hamburger mobile vo hinh (thieu CSS color cho `.mobile-nav.nav-left i`), menu rot dong 768-1024px (desktop nav + mobile nav cung hien). Fix bang 1 file override `assets/css/header-fix.css` + link chen vao 43 file HTML (khong sua file theme goc). Gỡ bằng cách xoá dòng `<link id='header-fix-css'...>` khỏi 43 file + xoá file CSS.
- Xoa text loi "WooCommerce not Found" lo ra sidebar mobile menu (tan du export WP), 43 file.
- Xoa 840 dong category rac hack (casino/gambling SEO poisoning: Donbet, Spinboss, Lizaro Casino, Allyspin...) khoi widget "Chuyen muc" sidebar, 30 file. Giu nguyen 8 category hop le (Bí quyết chăm sóc, Điểm bán đại lý/Petshop/Phòng khám, Kiến thức làm đẹp/thú cưng, Review sản phẩm, Tin tức).
- Da so sanh voi WordPress goc qua REA/curl: xac nhan site goc dang bi hack that (spam SEO casino chiem /tin-tuc/, user gia "administrator1" an boi CSS `tr#user-52{display:none}`, hidden link cloaking toi celsius-casino.pro, Google Ads tag la chen rieng). Chi tiet: `.ai/sketches/hack-technical-detail.html`.
- Setup Trio checkpoint (CodeGraph + AGENTS.md + .ai/STATE.md + PROJECT_STATE.json) lan dau cho repo nay.

## 2. Bằng Chứng Kiểm Thử
- `curl -sL main.mastercareforpet.com/posts/benh-parvo-o-cho.html` sau deploy → 0 match "Casino/Donbet/Allyspin", dung 8 cat-item hop le.
- `grep -rl "Casino" --include="*.html"` tren repo → 0 ket qua (ngoai .ai/sketches bao cao).
- Python check `<li>`/`<ul>` balance tren benh-parvo-o-cho.html, index.html, tin-tuc.html → can bang dung 100%.
- browser_exec click hamburger mobile 414px → menu mo dung, 4 muc, khong con "WooCommerce not Found".
- codegraph sync: 21 files, 281 nodes, 4035 edges — chua co test suite tu dong (du an khong co package.json/pytest, la site tinh + 1 Worker script).

## 3. Kien Truc Nhanh
- Site tinh 29 trang root + `posts/*.html` (25 bai) — moi file tu chua full `<head>`/`<header>` (khong co template/include chung).
- `cms/src/index.js` — Cloudflare Worker: route `/api/login`, `/api/logout`, `/api/me`, `/api/users` (admin only), `/api/posts` (CRUD + phan quyen admin/staff), `/bai-viet/:slug` (render dong tu D1), fallback serve static ASSETS (toan bo repo tru `.assetsignore`).
- D1 database `mastercareforpet-cms`: 3 bang `users`/`posts`/`sessions`. Password SHA-256 hash, khong luu plaintext.
- `cms/wrangler.toml`: `name = "mastercareforpet-site"` — deploy de vao WORKER DA CO SAN tu truoc (khong tao worker rieng) vi `main.mastercareforpet.com` da custom-domain-bind tu 2026-11-21.
- Deploy: `cd cms && source ../.env.cf && npx wrangler deploy` (KHONG echo bien env ra terminal).

## 4. Việc Tiếp Theo (chưa làm)
- Admin CMS doi password tam `***REDACTED_OLD_TEMP_PASSWORD***` (username `admin`, login tai `/quan-tri`).
- Nut doi password trong UI admin (hien phai sua truc tiep DB).
- Upload anh qua R2 (hien dung URL tinh).
- Route `/shop/` dang dung file `shop.html` tinh — WordPress goc redirect loi 301 ve "/", khong anh huong du an nay nhung can tu quyet dinh co can route /shop/ rieng khong.
