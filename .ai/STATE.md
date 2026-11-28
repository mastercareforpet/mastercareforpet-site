# .ai/STATE.md — Hot-state handoff

**Checkpoint:** cb372b3 — Remove hacked spam categories (2026-11-23)
**Domain live:** main.mastercareforpet.com (Cloudflare Worker `mastercareforpet-site`)
**Domain goc (KHONG DONG VAO):** mastercareforpet.com — WordPress con hack, user chot bo qua

## 1. Phiên Hiện Tại
- **Them `<br>` xuong dong ro rang cho khoi "Lien he chung toi" footer** (43 file): dia chi / Hotline / Hotline dai ly / Email / Ma so thue moi dung tach dong rieng (truoc do HTML source co dong trong nhung browser gop thanh 1 dong lien tuc vi thieu `<br>`). Script: `cms/patch_footer_linebreaks.py` (luu y: text source dung `\u00a0` non-breaking space sau dau `:`, khong phai space thuong). Verify: `<br>` count = 4/file, deploy xong, curl voi cache-buster `?v=timestamp` xac nhan server co ban moi (CDN cache 1h co the con tra ban cu toi thieu them 1 gio).
- **Doi thong tin cong ty tren toan site** (43 file HTML, footer "Lien he chung toi" + 3 cho rieng le khac cau truc tai `lien-he.html`/`chinh-sach-bao-mat.html`/`chinh-sach-doi-tra.html`/`dieu-khoan.html`):
  - Ten cong ty: CONG TY TNHH TNT ROYAL GROUP -> CONG TY TRACH NHIEM HUU HAN MASTERCAREFORPET.
  - Dia chi dang ky: 26 Xo Viet Nghe Tinh, P.19, Q.Binh Thanh, TP.HCM -> 148 Nguyen Trai, Phuong Nha Trang, Tinh Khanh Hoa, Viet Nam.
  - GPKD -> doi nhan thanh "Ma so thue: 4202050339" (theo yeu cau anh, khong giu nhan GPKD cu).
  - Hotline (0776552555) GIU NGUYEN theo yeu cau anh (khong doi theo so trong ket qua tra cuu MST).
  - Rieng `chinh-sach-thanh-toan.html`: doi luon TEN CHU TAI KHOAN NGAN HANG + ngan hang + STK (Vietcombank CN Ky Dong / TNT Royal Group / STK 1033852601 -> Techcombank / CONG TY TRACH NHIEM HUU HAN MASTERCAREFORPET / STK 889967979).
  - Script: `cms/patch_update_company_info.py` (quet hang loat theo pattern chuan) + patch tay 3 bien the format khac (`lien-he.html`, `chinh-sach-bao-mat.html`, `chinh-sach-doi-tra.html`, `dieu-khoan.html` co case-insensitive khac "ROYAL GROUP" hoa/thuong).
  - Verify: `search_files` case-insensitive toan repo cho "TNT ROYAL GROUP|26 Xo Viet Nghe Tinh|0317593623|1033852601|CN Ky Dong" = 0 match. Deploy xong, curl live xac nhan ten/dia chi/MST/STK moi hien dung, khong con "TNT ROYAL" o dau.
- **Xoa section "TIN TUC MOI" GIA tren trang chu** (`index.html#section_937826189`): 3 the bai viet gia (cung noi dung spam da xoa khoi sidebar) + nut "Xem them san pham" lien sau. Xoa nguyen section (dong 2330-2459 cu). Script: `cms/patch_remove_homepage_fake_news_section.py`. Verify: section open/close 5/5, div open/close 491/491 (can bang). Deploy xong, curl live 0 match "Supply Chain Disruptions"/section id, section "GALLERY PHOTO" ke tiep van con nguyen.
- **Xoa widget "Bai viet moi" (flatsome_recent_posts) chua 5 bai viet GIA do hack** (tieu de tieng Anh/Ukraina ve supply-chain/household-move/online-dating, link deu tro ve chinh trang hien tai, khong phai bai thuc) khoi sidebar — 30 file (root + posts/). Script: `cms/patch_remove_fake_recent_posts.py`. Verify: `git show HEAD:tin-tuc.html` li_open/li_close truoc 80/53 (lech 27, pre-existing WP export), sau 75/48 (van lech 27 — khong tao lech moi, dung giam 5 cap <li></li> cua 5 bai spam). Deploy xong, curl live 0 match "flatsome_recent_posts".
- **tin-tuc.html: them khoi "Tin tuc moi"** fetch tu `/api/posts`, chen ngay dau vung noi dung chinh (truoc article tinh WordPress cu, giu nguyen article cu phia duoi). Chi sua 1 file `tin-tuc.html`, khong dong 29 file khac/widget sidebar lap.
- Da deploy: `npx wrangler deploy` (dung bien `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` export tu `.env.cf` CF_API_TOKEN/CF_ACCOUNT_ID — ten bien trong .env.cf KHONG khop ten wrangler can, phai export lai).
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
- Deploy: `cd cms && source ../.env.cf && export CLOUDFLARE_API_TOKEN="$CF_API_TOKEN" && export CLOUDFLARE_ACCOUNT_ID="$CF_ACCOUNT_ID" && npx wrangler deploy` (KHONG echo bien env ra terminal).

## 4. Việc Tiếp Theo (chưa làm)
- Admin CMS doi password tam `***REDACTED_OLD_TEMP_PASSWORD***` ngay qua UI moi (username `admin`, login tai `/quan-tri` -> tab "Doi mat khau").
- Upload anh qua R2 (hien dung URL tinh).
- Route `/shop/` dang dung file `shop.html` tinh — WordPress goc redirect loi 301 ve "/", khong anh huong du an nay nhung can tu quyet dinh co can route /shop/ rieng khong.
