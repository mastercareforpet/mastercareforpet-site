// MasterCare For Pet - CMS & SEO Worker
// Routes:
//   GET  /quan-tri                -> trang dang nhap / dashboard
//   POST /api/login, /api/logout, /api/change-password, GET /api/me
//   GET/POST /api/users, POST /api/users/:id/toggle (admin)
//   GET/POST /api/posts, GET/PUT/DELETE /api/posts/:id
//   POST /api/upload              (auth) -> R2 (neu co binding MEDIA) hoac D1 media fallback
//   GET  /media/*                 -> phuc vu anh da upload
//   POST /api/track               -> ghi nhan click Zalo / Shopee (sendBeacon)
//   GET  /api/stats               (auth) -> thong ke click Zalo / Shopee
//   GET  /bai-viet/:slug          -> render bai viet dong dung chung shell Flatsome
//   301 Redirects + dynamic /sitemap.xml + /robots.txt -> seo-routes.js
//   /* khac                       -> fallback ve static ASSETS

import { POST_SHELL_PREFIX, POST_SHELL_SUFFIX } from "./post-shell.js";
import { handleSeoAndRedirects, POST_SLUGS } from "./seo-routes.js";
import { PRODUCT_SLUGS } from "./product-slugs.js";

const LEGACY_POST_SLUG_SET = new Set(POST_SLUGS);
function postPublicPath(slug) {
  return LEGACY_POST_SLUG_SET.has(slug) ? `/posts/${slug}.html` : `/bai-viet/${slug}`;
}
import { analyzePostSeo, getClientSeoScript, slugifyVi } from "./seo-analyzer.js";
import { PRODUCT_CATEGORIES, escapeHtml, sanitizeHtml, sanitizeUrl, formatVnd, productPage } from "./product-page.js";
import {
  hashPassword,
  verifyPassword,
  getClientIp,
  isSameOriginRequest,
  isJsonContentType,
  detectImageType,
  checkRateLimit,
  recordRateLimitHit,
  clearRateLimit,
  withSecurityHeaders,
} from "./security.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function readJsonBody(req) {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : null;
  } catch (_) {
    return null;
  }
}

function randomToken(bytes = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getCookie(req, name) {
  const cookie = req.headers.get("Cookie") || "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? match[1] : null;
}

async function getSessionUser(req, env) {
  const token = getCookie(req, "mc_session");
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.username, u.display_name, u.role, u.active
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > datetime('now')`
  )
    .bind(token)
    .first();
  if (!row || !row.active) return null;
  return row;
}

function sessionCookie(token) {
  const maxAge = 60 * 60 * 24 * 14;
  return `mc_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearSessionCookie() {
  return "mc_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const LOGIN_PAGE = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"><title>Đăng nhập quản trị - MasterCare For Pet</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box;}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:linear-gradient(135deg,#f1f5f9 0%,#e2e8f0 100%);display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;color:#0f172a;}
.box{background:#fff;padding:28px 26px 24px;border-radius:14px;box-shadow:0 12px 32px rgba(15,23,42,.1);width:100%;max-width:380px;border:1px solid #e2e8f0;}
.brand{display:flex;align-items:center;justify-content:center;margin-bottom:14px;}
.brand img{height:48px;width:auto;object-fit:contain;}
h1{font-size:18px;margin:0 0 6px;color:#1c3d5a;text-align:center;}
.sub{font-size:13px;color:#64748b;text-align:center;margin:0 0 18px;}
label{display:block;font-size:12px;font-weight:700;color:#334155;margin:12px 0 5px;}
.pw-wrap{position:relative;}
input{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;outline:none;transition:border-color .15s;}
input:focus{border-color:#1c3d5a;box-shadow:0 0 0 3px rgba(28,61,90,.1);}
.pw-wrap input{padding-right:54px;}
.pw-toggle{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;color:#475569;font-size:12px;font-weight:600;cursor:pointer;padding:4px 6px;width:auto;margin:0;}
.btn-login{width:100%;margin-top:18px;padding:11px;background:#1c3d5a;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;transition:background .15s;}
.btn-login:hover{background:#142d44;}
.err{color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:8px 10px;border-radius:8px;font-size:12.5px;margin-top:12px;display:none;}
.back{display:block;text-align:center;margin-top:16px;font-size:12.5px;color:#475569;text-decoration:none;}
.back:hover{color:#1c3d5a;text-decoration:underline;}
</style></head>
<body>
<div class="box">
  <div class="brand"><img src="/assets/images/Logo-MasterCare-For-Pet-Moi-09-1024x512.png" alt="MasterCare For Pet"></div>
  <h1>Quản trị nội dung</h1>
  <p class="sub">Đăng nhập bằng tài khoản nhân viên hoặc quản trị</p>
  <form id="f" novalidate>
    <label for="u">Tài khoản</label>
    <input id="u" name="username" autocomplete="username" placeholder="Nhập tên đăng nhập">
    <label for="p">Mật khẩu</label>
    <div class="pw-wrap">
      <input id="p" name="password" type="password" autocomplete="current-password" placeholder="Nhập mật khẩu">
      <button type="button" class="pw-toggle" id="pwToggle">Hiện</button>
    </div>
    <button type="submit" class="btn-login">Đăng nhập</button>
    <div class="err" id="err"></div>
  </form>
  <a class="back" href="/">&larr; Về trang chủ MasterCare For Pet</a>
</div>
<script>
const pwInput = document.getElementById('p');
document.getElementById('pwToggle').addEventListener('click', function(){
  const show = pwInput.type === 'password';
  pwInput.type = show ? 'text' : 'password';
  this.textContent = show ? 'Ẩn' : 'Hiện';
});
document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = document.getElementById('err');
  const fd = new FormData(e.target);
  const username = String(fd.get('username') || '').trim();
  const password = String(fd.get('password') || '');
  if (!username || !password) {
    err.textContent = 'Vui lòng nhập đầy đủ Tài khoản và Mật khẩu.';
    err.style.display = 'block';
    return;
  }
  err.style.display = 'none';
  const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({ username, password }), headers: {'Content-Type':'application/json'} });
  if (r.ok) { location.href = '/quan-tri'; }
  else { err.textContent = 'Sai tài khoản hoặc mật khẩu.'; err.style.display = 'block'; }
});
</script>
</body></html>`;

function dashboardPage(user) {
  const isAdmin = user.role === "admin";
  const productsTabIndex = 2;
  const statsTabIndex = 3;
  const leadsTabIndex = 4;
  const usersTabIndex = isAdmin ? 5 : -1;
  const pwTabIndex = isAdmin ? 6 : 5;
  const clientSeoFnCode = getClientSeoScript().replace(/<\/script>/gi, "<\\/script>");
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"><title>Quản trị - MasterCare For Pet</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box;}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:#f1f5f9;color:#0f172a;margin:0;}
header{background:#1c3d5a;color:#fff;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;box-shadow:0 2px 8px rgba(0,0,0,.08);}
.hdr-left{display:flex;align-items:center;gap:10px;}
.hdr-left b{font-size:14px;}
.hdr-actions{display:flex;align-items:center;gap:8px;}
.hdr-link{color:#e2e8f0;text-decoration:none;font-size:12.5px;padding:6px 10px;border-radius:6px;border:1px solid rgba(255,255,255,.25);}
.hdr-link:hover{background:rgba(255,255,255,.1);color:#fff;}
header button{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.3);color:#fff;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:12.5px;font-weight:600;}
header button:hover{background:rgba(255,255,255,.22);}
.wrap{max-width:1180px;margin:20px auto;padding:0 16px 32px;}
.tabs{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;}
.tab-btn{background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:600;color:#334155;cursor:pointer;transition:all .15s;}
.tab-btn.active{background:#1c3d5a;color:#fff;border-color:#1c3d5a;box-shadow:0 2px 8px rgba(28,61,90,.2);}
.panel{display:none;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px;box-shadow:0 2px 10px rgba(15,23,42,.04);}
.panel.active{display:block;}
#p0{background:transparent;border:none;padding:0;box-shadow:none;}
.wp-grid{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:16px;align-items:start;}
@media(max-width:900px){.wp-grid{grid-template-columns:1fr;}}
.wp-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:16px;box-shadow:0 2px 8px rgba(15,23,42,.04);}
.wp-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#1c3d5a;}
label{display:block;font-size:12.5px;font-weight:700;margin:10px 0 5px;color:#334155;}
input,select,textarea{width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;outline:none;font-family:inherit;background:#fff;color:#0f172a;}
input:focus,select:focus,textarea:focus{border-color:#1c3d5a;box-shadow:0 0 0 3px rgba(28,61,90,.08);}
.permalink-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;padding:6px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:12px;color:#475569;}
.permalink-row code{color:#1d4ed8;font-family:Consolas,monospace;font-size:12px;}
.permalink-row input{width:220px;max-width:100%;padding:4px 8px;font-size:12px;}
.toolbar{display:flex;gap:4px;border:1px solid #cbd5e1;border-bottom:none;border-radius:8px 8px 0 0;padding:7px;background:#f8fafc;flex-wrap:wrap;align-items:center;margin-top:10px;}
.toolbar button{height:28px;padding:0 10px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#1e293b;}
.toolbar button:hover{background:#f1f5f9;}
.editor{border:1px solid #cbd5e1;border-radius:0 0 8px 8px;min-height:260px;padding:14px;font-size:14px;line-height:1.6;overflow-y:auto;background:#fff;outline:none;}
.editor:empty::before{content:attr(data-placeholder);color:#94a3b8;pointer-events:none;display:block;}
.editor img{max-width:360px;display:block;margin:8px 0;border-radius:8px;}
.editor-stats{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:7px;font-size:12px;color:#64748b;}
.actions-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;}
.btn{display:inline-flex;align-items:center;justify-content:center;padding:9px 16px;border-radius:8px;border:none;font-size:13px;font-weight:700;cursor:pointer;}
.btn-block{width:100%;}
.btn-primary{background:#1c3d5a;color:#fff;}
.btn-primary:hover{background:#142d44;}
.btn-secondary{background:#e2e8f0;color:#0f172a;}
.btn-outline{background:#fff;color:#1c3d5a;border:1px solid #cbd5e1;}
.table-wrap{overflow-x:auto;}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px;min-width:680px;}
th,td{text-align:left;padding:9px 8px;border-bottom:1px solid #e2e8f0;vertical-align:middle;}
th{font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:.02em;}
.badge{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;}
.badge-admin{background:#1c3d5a;color:#fff;}
.badge-staff{background:#e2e8f0;color:#0f172a;}
.badge-draft{background:#fef3c7;color:#92400e;}
.badge-pub,.pill-good{background:#dcfce7;color:#166534;}
.pill-ok{background:#fef3c7;color:#92400e;}
.pill-bad{background:#fee2e2;color:#991b1b;}
.dot{width:9px;height:9px;border-radius:50%;display:inline-block;flex-shrink:0;}
.dot-good{background:#16a34a;}
.dot-ok{background:#f59e0b;}
.dot-bad{background:#dc2626;}
.msg{font-size:12.5px;margin-top:10px;color:#15803d;font-weight:600;line-height:1.45;}
a.act{color:#1d4ed8;font-size:12.5px;cursor:pointer;margin-right:10px;text-decoration:none;font-weight:600;}
a.del{color:#b91c1c;font-size:12.5px;cursor:pointer;font-weight:600;}
.kpi-row{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;}
.kpi{flex:1;min-width:150px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;}
.kpi .val{font-size:22px;font-weight:800;color:#1c3d5a;margin-top:4px;}
.kpi .lbl{font-size:12px;color:#64748b;}
/* WordPress Yoast SEO Metabox */
.seo-tabs{display:flex;gap:6px;border-bottom:1px solid #e2e8f0;margin-bottom:14px;flex-wrap:wrap;}
.seo-tab{padding:7px 12px;border:1px solid transparent;border-bottom:none;border-radius:8px 8px 0 0;background:#f8fafc;color:#475569;font-weight:700;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}
.seo-tab.active{background:#fff;border-color:#e2e8f0;color:#1c3d5a;margin-bottom:-1px;border-bottom:1px solid #fff;}
.serp-box{border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;background:#f8fafc;margin:12px 0;}
.serp-switch{display:flex;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap;}
.serp-switch button{border:1px solid #cbd5e1;background:#fff;border-radius:999px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;color:#334155;}
.serp-switch button.active{background:#1c3d5a;color:#fff;border-color:#1c3d5a;}
.serp-preview{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;max-width:600px;}
.serp-preview.mobile{max-width:360px;}
.serp-url{font-size:12px;color:#202124;margin-bottom:2px;word-break:break-all;}
.serp-title{font-size:17px;color:#1a0dab;font-weight:500;line-height:1.3;margin-bottom:3px;}
.serp-desc{font-size:13px;color:#4d5156;line-height:1.45;}
.meter-track{height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-top:5px;}
.meter-fill{height:100%;border-radius:999px;transition:width .2s,background-color .2s;}
.chk-grp{font-size:11.5px;font-weight:800;text-transform:uppercase;margin:12px 0 4px;letter-spacing:.03em;}
.chk-list{list-style:none;padding:0;margin:0;}
.chk-list li{display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-bottom:1px dashed #f1f5f9;font-size:13px;}
.chk-list li .dot{margin-top:5px;}
.chk-list li span{display:block;font-size:12px;color:#64748b;}
.cover-box{border:1.5px dashed #cbd5e1;border-radius:8px;padding:10px;background:#f8fafc;text-align:center;}
.cover-box img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px;margin-bottom:8px;display:none;}
.cover-empty{width:100%;aspect-ratio:16/9;border-radius:6px;background:#e2e8f0;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:12px;margin-bottom:8px;}
.modal-backdrop{display:none;position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:999;align-items:center;justify-content:center;padding:16px;}
.modal-backdrop.open{display:flex;}
.modal-card{background:#fff;border-radius:12px;width:100%;max-width:480px;padding:18px;box-shadow:0 20px 45px rgba(15,23,42,.25);max-height:80vh;display:flex;flex-direction:column;}
.link-pick-list{overflow-y:auto;margin-top:10px;border:1px solid #e2e8f0;border-radius:8px;max-height:280px;}
.link-pick-item{padding:8px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:12.5px;display:flex;justify-content:space-between;gap:8px;}
.link-pick-item:hover{background:#eff6ff;}
</style></head>
<body>
<header>
  <div class="hdr-left"><b>MasterCare For Pet &mdash; Quản trị (${escapeHtml(user.display_name)} &middot; ${escapeHtml(user.role)})</b></div>
  <div class="hdr-actions">
    <a class="hdr-link" href="/" target="_blank">Xem trang web &nearr;</a>
    <button onclick="logout()">Đăng xuất</button>
  </div>
</header>
<div class="wrap">
  <div class="tabs">
    <button class="tab-btn active" onclick="showTab(0)">Viết bài mới</button>
    <button class="tab-btn" onclick="showTab(1)">Bài viết &amp; Nháp</button>
    <button class="tab-btn" onclick="showTab(${productsTabIndex})">Sản phẩm</button>
    <button class="tab-btn" onclick="showTab(${statsTabIndex})">Thống kê Zalo / Shopee</button>
    <button class="tab-btn" onclick="showTab(${leadsTabIndex})">Khách đăng ký</button>
    ${isAdmin ? `<button class="tab-btn" onclick="showTab(${usersTabIndex})">Quản lý nhân viên</button>` : ""}
    <button class="tab-btn" onclick="showTab(${pwTabIndex})">Đổi mật khẩu</button>
  </div>

  <div class="panel active" id="p0">
    <div id="editBanner" style="display:none;background:#eff6ff;border:1px solid #bfdbfe;padding:9px 12px;border-radius:8px;font-size:12.5px;margin-bottom:12px;color:#1e40af;font-weight:600;"></div>
    <div id="postNotice" style="display:none;background:#f0fdf4;border:1px solid #bbf7d0;padding:10px 14px;border-radius:8px;font-size:13px;margin-bottom:12px;color:#166534;font-weight:600;"></div>
    <div class="wp-grid">
      <div>
        <div class="wp-card">
          <div class="wp-card-head">
            <span>1. Nội dung bài viết</span>
            <span style="font-size:12px;font-weight:600;color:#64748b;">Chuẩn trình soạn thảo WordPress</span>
          </div>
          <label for="title">Tiêu đề bài viết (H1)</label>
          <input id="title" placeholder="Nhập tiêu đề bài viết (nên chứa từ khóa chính)...">
          <div class="permalink-row">
            <span>Đường dẫn tĩnh:</span>
            <code id="permalinkPrefix">/bai-viet/</code>
            <input id="slug" placeholder="duong-dan-bai-viet">
          </div>
          <label>Nội dung bài viết</label>
          <div class="toolbar">
            <button type="button" onmousedown="event.preventDefault()" onclick="fmt('bold')"><b>B</b></button>
            <button type="button" onmousedown="event.preventDefault()" onclick="fmt('italic')"><i>I</i></button>
            <button type="button" onmousedown="event.preventDefault()" onclick="fmt('formatBlock','H2')">H2</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="fmt('formatBlock','H3')">H3</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="fmt('insertUnorderedList')">&bull; Danh sách</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="fmt('insertOrderedList')">1. Danh sách</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="triggerUpload()">Tải ảnh lên</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="insertImgUrl()">Ảnh (URL)</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="openInternalLinkModal()">Chèn link SP / nội bộ</button>
            <button type="button" onmousedown="event.preventDefault()" onclick="insertLink()">Chèn link ngoài</button>
            <input type="file" id="imgFileInput" accept="image/*" style="display:none">
          </div>
          <div class="editor" id="editor" contenteditable="true" data-placeholder="Nhập nội dung bài viết tại đây..."></div>
          <div class="editor-stats" id="editorStats">Số từ: 0 · H2/H3: 0 · Link nội bộ: 0 · Ảnh: 0</div>
        </div>

        <div class="wp-card">
          <div class="wp-card-head">
            <span>2. Đánh dấu kiểm tra chuẩn SEO (Kiểu WordPress Yoast SEO)</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="badge pill-bad" id="seoScoreBadge"><span class="dot dot-bad"></span> SEO: 0/100</span>
              <span class="badge pill-ok" id="readScoreBadge"><span class="dot dot-ok"></span> Đọc: Chưa đánh giá</span>
            </div>
          </div>

          <div class="seo-tabs">
            <button type="button" class="seo-tab active" onclick="switchSeoTab(0)"><span class="dot dot-bad" id="tabDot0"></span> Phân tích SEO (11 mục)</button>
            <button type="button" class="seo-tab" onclick="switchSeoTab(1)"><span class="dot dot-ok" id="tabDot1"></span> Khả năng đọc (4 mục)</button>
            <button type="button" class="seo-tab" onclick="switchSeoTab(2)">Mạng xã hội &amp; Schema</button>
          </div>

          <div id="seoTab0">
            <label for="focusKeyword">Từ khóa chính (Focus Keyphrase)</label>
            <input id="focusKeyword" placeholder="Ví dụ: bệnh parvo ở chó, sữa tắm cho chó poodle...">

            <div class="serp-box">
              <div class="serp-switch">
                <strong style="margin-right:auto;font-size:12.5px;color:#334155;">Xem trước trên Google (Snippet Preview)</strong>
                <button type="button" class="active" onclick="setSerpMode('desktop', this)">Máy tính</button>
                <button type="button" onclick="setSerpMode('mobile', this)">Điện thoại</button>
              </div>
              <div class="serp-preview" id="serpPreview">
                <div class="serp-url" id="serpUrl">https://main.mastercareforpet.com/bai-viet/bai-viet</div>
                <div class="serp-title" id="serpTitle">Tiêu đề bài viết - MasterCare For Pet</div>
                <div class="serp-desc" id="serpDesc">Nhập Meta Description để xem mô tả hiển thị trên kết quả tìm kiếm Google...</div>
              </div>

              <label for="seoTitle">Tiêu đề SEO (Title tag) &mdash; <span id="seoTitleCount">0/60 ký tự</span></label>
              <input id="seoTitle" placeholder="Để trống sẽ tự dùng Tiêu đề H1 ở trên">
              <div class="meter-track"><div class="meter-fill" id="seoTitleMeter" style="width:0%;background:#dc2626;"></div></div>

              <label for="metaDesc">Thẻ mô tả (Meta Description) &mdash; <span id="metaDescCount">0/160 ký tự</span></label>
              <textarea id="metaDesc" rows="2" placeholder="Viết 120–160 ký tự hấp dẫn, có chứa từ khóa chính..."></textarea>
              <div class="meter-track"><div class="meter-fill" id="metaDescMeter" style="width:0%;background:#dc2626;"></div></div>
            </div>

            <div id="seoChecksBox"></div>
          </div>

          <div id="seoTab1" style="display:none;">
            <div id="readChecksBox"></div>
          </div>

          <div id="seoTab2" style="display:none;">
            <ul class="chk-list" id="socialPreviewBox"></ul>
          </div>
        </div>
      </div>

      <div>
        <div class="wp-card">
          <div class="wp-card-head"><span>Đăng bài (Publish)</span></div>
          <div style="font-size:12.5px;display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
            <div><span class="dot dot-bad" id="sbSeoDot"></span> <b>SEO:</b> <span id="sbSeoText">Chưa kiểm tra</span></div>
            <div><span class="dot dot-ok" id="sbReadDot"></span> <b>Khả năng đọc:</b> <span id="sbReadText">Chưa kiểm tra</span></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn btn-primary btn-block" id="submitPostBtn" onclick="submitPost('published')">Đăng bài ngay</button>
            <button class="btn btn-secondary btn-block" id="saveDraftBtn" onclick="submitPost('draft')">Lưu nháp</button>
            <button class="btn btn-outline btn-block" type="button" onclick="previewPost()">Xem trước</button>
            <button class="btn btn-secondary btn-block" id="cancelEditBtn" style="display:none;" onclick="cancelEdit()">Hủy sửa</button>
          </div>
          <div class="msg" id="postMsg"></div>
        </div>

        <div class="wp-card">
          <div class="wp-card-head"><span>Chuyên mục</span></div>
          <select id="category">
            <option value="Tin tức">Tin tức</option>
            <option value="Kiến thức về thú cưng">Kiến thức về thú cưng</option>
            <option value="Bí quyết chăm sóc">Bí quyết chăm sóc</option>
          </select>
        </div>

        <div class="wp-card">
          <div class="wp-card-head"><span>Ảnh đại diện (Featured Image)</span></div>
          <div class="cover-box">
            <img id="coverPreviewImg" alt="">
            <div class="cover-empty" id="coverEmpty">Chưa có ảnh bìa (16:9)</div>
            <button type="button" class="btn btn-outline btn-block" style="margin-bottom:8px;" onclick="document.getElementById('coverFileInput').click()">Tải ảnh bìa (tự nén WebP)</button>
            <input type="file" id="coverFileInput" accept="image/*" style="display:none">
            <input id="coverUrl" placeholder="Hoặc dán URL ảnh bìa...">
            <label for="coverAlt" style="text-align:left;margin-top:8px;">Alt text ảnh bìa (chứa từ khóa)</label>
            <input id="coverAlt" placeholder="Mô tả ảnh đại diện bài viết...">
          </div>
        </div>
      </div>
    </div>

    <form id="previewForm" method="POST" action="/quan-tri/preview" target="_blank" style="display:none;">
      <input type="hidden" name="title" id="pvTitle">
      <input type="hidden" name="category" id="pvCat">
      <input type="hidden" name="content_html" id="pvContent">
      <input type="hidden" name="seo_title" id="pvSeoTitle">
      <input type="hidden" name="meta_description" id="pvMetaDesc">
      <input type="hidden" name="cover_image_url" id="pvCoverUrl">
      <input type="hidden" name="cover_image_alt" id="pvCoverAlt">
    </form>
  </div>

  <div class="modal-backdrop" id="linkModal">
    <div class="modal-card">
      <div class="wp-card-head" style="margin-bottom:8px;">
        <span>Chèn liên kết nội bộ MasterCare</span>
        <button type="button" class="btn btn-secondary" style="padding:4px 10px;" onclick="closeInternalLinkModal()">Đóng</button>
      </div>
      <input id="linkFilterInput" placeholder="Tìm nhanh sản phẩm hoặc trang (vd: sua-tam, parvo, poodle, shop)..." oninput="renderLinkPicker()">
      <div class="link-pick-list" id="linkPickList"></div>
    </div>
  </div>

  <div class="panel" id="p1">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1;align-items:center;">
        <input id="postSearchInput" placeholder="Tìm tiêu đề, từ khóa hoặc slug..." style="max-width:260px;margin:0;" oninput="renderPostsTable()">
        <select id="postFilterCat" style="max-width:200px;margin:0;" onchange="renderPostsTable()">
          <option value="">Tất cả chuyên mục</option>
          <option value="Tin tức">Tin tức</option>
          <option value="Kiến thức về thú cưng">Kiến thức về thú cưng</option>
          <option value="Bí quyết chăm sóc">Bí quyết chăm sóc</option>
        </select>
        <select id="postFilterStatus" style="max-width:150px;margin:0;" onchange="renderPostsTable()">
          <option value="">Tất cả trạng thái</option>
          <option value="published">Đã đăng</option>
          <option value="draft">Nháp</option>
        </select>
        <span id="postCountLabel" style="font-size:12.5px;color:#64748b;font-weight:600;"></span>
      </div>
      <button type="button" class="btn btn-primary" onclick="cancelEdit();showTab(0);">+ Viết bài mới</button>
    </div>
    <div class="msg" id="postsListMsg" style="margin:0 0 8px;"></div>
    <div class="table-wrap"><table id="postsTable"><tr><th>Tiêu đề</th><th>Chuyên mục</th><th>SEO</th><th>Đọc</th><th>Trạng thái</th><th>Tác giả</th><th>Ngày</th><th></th></tr></table></div>
  </div>

  <div class="panel" id="p${productsTabIndex}">
    <div class="wp-card" id="prodFormCard" style="display:none;">
      <div class="wp-card-head">
        <span id="prodFormTitle">Thêm sản phẩm mới</span>
        <button type="button" class="btn btn-secondary" style="padding:4px 10px;" onclick="cancelProductEdit()">Đóng</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div>
          <label for="prodTitle">Tên sản phẩm</label>
          <input id="prodTitle" placeholder="Nhập tên sản phẩm..." oninput="onProdTitleInput()">
        </div>
        <div>
          <label for="prodSlug">Đường dẫn tĩnh (/san-pham/...html)</label>
          <input id="prodSlug" placeholder="duong-dan-san-pham" oninput="prodSlugManual=true">
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 140px 110px;gap:12px;">
        <div>
          <label for="prodCat">Nhóm sản phẩm</label>
          <select id="prodCat">
            <option value="sua-tam-nuoc-hoa">Sữa tắm &amp; Nước hoa</option>
            <option value="ve-ran-tai-mat">Ve rận &amp; Tai Mắt</option>
            <option value="hat-dinh-duong">Hạt &amp; Dinh dưỡng</option>
            <option value="banh-thuong-say-kho">Bánh thưởng &amp; Sấy khô</option>
            <option value="phu-kien">Phụ kiện</option>
          </select>
        </div>
        <div>
          <label for="prodPrice">Giá niêm yết (VNĐ) <span id="prodPricePreview" style="color:#d32f2f;font-weight:700;"></span></label>
          <input id="prodPrice" type="number" min="0" step="1000" placeholder="139000" oninput="updateProdPricePreview()">
        </div>
        <div>
          <label for="prodStatus">Trạng thái</label>
          <select id="prodStatus">
            <option value="active">Đang bán</option>
            <option value="hidden">Đang ẩn</option>
          </select>
        </div>
        <div>
          <label for="prodSort">Thứ tự</label>
          <input id="prodSort" type="number" value="0">
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
        <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;">
          <input type="checkbox" id="prodFeatured" style="width:auto;margin:0;"> Hiện nổi bật trên trang chủ
        </label>
      </div>
      <div style="display:grid;grid-template-columns:1fr 180px;gap:12px;align-items:end;margin-top:6px;">
        <div>
          <label for="prodImg">Ảnh sản phẩm (URL hoặc tải lên WebP)</label>
          <input id="prodImg" placeholder="/assets/images/products/..." oninput="updateProdImgPreview()">
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="btn btn-secondary" style="width:100%;" onclick="document.getElementById('prodImgFile').click()">Tải ảnh lên</button>
          <input type="file" id="prodImgFile" accept="image/*" style="display:none" onchange="uploadProdImage(this)">
        </div>
      </div>
      <div id="prodImgPreviewBox" style="margin-top:8px;display:none;">
        <img id="prodImgPreview" src="" alt="Preview" style="width:88px;height:88px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div><label for="prodBrand">Thương hiệu</label><input id="prodBrand" placeholder="MasterCare For Pet"></div>
        <div><label for="prodPack">Quy cách</label><input id="prodPack" placeholder="100ml / 500g / ..."></div>
        <div><label for="prodPet">Đối tượng</label><input id="prodPet" placeholder="Dành cho Chó & Mèo"></div>
        <div><label for="prodOrigin">Tình trạng</label><input id="prodOrigin" placeholder="Chính hãng — Giao hàng toàn quốc"></div>
      </div>
      <label>Mô tả chi tiết sản phẩm (HTML)</label>
      <div class="toolbar">
        <button type="button" onclick="prodFmt('bold')"><b>B</b></button>
        <button type="button" onclick="prodFmt('italic')"><i>I</i></button>
        <button type="button" onclick="prodFmt('formatBlock','H3')">H3</button>
        <button type="button" onclick="prodFmt('insertUnorderedList')">&bull; Danh sách</button>
        <button type="button" onclick="prodFmt('insertOrderedList')">1. Danh sách</button>
        <button type="button" onclick="document.getElementById('prodDescImgFile').click()">Chèn ảnh</button>
        <input type="file" id="prodDescImgFile" accept="image/*" style="display:none" onchange="uploadProdDescImage(this)">
      </div>
      <div class="editor" id="prodDescEditor" contenteditable="true" style="min-height:180px;"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div><label for="prodSeoTitle">Tiêu đề SEO (tùy chọn)</label><input id="prodSeoTitle" placeholder="Mặc định lấy theo tên sản phẩm"></div>
        <div><label for="prodMetaDesc">Meta Description (tùy chọn)</label><input id="prodMetaDesc" placeholder="Mặc định tự tạo từ tên + giá + Zalo"></div>
      </div>
      <div class="actions-row" style="margin-top:12px;">
        <button type="button" class="btn btn-primary" onclick="saveProduct()">Lưu sản phẩm</button>
        <a id="prodViewLive" class="btn btn-secondary" href="#" target="_blank" style="display:none;text-decoration:none;">Xem trang sản phẩm &nearr;</a>
        <button type="button" class="btn btn-secondary" onclick="cancelProductEdit()">Hủy</button>
      </div>
      <div class="msg" id="prodMsg"></div>
    </div>

    <div class="wp-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1;">
          <input id="prodSearchInput" placeholder="Tìm tên hoặc slug sản phẩm..." style="max-width:260px;margin:0;" oninput="renderProductsTable()">
          <select id="prodFilterCat" style="max-width:200px;margin:0;" onchange="renderProductsTable()">
            <option value="">Tất cả 5 nhóm</option>
            <option value="sua-tam-nuoc-hoa">Sữa tắm &amp; Nước hoa</option>
            <option value="ve-ran-tai-mat">Ve rận &amp; Tai Mắt</option>
            <option value="hat-dinh-duong">Hạt &amp; Dinh dưỡng</option>
            <option value="banh-thuong-say-kho">Bánh thưởng &amp; Sấy khô</option>
            <option value="phu-kien">Phụ kiện</option>
          </select>
          <select id="prodFilterStatus" style="max-width:140px;margin:0;" onchange="renderProductsTable()">
            <option value="">Tất cả trạng thái</option>
            <option value="active">Đang bán</option>
            <option value="hidden">Đang ẩn</option>
          </select>
        </div>
        <button type="button" class="btn btn-primary" onclick="newProductForm()">+ Thêm sản phẩm mới</button>
      </div>
      <div class="table-wrap"><table id="productsTable"><tr><th>Ảnh</th><th>Tên sản phẩm</th><th>Nhóm</th><th>Giá</th><th>Trạng thái</th><th></th></tr></table></div>
    </div>
  </div>

  <div class="panel" id="p${statsTabIndex}">
    <div class="kpi-row" id="statsKpis"></div>
    <h3 style="font-size:14px;margin:14px 0 6px;">Top sản phẩm được bấm (30 ngày)</h3>
    <div class="table-wrap"><table id="statsTable"><tr><th>Sản phẩm</th><th>Zalo</th><th>Shopee</th><th>Tổng</th></tr></table></div>
  </div>

  <div class="panel" id="p${leadsTabIndex}">
    <h3 style="font-size:14px;margin:0 0 8px;">Danh sách khách hàng / đại lý đăng ký tư vấn</h3>
    <div class="table-wrap"><table id="leadsTable"><tr><th>Họ tên</th><th>SĐT</th><th>Sản phẩm / Địa chỉ</th><th>Nguồn</th><th>Trạng thái</th><th>Ngày</th><th></th></tr></table></div>
  </div>

  ${
    isAdmin
      ? `<div class="panel" id="p${usersTabIndex}">
    <label>Tên đăng nhập</label><input id="newUsername">
    <label>Mật khẩu</label><input id="newPassword" type="password">
    <label>Họ tên hiển thị</label><input id="newDisplay">
    <div class="actions-row"><button class="btn btn-primary" onclick="createUser()">+ Tạo tài khoản</button></div>
    <div class="msg" id="userMsg"></div>
    <div class="table-wrap"><table id="usersTable"><tr><th>Tài khoản</th><th>Họ tên</th><th>Vai trò</th><th></th></tr></table></div>
  </div>`
      : ""
  }

  <div class="panel" id="p${pwTabIndex}">
    <label>Mật khẩu hiện tại</label><input id="curPassword" type="password">
    <label>Mật khẩu mới</label><input id="newPasswordSelf" type="password">
    <label>Nhập lại mật khẩu mới</label><input id="newPasswordSelf2" type="password">
    <div class="actions-row"><button class="btn btn-primary" onclick="changePassword()">Đổi mật khẩu</button></div>
    <div class="msg" id="pwMsg"></div>
  </div>
</div>
<script>
${clientSeoFnCode}

var editingId = null;
var slugManuallyEdited = false;
var savedSelectionRange = null;
var seoTimer = null;
var PRODUCTS_TAB = ${productsTabIndex};
var USERS_TAB = ${usersTabIndex};
var STATS_TAB = ${statsTabIndex};
var LEADS_TAB = ${leadsTabIndex};
var IS_ADMIN = ${isAdmin ? "true" : "false"};
var PRODUCT_CAT_LABELS = ${JSON.stringify(PRODUCT_CATEGORIES)};
var allProductsCache = [];
var allPostsCache = [];
var LEGACY_POST_SLUGS = new Set(${JSON.stringify(POST_SLUGS)});
function postUrl(slug){ return LEGACY_POST_SLUGS.has(slug) ? '/posts/' + slug + '.html' : '/bai-viet/' + slug; }
var editingProdId = null;
var prodSlugManual = false;
var PRODUCT_SLUGS = ${JSON.stringify(PRODUCT_SLUGS)};
var INTERNAL_HUBS = [
  { label: "Trang chủ MasterCare For Pet", url: "/" },
  { label: "Cửa hàng 53 sản phẩm chính hãng", url: "/shop.html" },
  { label: "Tin tức & Cẩm nang chăm sóc", url: "/tin-tuc.html" },
  { label: "Kiến thức về thú cưng", url: "/kien-thuc-ve-thu-cung.html" },
  { label: "Bí quyết chăm sóc các bé", url: "/bi-quyet-cham-soc.html" },
  { label: "Liên hệ / Tư vấn đại lý", url: "/lien-he.html" }
].concat(PRODUCT_SLUGS.map(function(s){
  return { label: "Sản phẩm: " + s.replace(/-/g, " "), url: "/san-pham/" + s + ".html" };
}));

function showTab(i){
  document.querySelectorAll('.panel').forEach((p,idx)=>p.classList.toggle('active', idx===i));
  document.querySelectorAll('.tab-btn').forEach((b,idx)=>b.classList.toggle('active', idx===i));
  if(i===1) loadPosts();
  if(i===PRODUCTS_TAB) loadProducts();
  if(i===STATS_TAB) loadStats();
  if(i===LEADS_TAB) loadLeads();
  if(USERS_TAB>=0 && i===USERS_TAB) loadUsers();
}
function fmt(cmd, val){ document.getElementById('editor').focus(); document.execCommand(cmd, false, val); scheduleSeoCheck(); }
function insertHtmlAtCursor(htmlStr){
  var ed = document.getElementById('editor');
  ed.focus();
  if(savedSelectionRange){
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(savedSelectionRange);
  }
  document.execCommand('insertHTML', false, htmlStr);
  savedSelectionRange = null;
  scheduleSeoCheck();
}
function insertImgWithAlt(url){
  var defaultAlt = document.getElementById('focusKeyword').value.trim() || document.getElementById('title').value.trim() || 'MasterCare For Pet';
  var alt = prompt('Nhập mô tả ảnh (Alt text chuẩn SEO):', defaultAlt);
  if(alt === null) alt = defaultAlt;
  var safeUrl = String(url).replace(/"/g, '&quot;');
  var safeAlt = String(alt).replace(/"/g, '&quot;');
  insertHtmlAtCursor('<img src="' + safeUrl + '" alt="' + safeAlt + '">');
}
function insertImgUrl(){ const url = prompt('Dán URL ảnh:'); if(url) insertImgWithAlt(url); }
function insertLink(){ const url = prompt('Nhập đường dẫn (URL):'); if(url){ fmt('createLink', url); } }
function triggerUpload(){ document.getElementById('imgFileInput').click(); }

function openInternalLinkModal(){
  var sel = window.getSelection();
  if(sel && sel.rangeCount > 0){ savedSelectionRange = sel.getRangeAt(0).cloneRange(); }
  document.getElementById('linkFilterInput').value = '';
  renderLinkPicker();
  document.getElementById('linkModal').classList.add('open');
  document.getElementById('linkFilterInput').focus();
}
function closeInternalLinkModal(){ document.getElementById('linkModal').classList.remove('open'); }
function renderLinkPicker(){
  var q = document.getElementById('linkFilterInput').value.toLowerCase().trim();
  var box = document.getElementById('linkPickList');
  box.innerHTML = '';
  var list = INTERNAL_HUBS.filter(function(it){
    return !q || it.label.toLowerCase().indexOf(q) !== -1 || it.url.indexOf(q) !== -1;
  }).slice(0, 30);
  list.forEach(function(it){
    var row = document.createElement('div');
    row.className = 'link-pick-item';
    var sp1 = document.createElement('span'); sp1.textContent = it.label;
    var sp2 = document.createElement('code'); sp2.style.color = '#1d4ed8'; sp2.textContent = it.url;
    row.append(sp1, sp2);
    row.onclick = function(){
      var anchorText = (savedSelectionRange && savedSelectionRange.toString().trim()) || it.label.replace(/^Sản phẩm:\s*/i, '');
      closeInternalLinkModal();
      insertHtmlAtCursor('<a href="' + it.url + '">' + anchorText.replace(/</g, '&lt;') + '</a>');
    };
    box.appendChild(row);
  });
}

function switchSeoTab(idx){
  [0,1,2].forEach(function(i){ document.getElementById('seoTab'+i).style.display = i===idx ? 'block' : 'none'; });
  document.querySelectorAll('.seo-tab').forEach(function(b,i){ b.classList.toggle('active', i===idx); });
}
function setSerpMode(mode, btn){
  document.getElementById('serpPreview').classList.toggle('mobile', mode === 'mobile');
  document.querySelectorAll('.serp-switch button').forEach(function(b){ b.classList.remove('active'); });
  btn.classList.add('active');
}
function updateCoverPreview(){
  var url = document.getElementById('coverUrl').value.trim();
  var img = document.getElementById('coverPreviewImg');
  var emp = document.getElementById('coverEmpty');
  if(url){
    img.src = url;
    img.style.display = 'block';
    emp.style.display = 'none';
  } else {
    img.style.display = 'none';
    emp.style.display = 'flex';
  }
}

function statusLabel(st){ return st === 'good' ? 'Tốt' : st === 'ok' ? 'Khá' : 'Cần tối ưu'; }
function renderCheckList(checks){
  var bads = checks.filter(function(c){ return c.status === 'bad'; });
  var oks = checks.filter(function(c){ return c.status === 'ok'; });
  var goods = checks.filter(function(c){ return c.status === 'good'; });
  var groups = [
    { title: 'Cần khắc phục (' + bads.length + ')', color: '#dc2626', items: bads },
    { title: 'Cần cải thiện (' + oks.length + ')', color: '#d97706', items: oks },
    { title: 'Kết quả tốt (' + goods.length + ')', color: '#16a34a', items: goods }
  ];
  var wrap = document.createElement('div');
  groups.forEach(function(g){
    if(!g.items.length) return;
    var h = document.createElement('div');
    h.className = 'chk-grp'; h.style.color = g.color; h.textContent = g.title;
    wrap.appendChild(h);
    var ul = document.createElement('ul'); ul.className = 'chk-list';
    g.items.forEach(function(c){
      var li = document.createElement('li');
      var dot = document.createElement('span'); dot.className = 'dot dot-' + c.status;
      var txt = document.createElement('div');
      var b = document.createElement('b'); b.textContent = c.label + ': ';
      var sp = document.createElement('span'); sp.textContent = c.detail;
      txt.append(b, sp);
      li.append(dot, txt);
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
  });
  return wrap;
}

function runLiveSeoCheck(){
  var title = document.getElementById('title').value;
  var slugEl = document.getElementById('slug');
  if(!editingId && !slugManuallyEdited){
    slugEl.value = title.trim() ? slugifyVi(title) : '';
  }
  var payload = {
    title: title,
    slug: slugEl.value.trim(),
    seo_title: document.getElementById('seoTitle').value,
    meta_description: document.getElementById('metaDesc').value,
    focus_keyword: document.getElementById('focusKeyword').value,
    content_html: document.getElementById('editor').innerHTML,
    cover_image_url: document.getElementById('coverUrl').value,
    cover_image_alt: document.getElementById('coverAlt').value
  };
  var res = analyzePostSeo(payload);

  // Header & Sidebar SEO badges
  var sBadge = document.getElementById('seoScoreBadge');
  sBadge.className = 'badge pill-' + res.seo_status;
  sBadge.innerHTML = '<span class="dot dot-' + res.seo_status + '"></span> SEO: ' + res.seo_score + '/100';
  var rBadge = document.getElementById('readScoreBadge');
  rBadge.className = 'badge pill-' + res.readability_status;
  rBadge.innerHTML = '<span class="dot dot-' + res.readability_status + '"></span> Đọc: ' + statusLabel(res.readability_status);

  document.getElementById('tabDot0').className = 'dot dot-' + res.seo_status;
  document.getElementById('tabDot1').className = 'dot dot-' + res.readability_status;
  document.getElementById('sbSeoDot').className = 'dot dot-' + res.seo_status;
  document.getElementById('sbSeoText').textContent = statusLabel(res.seo_status) + ' (' + res.seo_score + '/100)';
  document.getElementById('sbReadDot').className = 'dot dot-' + res.readability_status;
  document.getElementById('sbReadText').textContent = statusLabel(res.readability_status);

  // Editor live counters
  var mins = Math.max(1, Math.round(res.stats.words / 180));
  document.getElementById('editorStats').textContent =
    'Số từ: ' + res.stats.words + ' · H2/H3: ' + res.stats.headings +
    ' · Đoạn: ' + res.stats.paragraphs + ' · Link nội bộ: ' + res.stats.internal_links +
    ' · Ảnh: ' + res.stats.images + ' · Mật độ từ khóa: ' + res.stats.density + '% · ~' + mins + ' phút đọc';

  // SERP Preview + Title/Meta meters
  document.getElementById('serpUrl').textContent = 'https://main.mastercareforpet.com/bai-viet/' + (res.effective_slug || 'bai-viet');
  document.getElementById('serpTitle').textContent = (res.effective_title || 'Tiêu đề bài viết') + ' - MasterCare For Pet';
  document.getElementById('serpDesc').textContent = res.effective_excerpt || 'Nhập Meta Description để xem trước kết quả hiển thị trên Google...';

  var tLen = (res.effective_title || '').length;
  var tColor = (tLen >= 30 && tLen <= 60) ? '#16a34a' : (tLen >= 20 && tLen <= 70) ? '#f59e0b' : '#dc2626';
  document.getElementById('seoTitleCount').textContent = tLen + '/60 ký tự';
  document.getElementById('seoTitleCount').style.color = tColor;
  var tMeter = document.getElementById('seoTitleMeter');
  tMeter.style.width = Math.min(100, Math.round((tLen / 60) * 100)) + '%';
  tMeter.style.backgroundColor = tColor;

  var dLen = payload.meta_description.trim().length;
  var dColor = (dLen >= 120 && dLen <= 160) ? '#16a34a' : (dLen >= 70 && dLen <= 170) ? '#f59e0b' : '#dc2626';
  document.getElementById('metaDescCount').textContent = dLen + '/160 ký tự';
  document.getElementById('metaDescCount').style.color = dColor;
  var dMeter = document.getElementById('metaDescMeter');
  dMeter.style.width = Math.min(100, Math.round((dLen / 160) * 100)) + '%';
  dMeter.style.backgroundColor = dColor;

  var seoBox = document.getElementById('seoChecksBox');
  seoBox.innerHTML = '';
  seoBox.appendChild(renderCheckList(res.seo_checks));

  var readBox = document.getElementById('readChecksBox');
  readBox.innerHTML = '';
  readBox.appendChild(renderCheckList(res.readability_checks));

  var socBox = document.getElementById('socialPreviewBox');
  socBox.innerHTML = '';
  [
    ['good', 'Open Graph (og:title / og:description)', (res.effective_title || '(Chưa có)') + ' — ' + (res.effective_excerpt || '(Tự trích đoạn)')],
    [payload.cover_image_url.trim() ? 'good' : 'ok', 'Ảnh chia sẻ Facebook / Zalo (og:image)', payload.cover_image_url.trim() || 'Chưa chọn ảnh bìa riêng (dùng ảnh mặc định banner).'],
    ['good', 'Schema JSON-LD (Article + BreadcrumbList)', 'Tự động gắn khi xem tại /bai-viet/' + (res.effective_slug || 'bai-viet')]
  ].forEach(function(item){
    var li = document.createElement('li');
    var dot = document.createElement('span'); dot.className = 'dot dot-' + item[0];
    var d = document.createElement('div');
    var b = document.createElement('b'); b.textContent = item[1] + ': ';
    var sp = document.createElement('span'); sp.textContent = item[2];
    d.append(b, sp); li.append(dot, d); socBox.appendChild(li);
  });
}

function scheduleSeoCheck(){
  if(seoTimer) clearTimeout(seoTimer);
  seoTimer = setTimeout(runLiveSeoCheck, 120);
}

['title','seoTitle','metaDesc','focusKeyword','coverUrl','coverAlt'].forEach(function(id){
  document.getElementById(id).addEventListener('input', function(){
    if(id === 'coverUrl') updateCoverPreview();
    scheduleSeoCheck();
  });
});
document.getElementById('slug').addEventListener('input', function(){
  slugManuallyEdited = true;
  scheduleSeoCheck();
});
document.getElementById('editor').addEventListener('input', scheduleSeoCheck);

document.getElementById('imgFileInput').addEventListener('change', async function(e){
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if(!file) return;
  const msg = document.getElementById('postMsg');
  msg.style.color = '#1e40af';
  msg.textContent = 'Đang nén và tải ảnh lên...';
  try {
    const data = await compressToWebP(file, 1200, 0.82);
    const r = await fetch('/api/upload', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ filename: file.name, content_type: data.type, data_base64: data.b64 })
    });
    const d = await r.json();
    if(r.ok && d.url){
      insertImgWithAlt(d.url);
      msg.style.color = '#15803d';
      msg.textContent = 'Đã chèn ảnh (' + d.storage + '): ' + d.url;
    } else {
      msg.style.color = '#b91c1c';
      msg.textContent = d.error || 'Lỗi tải ảnh lên';
    }
  } catch (err) {
    msg.style.color = '#b91c1c';
    msg.textContent = 'Không đọc được file ảnh';
  }
});

document.getElementById('coverFileInput').addEventListener('change', async function(e){
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if(!file) return;
  const msg = document.getElementById('postMsg');
  msg.style.color = '#1e40af';
  msg.textContent = 'Đang nén ảnh bìa WebP...';
  try {
    const data = await compressToWebP(file, 960, 0.84);
    const r = await fetch('/api/upload', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ filename: file.name, content_type: data.type, data_base64: data.b64 })
    });
    const d = await r.json();
    if(r.ok && d.url){
      document.getElementById('coverUrl').value = d.url;
      if(!document.getElementById('coverAlt').value.trim()){
        document.getElementById('coverAlt').value = document.getElementById('focusKeyword').value.trim() || document.getElementById('title').value.trim();
      }
      updateCoverPreview();
      scheduleSeoCheck();
      msg.style.color = '#15803d';
      msg.textContent = 'Đã tải ảnh bìa: ' + d.url;
    } else {
      msg.style.color = '#b91c1c';
      msg.textContent = d.error || 'Lỗi tải ảnh bìa';
    }
  } catch (err) {
    msg.style.color = '#b91c1c';
    msg.textContent = 'Không đọc được file ảnh bìa';
  }
});

function compressToWebP(file, maxW, quality){
  return new Promise(function(resolve, reject){
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = function(){
      URL.revokeObjectURL(url);
      let w = img.width, h = img.height;
      if(w > maxW){ h = Math.round(h * maxW / w); w = maxW; }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      let outType = 'image/webp';
      let dataUrl = canvas.toDataURL(outType, quality);
      if(!dataUrl.startsWith('data:image/webp')){
        outType = 'image/jpeg';
        dataUrl = canvas.toDataURL(outType, quality);
      }
      resolve({ type: outType, b64: dataUrl.split(',')[1] });
    };
    img.onerror = reject;
    img.src = url;
  });
}

async function logout(){ await fetch('/api/logout', {method:'POST'}); location.href='/quan-tri'; }

function previewPost(){
  document.getElementById('pvTitle').value = document.getElementById('title').value.trim() || '(Chưa đặt tiêu đề)';
  document.getElementById('pvCat').value = document.getElementById('category').value;
  document.getElementById('pvContent').value = document.getElementById('editor').innerHTML;
  document.getElementById('pvSeoTitle').value = document.getElementById('seoTitle').value.trim();
  document.getElementById('pvMetaDesc').value = document.getElementById('metaDesc').value.trim();
  document.getElementById('pvCoverUrl').value = document.getElementById('coverUrl').value.trim();
  document.getElementById('pvCoverAlt').value = document.getElementById('coverAlt').value.trim();
  document.getElementById('previewForm').submit();
}

function cancelEdit(){
  editingId = null;
  slugManuallyEdited = false;
  document.getElementById('editBanner').style.display='none';
  document.getElementById('cancelEditBtn').style.display='none';
  document.getElementById('submitPostBtn').textContent='Đăng bài ngay';
  document.getElementById('permalinkPrefix').textContent='/bai-viet/';
  ['title','slug','focusKeyword','seoTitle','metaDesc','coverUrl','coverAlt'].forEach(function(id){
    document.getElementById(id).value='';
  });
  document.getElementById('editor').innerHTML='';
  updateCoverPreview();
  runLiveSeoCheck();
}

async function editPost(id){
  try {
    const r = await fetch('/api/posts/' + id);
    const p = await r.json().catch(()=>({}));
    if(!r.ok){ alert(p.error || 'Không tải được bài viết (HTTP ' + r.status + ')'); return; }
    editingId = p.id;
    slugManuallyEdited = true;
    document.getElementById('title').value = p.title || '';
    document.getElementById('slug').value = p.slug || '';
    document.getElementById('permalinkPrefix').textContent = LEGACY_POST_SLUGS.has(p.slug) ? '/posts/' : '/bai-viet/';
    document.getElementById('focusKeyword').value = p.focus_keyword || '';
    document.getElementById('seoTitle').value = p.seo_title || '';
    document.getElementById('metaDesc').value = p.meta_description || '';
    document.getElementById('coverUrl').value = p.cover_image_url || '';
    document.getElementById('coverAlt').value = p.cover_image_alt || '';
    updateCoverPreview();
    const sel = document.getElementById('category');
    for(let i=0;i<sel.options.length;i++){
      if(sel.options[i].value === p.category){ sel.selectedIndex = i; break; }
    }
    document.getElementById('editor').innerHTML = p.content_html || '';
    const b = document.getElementById('editBanner');
    b.textContent = 'Đang sửa ' + (p.status === 'draft' ? 'bản nháp' : 'bài viết') + ' #' + p.id + ': ' + p.title;
    b.style.display = 'block';
    document.getElementById('postNotice').style.display = 'none';
    document.getElementById('postMsg').textContent = '';
    document.getElementById('submitPostBtn').textContent = p.status === 'draft' ? 'Xuất bản bài này' : 'Lưu cập nhật';
    document.getElementById('cancelEditBtn').style.display = 'inline-block';
    showTab(0);
    try { runLiveSeoCheck(); } catch (_) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    alert('Lỗi kết nối khi tải bài viết: ' + (err && err.message ? err.message : 'Vui lòng thử lại'));
  }
}

async function submitPost(status){
  const targetStatus = status === 'draft' ? 'draft' : 'published';
  const title = document.getElementById('title').value.trim();
  const slug = document.getElementById('slug').value.trim();
  const category = document.getElementById('category').value;
  const rawHtml = document.getElementById('editor').innerHTML;
  const content_html = rawHtml === '<p>Nội dung bài viết...</p>' ? '' : rawHtml;
  const focus_keyword = document.getElementById('focusKeyword').value.trim();
  const seo_title = document.getElementById('seoTitle').value.trim();
  const meta_description = document.getElementById('metaDesc').value.trim();
  const cover_image_url = document.getElementById('coverUrl').value.trim();
  const cover_image_alt = document.getElementById('coverAlt').value.trim();
  const msg = document.getElementById('postMsg');
  const notice = document.getElementById('postNotice');
  if(!title){
    msg.style.color = '#b91c1c';
    msg.textContent = 'Vui lòng nhập tiêu đề bài viết';
    notice.style.display = 'block';
    notice.style.background = '#fef2f2';
    notice.style.borderColor = '#fecaca';
    notice.style.color = '#b91c1c';
    notice.textContent = 'Vui lòng nhập tiêu đề bài viết trước khi lưu.';
    document.getElementById('title').focus();
    return;
  }
  const pubBtn = document.getElementById('submitPostBtn');
  const draftBtn = document.getElementById('saveDraftBtn');
  const prevPubText = pubBtn.textContent;
  const prevDraftText = draftBtn.textContent;
  pubBtn.disabled = true;
  draftBtn.disabled = true;
  if(targetStatus === 'draft') draftBtn.textContent = 'Đang lưu nháp...';
  else pubBtn.textContent = 'Đang lưu bài...';
  msg.style.color = '#1e40af';
  msg.textContent = 'Đang gửi dữ liệu...';

  try {
    const isEditing = Boolean(editingId);
    const method = isEditing ? 'PUT' : 'POST';
    const endpoint = isEditing ? '/api/posts/' + editingId : '/api/posts';
    const r = await fetch(endpoint, { method, headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ title, slug, category, content_html, focus_keyword, seo_title, meta_description, cover_image_url, cover_image_alt, status: targetStatus }) });
    const rawText = await r.text();
    let d = {};
    try { d = JSON.parse(rawText); } catch (_) { d = { error: rawText || ('Lỗi máy chủ (HTTP ' + r.status + ')') }; }
    if(r.ok){
      const liveHref = postUrl(d.slug);
      const label = targetStatus === 'draft' ? 'Đã lưu nháp: ' : (isEditing ? 'Đã cập nhật bài viết: ' : 'Đã đăng bài mới: ');
      function fillStatusBox(el){
        el.innerHTML = '';
        const txt = document.createTextNode(label + d.slug + ' ');
        const link = document.createElement('a');
        link.href = liveHref;
        link.target = '_blank';
        link.style.marginRight = '10px';
        link.textContent = targetStatus === 'draft' ? '(Xem trước nháp)' : '(Mở bài viết ↗)';
        const listBtn = document.createElement('a');
        listBtn.href = '#';
        listBtn.className = 'act';
        listBtn.textContent = 'Xem danh sách bài viết';
        listBtn.onclick = function(ev){ ev.preventDefault(); showTab(1); };
        el.append(txt, link, listBtn);
      }
      msg.style.color='#15803d';
      fillStatusBox(msg);
      notice.style.display = 'block';
      notice.style.background = '#f0fdf4';
      notice.style.borderColor = '#bbf7d0';
      notice.style.color = '#166534';
      fillStatusBox(notice);
      if(targetStatus === 'published' && typeof d.seo_score === 'number' && d.seo_score < 70){
        const warn = document.createElement('div');
        warn.style.color = '#b45309';
        warn.style.marginTop = '4px';
        warn.textContent = 'Gợi ý SEO: bài đang đạt ' + d.seo_score + '/100 điểm — có thể tối ưu thêm theo bảng đánh dấu bên trái.';
        msg.appendChild(warn);
      }
      if(targetStatus === 'draft'){
        editingId = d.id || editingId;
        slugManuallyEdited = true;
        const b = document.getElementById('editBanner');
        b.textContent = 'Đang sửa bản nháp #' + editingId + ': ' + title;
        b.style.display = 'block';
        pubBtn.textContent = 'Xuất bản bài này';
        document.getElementById('cancelEditBtn').style.display = 'inline-block';
      } else {
        cancelEdit();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const errText = d.error || ('Có lỗi xảy ra (HTTP ' + r.status + ')');
      msg.style.color='#b91c1c';
      msg.textContent = errText;
      notice.style.display = 'block';
      notice.style.background = '#fef2f2';
      notice.style.borderColor = '#fecaca';
      notice.style.color = '#b91c1c';
      notice.textContent = 'Không lưu được bài viết: ' + errText;
    }
  } catch (err) {
    const errText = 'Lỗi kết nối máy chủ: ' + (err && err.message ? err.message : 'Vui lòng thử lại');
    msg.style.color='#b91c1c';
    msg.textContent = errText;
    notice.style.display = 'block';
    notice.style.background = '#fef2f2';
    notice.style.borderColor = '#fecaca';
    notice.style.color = '#b91c1c';
    notice.textContent = errText;
  } finally {
    pubBtn.disabled = false;
    draftBtn.disabled = false;
    if(draftBtn.textContent === 'Đang lưu nháp...') draftBtn.textContent = prevDraftText;
    if(pubBtn.textContent === 'Đang lưu bài...') pubBtn.textContent = editingId ? 'Xuất bản bài này' : 'Đăng bài ngay';
  }
}

async function publishPost(id){
  try {
    const r = await fetch('/api/posts/' + id + '/publish', { method:'POST' });
    if(!r.ok){ const d = await r.json().catch(()=>({})); alert(d.error || 'Không xuất bản được'); }
    loadPosts();
  } catch (err) {
    alert('Lỗi kết nối khi xuất bản bài viết');
  }
}

async function loadPosts(){
  const msg = document.getElementById('postsListMsg');
  msg.style.color = '#1e40af';
  msg.textContent = 'Đang tải danh sách bài viết...';
  try {
    const r = await fetch('/api/posts?include_drafts=1');
    const data = await r.json().catch(()=>null);
    if(!r.ok || !Array.isArray(data)){
      msg.style.color = '#b91c1c';
      msg.textContent = (data && data.error) || ('Không tải được danh sách bài viết (HTTP ' + r.status + ')');
      return;
    }
    allPostsCache = data;
    msg.textContent = '';
    renderPostsTable();
  } catch (err) {
    msg.style.color = '#b91c1c';
    msg.textContent = 'Lỗi kết nối khi tải danh sách bài viết.';
  }
}

function renderPostsTable(){
  const q = (document.getElementById('postSearchInput').value || '').toLowerCase().trim();
  const catF = document.getElementById('postFilterCat').value;
  const stF = document.getElementById('postFilterStatus').value;
  const tbl = document.getElementById('postsTable');
  tbl.innerHTML = '<tr><th>Tiêu đề</th><th>Chuyên mục</th><th>SEO</th><th>Đọc</th><th>Trạng thái</th><th>Tác giả</th><th>Ngày</th><th></th></tr>';
  const filtered = allPostsCache.filter(function(p){
    if(catF && p.category !== catF) return false;
    if(stF && p.status !== stF) return false;
    if(q){
      const hay = ((p.title||'') + ' ' + (p.slug||'') + ' ' + (p.focus_keyword||'')).toLowerCase();
      if(hay.indexOf(q) === -1) return false;
    }
    return true;
  });
  const cntEl = document.getElementById('postCountLabel');
  if(cntEl) cntEl.textContent = 'Hiển thị ' + filtered.length + ' / ' + allPostsCache.length + ' bài';
  if(!filtered.length){
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 8;
    td.style.cssText = 'text-align:center;color:#64748b;padding:20px 8px;';
    td.textContent = allPostsCache.length ? 'Không tìm thấy bài viết khớp bộ lọc.' : 'Chưa có bài viết nào. Bấm "+ Viết bài mới" để bắt đầu.';
    tr.appendChild(td);
    tbl.appendChild(tr);
    return;
  }
  filtered.forEach(p => {
    const tr = document.createElement('tr');
    const href = postUrl(p.slug);
    const td1 = document.createElement('td');
    const a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.style.cssText = 'color:#1c3d5a;font-weight:600;text-decoration:none;';
    a.textContent = p.title;
    td1.appendChild(a);
    if(p.focus_keyword){
      const kw = document.createElement('div');
      kw.style.fontSize = '11.5px'; kw.style.color = '#64748b';
      kw.textContent = 'Từ khóa: ' + p.focus_keyword;
      td1.appendChild(kw);
    }
    const tdCat = document.createElement('td'); tdCat.textContent = p.category || '';
    const tdSeo = document.createElement('td');
    const sc = Number(p.seo_score || 0);
    const sSt = sc >= 80 ? 'good' : sc >= 50 ? 'ok' : 'bad';
    const seoPill = document.createElement('span');
    seoPill.className = 'badge pill-' + sSt;
    seoPill.innerHTML = '<span class="dot dot-' + sSt + '"></span> ' + sc + '%';
    tdSeo.appendChild(seoPill);

    const tdRead = document.createElement('td');
    const rSt = p.readability_status === 'good' || p.readability_status === 'bad' ? p.readability_status : 'ok';
    const rDot = document.createElement('span');
    rDot.className = 'dot dot-' + rSt;
    rDot.title = 'Khả năng đọc: ' + statusLabel(rSt);
    tdRead.appendChild(rDot);

    const tdSt = document.createElement('td');
    const sp = document.createElement('span');
    const isDraft = p.status === 'draft';
    sp.className = 'badge ' + (isDraft ? 'badge-draft' : 'badge-pub');
    sp.textContent = isDraft ? 'Nháp' : 'Đã đăng';
    tdSt.appendChild(sp);
    const td2 = document.createElement('td'); td2.textContent = p.author_name || '';
    const td3 = document.createElement('td'); td3.textContent = (p.created_at || '').slice(0, 10);
    const td4 = document.createElement('td');
    td4.style.whiteSpace = 'nowrap';
    const viewA = document.createElement('a');
    viewA.className = 'act'; viewA.href = href; viewA.target = '_blank';
    viewA.textContent = isDraft ? 'Xem trước' : 'Xem';
    const editA = document.createElement('a');
    editA.className = 'act'; editA.href = '#'; editA.textContent = 'Sửa';
    editA.onclick = function(ev){ ev.preventDefault(); editPost(p.id); };
    td4.append(viewA, editA);
    if(isDraft){
      const pubA = document.createElement('a');
      pubA.className = 'act'; pubA.href = '#'; pubA.style.color = '#15803d'; pubA.textContent = 'Xuất bản';
      pubA.onclick = function(ev){ ev.preventDefault(); publishPost(p.id); };
      td4.appendChild(pubA);
    }
    if(IS_ADMIN){
      const delA = document.createElement('a');
      delA.className = 'del'; delA.href = '#'; delA.textContent = 'Xóa';
      delA.onclick = function(ev){ ev.preventDefault(); delPost(p.id); };
      td4.appendChild(delA);
    }
    tr.append(td1, tdCat, tdSeo, tdRead, tdSt, td2, td3, td4);
    tbl.appendChild(tr);
  });
}

async function delPost(id){
  if(!confirm('Xóa vĩnh viễn bài viết này?')) return;
  try {
    const r = await fetch('/api/posts/'+id, {method:'DELETE'});
    if(!r.ok){ const d = await r.json().catch(()=>({})); alert(d.error || 'Không xóa được'); }
    loadPosts();
  } catch (err) {
    alert('Lỗi kết nối khi xóa bài viết');
  }
}

async function loadStats(){
  const r = await fetch('/api/stats');
  if(!r.ok) return;
  const d = await r.json();
  const box = document.getElementById('statsKpis');
  box.innerHTML = '';
  [
    ['Zalo (7 ngày)', d.zalo_7d],
    ['Shopee (7 ngày)', d.shopee_7d],
    ['Zalo (30 ngày)', d.zalo_30d],
    ['Shopee (30 ngày)', d.shopee_30d]
  ].forEach(function(item){
    const div = document.createElement('div'); div.className='kpi';
    const lbl = document.createElement('div'); lbl.className='lbl'; lbl.textContent=item[0];
    const val = document.createElement('div'); val.className='val'; val.textContent=String(item[1] || 0);
    div.append(lbl, val); box.appendChild(div);
  });
  const tbl = document.getElementById('statsTable');
  tbl.innerHTML = '<tr><th>Sản phẩm</th><th>Zalo</th><th>Shopee</th><th>Tổng</th></tr>';
  (d.top_products || []).forEach(function(row){
    const tr = document.createElement('tr');
    ['product_name','zalo_cnt','shopee_cnt','total_cnt'].forEach(function(k){
      const td = document.createElement('td');
      td.textContent = row[k] == null ? '' : String(row[k]);
      tr.appendChild(td);
    });
    tbl.appendChild(tr);
  });
}

async function loadLeads(){
  const r = await fetch('/api/leads');
  if(!r.ok) return;
  const rows = await r.json();
  const tbl = document.getElementById('leadsTable');
  tbl.innerHTML = '<tr><th>Họ tên</th><th>SĐT</th><th>Sản phẩm / Địa chỉ</th><th>Nguồn</th><th>Trạng thái</th><th>Ngày</th><th></th></tr>';
  rows.forEach(function(it){
    const tr = document.createElement('tr');
    const detail = [it.product_name ? (it.product_name + ' x' + (it.quantity || 1)) : '', it.address || ''].filter(Boolean).join(' - ');
    [it.name, it.phone, detail, it.source_page, it.status === 'contacted' ? 'Đã liên hệ' : 'Mới', it.created_at].forEach(function(val){
      const td = document.createElement('td');
      td.textContent = val || '';
      tr.appendChild(td);
    });
    const tdAct = document.createElement('td');
    const a = document.createElement('a');
    a.className = 'act';
    a.textContent = it.status === 'contacted' ? 'Mở lại' : 'Đã liên hệ';
    a.onclick = async function(){ await fetch('/api/leads/' + it.id + '/toggle', {method:'POST'}); loadLeads(); };
    tdAct.appendChild(a);
    tr.appendChild(tdAct);
    tbl.appendChild(tr);
  });
}

async function createUser(){
  const username = document.getElementById('newUsername').value.trim();
  const password = document.getElementById('newPassword').value;
  const display_name = document.getElementById('newDisplay').value.trim();
  const r = await fetch('/api/users', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username, password, display_name }) });
  const d = await r.json();
  const el = document.getElementById('userMsg');
  if(r.ok){ el.style.color='#15803d'; el.textContent='Đã tạo tài khoản '+username; loadUsers(); }
  else { el.style.color='#b91c1c'; el.textContent = d.error || 'Lỗi'; }
}

async function loadUsers(){
  const r = await fetch('/api/users');
  const items = await r.json();
  const tbl = document.getElementById('usersTable');
  tbl.innerHTML = '<tr><th>Tài khoản</th><th>Họ tên</th><th>Vai trò</th><th></th></tr>';
  items.forEach(u => {
    const tr = document.createElement('tr');
    const t1 = document.createElement('td'); t1.textContent = u.username;
    const t2 = document.createElement('td'); t2.textContent = u.display_name;
    const t3 = document.createElement('td');
    const sp = document.createElement('span');
    sp.className = 'badge badge-' + (u.role === 'admin' ? 'admin' : 'staff');
    sp.textContent = u.role;
    t3.appendChild(sp);
    const t4 = document.createElement('td');
    if(u.role !== 'admin'){
      const a = document.createElement('a');
      a.className='del'; a.textContent = u.active ? 'Khóa' : 'Mở khóa';
      a.onclick = function(){ toggleUser(u.id); };
      t4.appendChild(a);
    }
    tr.append(t1, t2, t3, t4);
    tbl.appendChild(tr);
  });
}

async function toggleUser(id){
  await fetch('/api/users/'+id+'/toggle', {method:'POST'});
  loadUsers();
}

async function changePassword(){
  const current_password = document.getElementById('curPassword').value;
  const new_password = document.getElementById('newPasswordSelf').value;
  const new_password2 = document.getElementById('newPasswordSelf2').value;
  const el = document.getElementById('pwMsg');
  if(!current_password || !new_password){ el.style.color='#b91c1c'; el.textContent='Nhập đầy đủ mật khẩu'; return; }
  if(new_password !== new_password2){ el.style.color='#b91c1c'; el.textContent='Mật khẩu mới nhập lại không khớp'; return; }
  const r = await fetch('/api/change-password', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ current_password, new_password }) });
  const d = await r.json();
  if(r.ok){
    el.style.color='#15803d'; el.textContent='Đã đổi mật khẩu thành công';
    document.getElementById('curPassword').value=''; document.getElementById('newPasswordSelf').value=''; document.getElementById('newPasswordSelf2').value='';
  } else {
    el.style.color='#b91c1c'; el.textContent = d.error || 'Lỗi';
  }
}
function prodFmt(cmd, val){ document.getElementById('prodDescEditor').focus(); document.execCommand(cmd, false, val); }
function onProdTitleInput(){
  if(!editingProdId && !prodSlugManual){
    document.getElementById('prodSlug').value = slugifyVi(document.getElementById('prodTitle').value);
  }
}
function updateProdPricePreview(){
  const n = Math.max(0, Math.round(Number(document.getElementById('prodPrice').value) || 0));
  document.getElementById('prodPricePreview').textContent = n ? '(' + n.toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.') + '₫)' : '(Liên hệ)';
}
function updateProdImgPreview(){
  const u = document.getElementById('prodImg').value.trim();
  const box = document.getElementById('prodImgPreviewBox');
  const img = document.getElementById('prodImgPreview');
  if(u){ img.src = u.startsWith('http') || u.startsWith('/') ? u : '/' + u; box.style.display='block'; }
  else { box.style.display='none'; }
}
async function uploadProdImage(input){
  const file = input.files && input.files[0];
  input.value = '';
  if(!file) return;
  const el = document.getElementById('prodMsg');
  el.style.color='#1e40af'; el.textContent='Đang nén & tải ảnh WebP...';
  try{
    const { type, b64 } = await compressToWebP(file, 900, 0.85);
    const r = await fetch('/api/upload', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ filename: file.name, content_type: type, data_base64: b64 })
    });
    const d = await r.json();
    if(r.ok && d.url){
      document.getElementById('prodImg').value = d.url;
      updateProdImgPreview();
      el.style.color='#15803d'; el.textContent='Đã tải ảnh: ' + d.url;
    } else {
      el.style.color='#b91c1c'; el.textContent = d.error || 'Lỗi tải ảnh';
    }
  }catch(e){ el.style.color='#b91c1c'; el.textContent='Lỗi xử lý ảnh'; }
}
async function uploadProdDescImage(input){
  const file = input.files && input.files[0];
  input.value = '';
  if(!file) return;
  try{
    const { type, b64 } = await compressToWebP(file, 1000, 0.82);
    const r = await fetch('/api/upload', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ filename: file.name, content_type: type, data_base64: b64 })
    });
    const d = await r.json();
    if(r.ok && d.url){
      document.getElementById('prodDescEditor').focus();
      var safeU = String(d.url).replace(/"/g, '&quot;');
      var safeA = String(document.getElementById('prodTitle').value.trim() || 'MasterCare').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      document.execCommand('insertHTML', false, '<img src="' + safeU + '" alt="' + safeA + '">');
    }
  }catch(e){}
}
function newProductForm(){
  editingProdId = null;
  prodSlugManual = false;
  document.getElementById('prodFormTitle').textContent = 'Thêm sản phẩm mới';
  document.getElementById('prodTitle').value = '';
  document.getElementById('prodSlug').value = '';
  document.getElementById('prodCat').value = 'sua-tam-nuoc-hoa';
  document.getElementById('prodPrice').value = '';
  document.getElementById('prodStatus').value = 'active';
  document.getElementById('prodSort').value = '0';
  document.getElementById('prodFeatured').checked = false;
  document.getElementById('prodImg').value = '';
  document.getElementById('prodBrand').value = 'MasterCare For Pet';
  document.getElementById('prodPack').value = 'Tiêu chuẩn chính hãng';
  document.getElementById('prodPet').value = 'Dành cho Chó & Mèo';
  document.getElementById('prodOrigin').value = 'Chính hãng — Giao hàng toàn quốc';
  document.getElementById('prodDescEditor').innerHTML = '<div class="mc-pd-desc"><h3>Thông tin chi tiết sản phẩm</h3><p>Nhập mô tả sản phẩm...</p></div>';
  document.getElementById('prodSeoTitle').value = '';
  document.getElementById('prodMetaDesc').value = '';
  document.getElementById('prodViewLive').style.display = 'none';
  document.getElementById('prodMsg').textContent = '';
  updateProdPricePreview();
  updateProdImgPreview();
  document.getElementById('prodFormCard').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function cancelProductEdit(){
  editingProdId = null;
  document.getElementById('prodFormCard').style.display = 'none';
}
async function editProduct(id){
  const r = await fetch('/api/products/' + id);
  if(!r.ok) return;
  const p = await r.json();
  editingProdId = p.id;
  prodSlugManual = true;
  document.getElementById('prodFormTitle').textContent = 'Đang sửa sản phẩm #' + p.id;
  document.getElementById('prodTitle').value = p.title || '';
  document.getElementById('prodSlug').value = p.slug || '';
  document.getElementById('prodCat').value = p.category || 'phu-kien';
  document.getElementById('prodPrice').value = p.price_int || 0;
  document.getElementById('prodStatus').value = p.status || 'active';
  document.getElementById('prodSort').value = p.sort_order || 0;
  document.getElementById('prodFeatured').checked = Boolean(p.is_featured);
  document.getElementById('prodImg').value = p.image_url || '';
  document.getElementById('prodBrand').value = p.brand || '';
  document.getElementById('prodPack').value = p.pack || '';
  document.getElementById('prodPet').value = p.pet || '';
  document.getElementById('prodOrigin').value = p.origin || '';
  document.getElementById('prodDescEditor').innerHTML = p.description_html || '';
  document.getElementById('prodSeoTitle').value = p.seo_title || '';
  document.getElementById('prodMetaDesc').value = p.meta_description || '';
  const live = document.getElementById('prodViewLive');
  live.href = '/san-pham/' + p.slug + '.html';
  live.style.display = 'inline-block';
  document.getElementById('prodMsg').textContent = '';
  updateProdPricePreview();
  updateProdImgPreview();
  document.getElementById('prodFormCard').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function saveProduct(){
  const el = document.getElementById('prodMsg');
  const payload = {
    title: document.getElementById('prodTitle').value.trim(),
    slug: document.getElementById('prodSlug').value.trim(),
    category: document.getElementById('prodCat').value,
    price_int: Number(document.getElementById('prodPrice').value) || 0,
    status: document.getElementById('prodStatus').value,
    sort_order: Number(document.getElementById('prodSort').value) || 0,
    is_featured: document.getElementById('prodFeatured').checked ? 1 : 0,
    image_url: document.getElementById('prodImg').value.trim(),
    brand: document.getElementById('prodBrand').value.trim(),
    pack: document.getElementById('prodPack').value.trim(),
    pet: document.getElementById('prodPet').value.trim(),
    origin: document.getElementById('prodOrigin').value.trim(),
    description_html: document.getElementById('prodDescEditor').innerHTML,
    seo_title: document.getElementById('prodSeoTitle').value.trim(),
    meta_description: document.getElementById('prodMetaDesc').value.trim()
  };
  if(!payload.title){ el.style.color='#b91c1c'; el.textContent='Vui lòng nhập tên sản phẩm'; return; }
  const url = editingProdId ? '/api/products/' + editingProdId : '/api/products';
  const method = editingProdId ? 'PUT' : 'POST';
  const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  const d = await r.json();
  if(r.ok){
    el.style.color='#15803d';
    el.textContent = editingProdId ? 'Đã cập nhật sản phẩm!' : 'Đã thêm sản phẩm mới!';
    if(d.id) editingProdId = d.id;
    const live = document.getElementById('prodViewLive');
    if(d.slug){ live.href = '/san-pham/' + d.slug + '.html'; live.style.display = 'inline-block'; }
    loadProducts();
  } else {
    el.style.color='#b91c1c'; el.textContent = d.error || 'Lỗi lưu sản phẩm';
  }
}
async function toggleProductStatus(id){
  await fetch('/api/products/' + id + '/toggle', { method:'POST' });
  loadProducts();
}
async function deleteProduct(id){
  if(!confirm('Xóa vĩnh viễn sản phẩm này khỏi hệ thống?')) return;
  const r = await fetch('/api/products/' + id, { method:'DELETE' });
  if(r.ok) loadProducts();
}
async function loadProducts(){
  const r = await fetch('/api/products?include_hidden=1');
  if(!r.ok) return;
  allProductsCache = await r.json();
  renderProductsTable();
}
function renderProductsTable(){
  const q = (document.getElementById('prodSearchInput').value || '').toLowerCase().trim();
  const catF = document.getElementById('prodFilterCat').value;
  const stF = document.getElementById('prodFilterStatus').value;
  const tbl = document.getElementById('productsTable');
  tbl.innerHTML = '<tr><th>Ảnh</th><th>Tên sản phẩm</th><th>Nhóm</th><th>Giá</th><th>Trạng thái</th><th></th></tr>';
  const filtered = allProductsCache.filter(function(p){
    if(catF && p.category !== catF) return false;
    if(stF && p.status !== stF) return false;
    if(q && !(p.title||'').toLowerCase().includes(q) && !(p.slug||'').toLowerCase().includes(q)) return false;
    return true;
  });
  filtered.forEach(function(p){
    const tr = document.createElement('tr');
    const tdImg = document.createElement('td');
    const img = document.createElement('img');
    const src = (p.image_url || '').trim();
    img.src = src ? (src.startsWith('http') || src.startsWith('/') ? src : '/' + src) : '/assets/images/banner-website-2.jpg';
    img.style.cssText = 'width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;';
    tdImg.appendChild(img);

    const tdTitle = document.createElement('td');
    const a = document.createElement('a');
    a.href = '/san-pham/' + p.slug + '.html'; a.target = '_blank';
    a.textContent = p.title; a.style.cssText = 'color:#1c3d5a;font-weight:600;text-decoration:none;';
    tdTitle.appendChild(a);
    if(p.is_featured){
      const spF = document.createElement('span');
      spF.className = 'badge badge-admin'; spF.style.marginLeft='6px'; spF.textContent='Trang chủ';
      tdTitle.appendChild(spF);
    }

    const tdCat = document.createElement('td');
    tdCat.textContent = PRODUCT_CAT_LABELS[p.category] || p.category;

    const tdPrice = document.createElement('td');
    tdPrice.style.fontWeight = '700'; tdPrice.style.color = '#d32f2f';
    tdPrice.textContent = p.price_int ? p.price_int.toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.') + '₫' : 'Liên hệ';

    const tdSt = document.createElement('td');
    const spSt = document.createElement('span');
    spSt.className = 'badge ' + (p.status === 'active' ? 'badge-pub' : 'badge-draft');
    spSt.textContent = p.status === 'active' ? 'Đang bán' : 'Đang ẩn';
    tdSt.appendChild(spSt);

    const tdAct = document.createElement('td');
    tdAct.style.whiteSpace = 'nowrap';
    const bEdit = document.createElement('a'); bEdit.className='act'; bEdit.textContent='Sửa'; bEdit.onclick=function(){ editProduct(p.id); };
    const bTog = document.createElement('a'); bTog.className='act'; bTog.textContent = p.status === 'active' ? 'Ẩn' : 'Hiện'; bTog.onclick=function(){ toggleProductStatus(p.id); };
    tdAct.append(bEdit, bTog);
    if(IS_ADMIN){
      const bDel = document.createElement('a'); bDel.className='del'; bDel.textContent='Xóa'; bDel.onclick=function(){ deleteProduct(p.id); };
      tdAct.appendChild(bDel);
    }
    tr.append(tdImg, tdTitle, tdCat, tdPrice, tdSt, tdAct);
    tbl.appendChild(tr);
  });
}

runLiveSeoCheck();
</script>
</body></html>`;
}

function postPage(post, origin, isPreview = false) {
  const safeTitle = escapeHtml(post.title);
  const seoTitle = (post.seo_title || "").trim() || post.title;
  const safeSeoTitle = escapeHtml(seoTitle);
  const safeAuthor = escapeHtml(post.author_name || "MasterCare For Pet");
  const safeCat = escapeHtml(post.category || "Tin tức");
  const safeDate = escapeHtml(post.created_at || "");
  const safeBody = sanitizeHtml(post.content_html || "");
  const canonical = `${origin}${postPublicPath(post.slug)}`;
  const safeCanonical = escapeHtml(canonical);
  const seoEval = analyzePostSeo({
    title: post.title,
    seo_title: post.seo_title,
    slug: post.slug,
    meta_description: post.meta_description,
    focus_keyword: post.focus_keyword,
    content_html: safeBody,
    cover_image_url: post.cover_image_url,
    cover_image_alt: post.cover_image_alt,
  });
  const metaDesc = seoEval.effective_excerpt || post.title;
  const safeMetaDesc = escapeHtml(metaDesc);
  const rawCoverUrl = (post.cover_image_url || "").trim();
  const coverUrl = rawCoverUrl ? sanitizeUrl(rawCoverUrl.startsWith("http") || rawCoverUrl.startsWith("/") ? rawCoverUrl : "/" + rawCoverUrl) : "";
  const absCover = coverUrl
    ? (coverUrl.startsWith("http") ? coverUrl : `${origin}${coverUrl}`)
    : `${origin}/assets/images/banner-website-2.jpg`;
  const safeOgImg = escapeHtml(absCover);
  const coverAlt = escapeHtml((post.cover_image_alt || "").trim() || post.title);

  const catHubMap = {
    "Kiến thức về thú cưng": "/kien-thuc-ve-thu-cung.html",
    "Bí quyết chăm sóc": "/bi-quyet-cham-soc.html",
  };
  const catHref = catHubMap[post.category] || "/tin-tuc.html";

  const ldArticle = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: seoTitle,
    description: metaDesc,
    image: [absCover],
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    author: { "@type": "Organization", name: post.author_name || "MasterCare For Pet" },
    publisher: {
      "@type": "Organization",
      name: "MasterCare For Pet",
      logo: { "@type": "ImageObject", url: `${origin}/assets/images/Logo-MasterCare-For-Pet-Moi-09-1024x512.png` },
    },
    ...(post.created_at && !isPreview ? { datePublished: post.created_at } : {}),
    ...(post.updated_at && !isPreview ? { dateModified: post.updated_at } : {}),
  };
  const ldBreadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: "Tin tức", item: `${origin}/tin-tuc.html` },
      { "@type": "ListItem", position: 3, name: post.category || "Tin tức", item: `${origin}${catHref}` },
      { "@type": "ListItem", position: 4, name: post.title, item: canonical },
    ],
  };

  const metaSeoHtml = [
    `<meta name="description" content="${safeMetaDesc}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${safeSeoTitle} - MasterCare For Pet" />`,
    `<meta property="og:description" content="${safeMetaDesc}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
    `<meta property="og:image" content="${safeOgImg}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    isPreview ? '<meta name="robots" content="noindex,nofollow" />' : "",
    `<script type="application/ld+json">${JSON.stringify(ldArticle).replace(/</g, "\\u003c")}</script>`,
    `<script type="application/ld+json">${JSON.stringify(ldBreadcrumb).replace(/</g, "\\u003c")}</script>`,
  ]
    .filter(Boolean)
    .join("\n");

  const head = POST_SHELL_PREFIX
    .replace(/\{\{TITLE\}\}/g, safeSeoTitle)
    .replace(/\{\{CANONICAL\}\}/g, safeCanonical)
    .replace(/\{\{META_SEO\}\}/g, metaSeoHtml);

  const previewBanner = isPreview
    ? '<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:10px 14px;border-radius:8px;font-size:13px;font-weight:bold;margin-bottom:16px;">BẢN XEM TRƯỚC (NHÁP) &mdash; Bài viết này chưa hiển thị công khai ngoài trang Tin tức.</div>'
    : "";

  const coverBlock = coverUrl
    ? `<div class="mc-article-cover"><img src="${escapeHtml(coverUrl)}" alt="${coverAlt}" /></div>`
    : "";

  const article = `
<article class="mc-article-card post type-post status-publish format-standard">
  ${previewBanner}
  <nav class="mc-pd-breadcrumb" aria-label="Breadcrumb">
    <a href="/index.html">Trang chủ</a>
    <span>/</span>
    <a href="/tin-tuc.html">Tin tức</a>
    <span>/</span>
    <a href="${catHref}">${safeCat}</a>
  </nav>
  <span class="mc-cat-tag mc-cat-cms">${safeCat}</span>
  <h1 class="mc-article-title">${safeTitle}</h1>
  <div class="mc-article-meta">${safeAuthor} &middot; ${safeDate}</div>
  ${coverBlock}
  <div class="mc-article-content mc-post-body">
    ${safeBody}
  </div>
</article>`;

  return head + article + POST_SHELL_SUFFIX;
}

const JSON_MUTATION_PATHS = new Set([
  "/api/login",
  "/api/posts",
  "/api/products",
  "/api/upload",
  "/api/users",
  "/api/change-password",
  "/api/leads",
  "/api/track",
]);

function requiresJsonContentType(path, method) {
  if (method !== "POST" && method !== "PUT") return false;
  if (JSON_MUTATION_PATHS.has(path)) return true;
  if (/^\/api\/(?:posts|products)\/\d+$/.test(path)) return true;
  return false;
}

async function handleRequest(req, env, url, path) {
    // ---- Phase 3: SEO redirects, 410 legacy WP probes, dynamic sitemap & robots ----
    const seoResp = await handleSeoAndRedirects(path, url, env);
    if (seoResp) return seoResp;

    // ---- CSRF Defense: enforce strict Same-Origin on all mutating /api/* & /quan-tri/* ----
    const isMutating = req.method === "POST" || req.method === "PUT" || req.method === "DELETE" || req.method === "PATCH";
    if (isMutating && (path.startsWith("/api/") || path.startsWith("/quan-tri"))) {
      if (!isSameOriginRequest(req, url)) {
        return json({ error: "Yeu cau bi chan (Origin khong hop le)" }, 403);
      }
      if (requiresJsonContentType(path, req.method) && !isJsonContentType(req)) {
        return json({ error: "Content-Type phai la application/json" }, 415);
      }
    }

    // ---- Login / Logout ----
    if (path === "/api/login" && req.method === "POST") {
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      if (!username || !password) return json({ error: "Sai tai khoan hoac mat khau" }, 401);

      const ip = getClientIp(req);
      const ipKey = `login:ip:${ip}`;
      const userKey = `login:u:${ip}:${username.toLowerCase().slice(0, 64)}`;
      const [ipLimit, userLimit] = await Promise.all([
        checkRateLimit(env, ipKey, 15),
        checkRateLimit(env, userKey, 5),
      ]);
      if (!ipLimit.allowed || !userLimit.allowed) {
        return json({ error: "Thu dang nhap qua nhieu lan. Vui long thu lai sau 15 phut." }, 429);
      }

      const user = await env.DB.prepare("SELECT * FROM users WHERE username = ? AND active = 1")
        .bind(username)
        .first();
      const check = user ? await verifyPassword(password, user.password_hash) : { valid: false, needsUpgrade: false };
      if (!user || !check.valid) {
        await Promise.all([
          recordRateLimitHit(env, ipKey, 900),
          recordRateLimitHit(env, userKey, 900),
        ]);
        return json({ error: "Sai tai khoan hoac mat khau" }, 401);
      }

      if (check.needsUpgrade) {
        const upgradedHash = await hashPassword(password);
        await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
          .bind(upgradedHash, user.id)
          .run();
      }
      await clearRateLimit(env, userKey);
      // Opportunistically clean expired sessions
      await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run().catch(() => {});

      const token = randomToken(32);
      const expires = new Date(Date.now() + 14 * 86400000).toISOString();
      await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
        .bind(token, user.id, expires)
        .run();
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookie(token) },
      });
    }

    if (path === "/api/logout" && req.method === "POST") {
      const token = getCookie(req, "mc_session");
      if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "Content-Type": "application/json", "Set-Cookie": clearSessionCookie() },
      });
    }

    // ---- Dashboard / Login / Live Preview ----
    if (path === "/quan-tri") {
      const user = await getSessionUser(req, env);
      if (!user) return new Response(LOGIN_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      return new Response(dashboardPage(user), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    if (path === "/quan-tri/preview" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return new Response("Chua dang nhap", { status: 401 });
      const fd = await req.formData();
      const post = {
        slug: "preview",
        title: String(fd.get("title") || "(Chua dat tieu de)"),
        category: String(fd.get("category") || "Tin tức"),
        content_html: String(fd.get("content_html") || ""),
        seo_title: String(fd.get("seo_title") || ""),
        meta_description: String(fd.get("meta_description") || ""),
        cover_image_url: String(fd.get("cover_image_url") || ""),
        cover_image_alt: String(fd.get("cover_image_alt") || ""),
        author_name: user.display_name,
        created_at: "Xem trước (Nháp)",
        status: "draft",
      };
      return new Response(postPage(post, url.origin, true), {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    // ---- API: Posts CRUD ----
    if (path === "/api/posts" && req.method === "GET") {
      const cat = url.searchParams.get("category");
      const wantDrafts = url.searchParams.get("include_drafts") === "1";
      const authedUser = wantDrafts ? await getSessionUser(req, env) : null;
      const includeDrafts = Boolean(authedUser);
      const whereParts = [];
      const binds = [];
      if (!includeDrafts) {
        whereParts.push("p.status = 'published'");
      } else if (authedUser.role !== "admin") {
        whereParts.push("(p.status = 'published' OR p.author_id = ?)");
        binds.push(authedUser.id);
      }
      if (cat) {
        whereParts.push("p.category = ?");
        binds.push(cat);
      }
      const whereSql = whereParts.length ? "WHERE " + whereParts.join(" AND ") : "";
      const sql = `SELECT p.id, p.slug, p.title, p.category, p.status, p.author_id, p.cover_image_url, p.cover_image_alt,
                          p.focus_keyword, p.seo_title, p.meta_description, p.seo_score, p.readability_status,
                          substr(p.content_html, 1, 600) as content_preview,
                          p.created_at, p.updated_at, COALESCE(u.display_name, 'MasterCare For Pet') as author_name
                   FROM posts p LEFT JOIN users u ON u.id = p.author_id
                   ${whereSql}
                   ORDER BY p.created_at DESC, p.id DESC LIMIT 200`;
      const stmt = env.DB.prepare(sql);
      const rows = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
      return json(rows.results);
    }

    if (path === "/api/posts" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const title = (body.title || "").trim();
      const content_html = sanitizeHtml(body.content_html || "");
      const category = (body.category || "Tin tức").trim();
      const status = body.status === "draft" ? "draft" : "published";
      const focus_keyword = String(body.focus_keyword || "").trim().slice(0, 120);
      const seo_title = String(body.seo_title || "").trim().slice(0, 120);
      const meta_description = String(body.meta_description || "").trim().slice(0, 300);
      const rawCover = String(body.cover_image_url || "").trim().slice(0, 300);
      const cover_image_url = rawCover ? (sanitizeUrl(rawCover.startsWith("http") || rawCover.startsWith("/") ? rawCover : "/" + rawCover) || null) : null;
      const cover_image_alt = String(body.cover_image_alt || "").trim().slice(0, 180);
      if (!title) return json({ error: "Thieu tieu de" }, 400);
      let slug = slugifyVi(body.slug || title);
      const exists = await env.DB.prepare("SELECT id FROM posts WHERE slug = ?").bind(slug).first();
      if (exists) slug = slug + "-" + Date.now().toString(36);
      const seoEval = analyzePostSeo({
        title,
        slug,
        seo_title,
        meta_description,
        focus_keyword,
        content_html,
        cover_image_url,
        cover_image_alt,
      });
      const res = await env.DB.prepare(
        `INSERT INTO posts (slug, title, category, content_html, cover_image_url, cover_image_alt, focus_keyword, seo_title, meta_description, seo_score, readability_status, status, author_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          slug,
          title,
          category,
          content_html,
          cover_image_url,
          cover_image_alt,
          focus_keyword,
          seo_title,
          meta_description,
          seoEval.seo_score,
          seoEval.readability_status,
          status,
          user.id
        )
        .run();
      return json({
        ok: true,
        id: res.meta?.last_row_id || null,
        slug,
        status,
        seo_score: seoEval.seo_score,
        readability_status: seoEval.readability_status,
      });
    }

    const postIdMatch = path.match(/^\/api\/posts\/(\d+)$/);
    if (postIdMatch && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const postId = Number(postIdMatch[1]);
      const post = await env.DB.prepare("SELECT * FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.status !== "published" && post.author_id !== user.id) {
        return json({ error: "Khong co quyen" }, 403);
      }
      post.content_html = sanitizeHtml(post.content_html || "");
      return json(post);
    }

    if (postIdMatch && req.method === "PUT") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const postId = Number(postIdMatch[1]);
      const post = await env.DB.prepare("SELECT author_id, slug, status FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.status !== "published" && post.author_id !== user.id) {
        return json({ error: "Khong co quyen" }, 403);
      }
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const title = (body.title || "").trim();
      const content_html = sanitizeHtml(body.content_html || "");
      const category = (body.category || "Tin tức").trim();
      const nextStatus = body.status === "draft" ? "draft" : body.status === "published" ? "published" : post.status || "published";
      const focus_keyword = String(body.focus_keyword || "").trim().slice(0, 120);
      const seo_title = String(body.seo_title || "").trim().slice(0, 120);
      const meta_description = String(body.meta_description || "").trim().slice(0, 300);
      const rawCover = String(body.cover_image_url || "").trim().slice(0, 300);
      const cover_image_url = rawCover ? (sanitizeUrl(rawCover.startsWith("http") || rawCover.startsWith("/") ? rawCover : "/" + rawCover) || null) : null;
      const cover_image_alt = String(body.cover_image_alt || "").trim().slice(0, 180);
      if (!title) return json({ error: "Thieu tieu de" }, 400);
      let nextSlug = post.slug;
      const requestedSlug = String(body.slug || "").trim();
      if (requestedSlug) {
        const cleanSlug = slugifyVi(requestedSlug);
        if (cleanSlug !== post.slug) {
          const dup = await env.DB.prepare("SELECT id FROM posts WHERE slug = ? AND id != ?").bind(cleanSlug, postId).first();
          nextSlug = dup ? cleanSlug + "-" + Date.now().toString(36) : cleanSlug;
        }
      }
      const seoEval = analyzePostSeo({
        title,
        slug: nextSlug,
        seo_title,
        meta_description,
        focus_keyword,
        content_html,
        cover_image_url,
        cover_image_alt,
      });
      await env.DB.prepare(
        `UPDATE posts SET slug = ?, title = ?, category = ?, content_html = ?, cover_image_url = ?, cover_image_alt = ?, focus_keyword = ?, seo_title = ?, meta_description = ?, seo_score = ?, readability_status = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
      )
        .bind(
          nextSlug,
          title,
          category,
          content_html,
          cover_image_url,
          cover_image_alt,
          focus_keyword,
          seo_title,
          meta_description,
          seoEval.seo_score,
          seoEval.readability_status,
          nextStatus,
          postId
        )
        .run();
      return json({
        ok: true,
        id: postId,
        slug: nextSlug,
        status: nextStatus,
        seo_score: seoEval.seo_score,
        readability_status: seoEval.readability_status,
      });
    }

    const postPubMatch = path.match(/^\/api\/posts\/(\d+)\/publish$/);
    if (postPubMatch && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const postId = Number(postPubMatch[1]);
      const post = await env.DB.prepare("SELECT author_id, slug FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.author_id !== user.id) return json({ error: "Khong co quyen" }, 403);
      await env.DB.prepare("UPDATE posts SET status = 'published', updated_at = datetime('now') WHERE id = ?")
        .bind(postId)
        .run();
      return json({ ok: true, id: postId, slug: post.slug, status: "published" });
    }

    if (postIdMatch && req.method === "DELETE") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      if (user.role !== "admin") return json({ error: "Chi admin moi duoc xoa vinh vien bai viet" }, 403);
      const postId = Number(postIdMatch[1]);
      const post = await env.DB.prepare("SELECT id FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(postId).run();
      return json({ ok: true });
    }

    // ---- API: Media upload (R2 first, D1 fallback) ----
    if (path === "/api/upload" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const b64 = String(body.data_base64 || "");
      if (!b64) return json({ error: "Thieu du lieu anh" }, 400);
      let bytes;
      try {
        bytes = base64ToBytes(b64);
      } catch (_) {
        return json({ error: "Du lieu base64 khong hop le" }, 400);
      }
      const detected = detectImageType(bytes);
      if (!detected) return json({ error: "File khong phai anh hop le (chi ho tro webp/jpg/png/gif)" }, 400);
      const { contentType, ext } = detected;
      const maxBytes = env.MEDIA ? 5 * 1024 * 1024 : 1500 * 1024;
      if (bytes.byteLength > maxBytes) return json({ error: "Anh qua lon (toi da 1.5MB)" }, 400);
      const ym = new Date().toISOString().slice(0, 7);
      const key = `posts/${ym}/${randomToken(8)}.${ext}`;
      if (env.MEDIA) {
        await env.MEDIA.put(key, bytes, { httpMetadata: { contentType } });
        return json({ ok: true, url: `/media/${key}`, storage: "r2" });
      }
      await env.DB.prepare(
        "INSERT INTO media (key, content_type, data, size_bytes, author_id) VALUES (?, ?, ?, ?, ?)"
      )
        .bind(key, contentType, b64, bytes.byteLength, user.id)
        .run();
      return json({ ok: true, url: `/media/${key}`, storage: "d1" });
    }

    if (path.startsWith("/media/") && req.method === "GET") {
      const key = path.slice("/media/".length);
      if (!key || key.includes("..")) return new Response("Not found", { status: 404 });
      if (env.MEDIA) {
        const obj = await env.MEDIA.get(key);
        if (obj) {
          return new Response(obj.body, {
            headers: {
              "Content-Type": obj.httpMetadata?.contentType || "image/webp",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        }
      }
      const row = await env.DB.prepare("SELECT content_type, data FROM media WHERE key = ?").bind(key).first();
      if (!row) return new Response("Not found", { status: 404 });
      return new Response(base64ToBytes(row.data), {
        headers: {
          "Content-Type": row.content_type,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // ---- API: Zalo / Shopee Click Tracking ----
    if (path === "/api/track" && req.method === "POST") {
      const ip = getClientIp(req);
      const trackKey = `track:${ip}`;
      const rl = await checkRateLimit(env, trackKey, 60);
      if (!rl.allowed) return json({ ok: false, error: "Too many requests" }, 429);
      const body = await readJsonBody(req);
      if (!body) return json({ ok: false }, 400);
      const channel = body.channel === "shopee" ? "shopee" : body.channel === "zalo" ? "zalo" : null;
      if (!channel) return json({ error: "Invalid channel" }, 400);
      await recordRateLimitHit(env, trackKey, 60);
      const productName = String(body.product_name || "").slice(0, 180);
      const pagePath = String(body.page_path || "").slice(0, 180);
      await env.DB.prepare("INSERT INTO cta_clicks (channel, product_name, page_path) VALUES (?, ?, ?)")
        .bind(channel, productName, pagePath)
        .run();
      return json({ ok: true });
    }

    if (path === "/api/stats" && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const summary7 = await env.DB.prepare(
        `SELECT
          SUM(CASE WHEN channel='zalo' THEN 1 ELSE 0 END) as zalo_7d,
          SUM(CASE WHEN channel='shopee' THEN 1 ELSE 0 END) as shopee_7d
         FROM cta_clicks WHERE created_at >= datetime('now', '-7 days')`
      ).first();
      const summary30 = await env.DB.prepare(
        `SELECT
          SUM(CASE WHEN channel='zalo' THEN 1 ELSE 0 END) as zalo_30d,
          SUM(CASE WHEN channel='shopee' THEN 1 ELSE 0 END) as shopee_30d
         FROM cta_clicks WHERE created_at >= datetime('now', '-30 days')`
      ).first();
      const top = await env.DB.prepare(
        `SELECT product_name,
          SUM(CASE WHEN channel='zalo' THEN 1 ELSE 0 END) as zalo_cnt,
          SUM(CASE WHEN channel='shopee' THEN 1 ELSE 0 END) as shopee_cnt,
          COUNT(*) as total_cnt
         FROM cta_clicks
         WHERE created_at >= datetime('now', '-30 days') AND product_name != ''
         GROUP BY product_name
         ORDER BY total_cnt DESC LIMIT 20`
      ).all();
      return json({
        zalo_7d: summary7?.zalo_7d || 0,
        shopee_7d: summary7?.shopee_7d || 0,
        zalo_30d: summary30?.zalo_30d || 0,
        shopee_30d: summary30?.shopee_30d || 0,
        top_products: top.results || [],
      });
    }

    // ---- API: Customer / Dealer Leads (from LadiPage forms) ----
    if (path === "/api/leads" && req.method === "POST") {
      const ip = getClientIp(req);
      const leadKey = `leads:${ip}`;
      const rl = await checkRateLimit(env, leadKey, 5);
      if (!rl.allowed) return json({ error: "Ban gui qua nhieu yeu cau. Vui long thu lai sau it phut hoac nhan Zalo 0776552555." }, 429);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const name = String(body.name || "").trim().slice(0, 120);
      const phone = String(body.phone || "").trim().slice(0, 40);
      if (!name || !phone) return json({ error: "Vui long nhap Ho ten va So dien thoai" }, 400);
      await recordRateLimitHit(env, leadKey, 600);
      const address = String(body.address || "").trim().slice(0, 240);
      const productName = String(body.product_name || "").trim().slice(0, 180);
      const quantity = Math.max(1, Math.min(999, parseInt(body.quantity, 10) || 1));
      const sourcePage = String(body.source_page || "").trim().slice(0, 120);
      await env.DB.prepare(
        "INSERT INTO leads (name, phone, address, product_name, quantity, source_page) VALUES (?, ?, ?, ?, ?, ?)"
      )
        .bind(name, phone, address, productName, quantity, sourcePage)
        .run();
      return json({ ok: true });
    }

    if (path === "/api/leads" && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const rows = await env.DB.prepare(
        "SELECT id, name, phone, address, product_name, quantity, source_page, status, created_at FROM leads ORDER BY created_at DESC LIMIT 100"
      ).all();
      return json(rows.results || []);
    }

    const leadToggleMatch = path.match(/^\/api\/leads\/(\d+)\/toggle$/);
    if (leadToggleMatch && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const leadId = Number(leadToggleMatch[1]);
      const row = await env.DB.prepare("SELECT status FROM leads WHERE id = ?").bind(leadId).first();
      if (!row) return json({ error: "Khong tim thay" }, 404);
      const nextStatus = row.status === "contacted" ? "new" : "contacted";
      await env.DB.prepare("UPDATE leads SET status = ? WHERE id = ?").bind(nextStatus, leadId).run();
      return json({ ok: true, status: nextStatus });
    }

    // ---- API: Products CRUD ----
    if (path === "/api/products" && req.method === "GET") {
      const cat = url.searchParams.get("category");
      const featuredOnly = url.searchParams.get("featured") === "1";
      const wantHidden = url.searchParams.get("include_hidden") === "1";
      const authedUser = wantHidden ? await getSessionUser(req, env) : null;
      const includeHidden = Boolean(authedUser);
      const whereParts = [];
      const binds = [];
      if (!includeHidden) whereParts.push("status = 'active'");
      if (cat) {
        whereParts.push("category = ?");
        binds.push(cat);
      }
      if (featuredOnly) whereParts.push("is_featured = 1");
      const whereSql = whereParts.length ? "WHERE " + whereParts.join(" AND ") : "";
      const sql = `SELECT id, slug, title, category, price_int, image_url, brand, pack, pet, origin,
                          status, is_featured, sort_order, updated_at
                   FROM products ${whereSql} ORDER BY sort_order ASC, id ASC LIMIT 500`;
      const stmt = env.DB.prepare(sql);
      const rows = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
      return json(rows.results);
    }

    if (path === "/api/products" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const title = (body.title || "").trim();
      if (!title) return json({ error: "Thieu ten san pham" }, 400);
      const category = PRODUCT_CATEGORIES[body.category] ? body.category : "phu-kien";
      let slug = slugifyVi(body.slug || title) || "san-pham-" + Date.now();
      const dup = await env.DB.prepare("SELECT id FROM products WHERE slug = ?").bind(slug).first();
      if (dup) slug = slug + "-" + Date.now().toString().slice(-4);
      const priceInt = Math.max(0, Math.round(Number(body.price_int) || 0));
      const rawImgUrl = String(body.image_url || "").trim().slice(0, 300);
      const imageUrl = rawImgUrl ? sanitizeUrl(rawImgUrl.startsWith("http") || rawImgUrl.startsWith("/") ? rawImgUrl : "/" + rawImgUrl) : "";
      const brand = (body.brand || "MasterCare For Pet").trim();
      const pack = (body.pack || "Tiêu chuẩn chính hãng").trim();
      const pet = (body.pet || "Dành cho Chó & Mèo").trim();
      const origin = (body.origin || "Chính hãng — Giao hàng toàn quốc").trim();
      const descHtml = sanitizeHtml(body.description_html || "");
      const seoTitle = (body.seo_title || title).trim();
      const metaDesc = (body.meta_description || "").trim();
      const status = body.status === "hidden" ? "hidden" : "active";
      const isFeatured = body.is_featured ? 1 : 0;
      const sortOrder = Math.round(Number(body.sort_order) || 0);

      const res = await env.DB.prepare(
        `INSERT INTO products (slug, title, category, price_int, image_url, brand, pack, pet, origin,
          description_html, seo_title, meta_description, status, is_featured, sort_order, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(slug, title, category, priceInt, imageUrl, brand, pack, pet, origin, descHtml, seoTitle, metaDesc, status, isFeatured, sortOrder, user.id)
        .run();
      return json({ ok: true, id: res.meta.last_row_id, slug });
    }

    const prodIdMatch = path.match(/^\/api\/products\/(\d+)$/);
    if (prodIdMatch && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const row = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(Number(prodIdMatch[1])).first();
      if (!row) return json({ error: "Khong tim thay" }, 404);
      row.description_html = sanitizeHtml(row.description_html || "");
      return json(row);
    }

    if (prodIdMatch && req.method === "PUT") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const prodId = Number(prodIdMatch[1]);
      const existing = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(prodId).first();
      if (!existing) return json({ error: "Khong tim thay" }, 404);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const title = body.title !== undefined ? String(body.title).trim() : existing.title;
      if (!title) return json({ error: "Thieu ten san pham" }, 400);
      const slug = body.slug !== undefined ? slugifyVi(body.slug) || existing.slug : existing.slug;
      if (slug !== existing.slug) {
        const dup = await env.DB.prepare("SELECT id FROM products WHERE slug = ? AND id != ?").bind(slug, prodId).first();
        if (dup) return json({ error: "Slug san pham da ton tai" }, 409);
      }
      const category = body.category !== undefined && PRODUCT_CATEGORIES[body.category] ? body.category : existing.category;
      const priceInt = body.price_int !== undefined ? Math.max(0, Math.round(Number(body.price_int) || 0)) : existing.price_int;
      let imageUrl = existing.image_url;
      if (body.image_url !== undefined) {
        const rawImg = String(body.image_url).trim().slice(0, 300);
        imageUrl = rawImg ? sanitizeUrl(rawImg.startsWith("http") || rawImg.startsWith("/") ? rawImg : "/" + rawImg) : "";
      }
      const brand = body.brand !== undefined ? String(body.brand).trim() : existing.brand;
      const pack = body.pack !== undefined ? String(body.pack).trim() : existing.pack;
      const pet = body.pet !== undefined ? String(body.pet).trim() : existing.pet;
      const origin = body.origin !== undefined ? String(body.origin).trim() : existing.origin;
      const descHtml = body.description_html !== undefined ? sanitizeHtml(body.description_html) : existing.description_html;
      const seoTitle = body.seo_title !== undefined ? String(body.seo_title).trim() : existing.seo_title;
      const metaDesc = body.meta_description !== undefined ? String(body.meta_description).trim() : existing.meta_description;
      const status = body.status !== undefined ? (body.status === "hidden" ? "hidden" : "active") : existing.status;
      const isFeatured = body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : existing.is_featured;
      const sortOrder = body.sort_order !== undefined ? Math.round(Number(body.sort_order) || 0) : existing.sort_order;

      await env.DB.prepare(
        `UPDATE products SET slug=?, title=?, category=?, price_int=?, image_url=?, brand=?, pack=?, pet=?, origin=?,
          description_html=?, seo_title=?, meta_description=?, status=?, is_featured=?, sort_order=?,
          updated_by=?, updated_at=datetime('now') WHERE id=?`
      )
        .bind(slug, title, category, priceInt, imageUrl, brand, pack, pet, origin, descHtml, seoTitle, metaDesc, status, isFeatured, sortOrder, user.id, prodId)
        .run();
      return json({ ok: true, id: prodId, slug });
    }

    if (prodIdMatch && req.method === "DELETE") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Chi admin moi duoc xoa vinh vien" }, 403);
      await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(Number(prodIdMatch[1])).run();
      return json({ ok: true });
    }

    const prodToggleMatch = path.match(/^\/api\/products\/(\d+)\/toggle$/);
    if (prodToggleMatch && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const prodId = Number(prodToggleMatch[1]);
      const row = await env.DB.prepare("SELECT status FROM products WHERE id = ?").bind(prodId).first();
      if (!row) return json({ error: "Khong tim thay" }, 404);
      const nextStatus = row.status === "active" ? "hidden" : "active";
      await env.DB.prepare("UPDATE products SET status = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?")
        .bind(nextStatus, user.id, prodId)
        .run();
      return json({ ok: true, status: nextStatus });
    }

    // ---- Render dynamic product page from D1 (/san-pham/:slug.html) ----
    const prodSlugMatch = path.match(/^\/san-pham\/([a-z0-9-]+)\.html$/);
    if (prodSlugMatch && req.method === "GET") {
      const slug = prodSlugMatch[1];
      let product = null;
      try {
        product = await env.DB.prepare("SELECT * FROM products WHERE slug = ?").bind(slug).first();
      } catch (_) {}
      if (!product) {
        return env.ASSETS.fetch(req);
      }
      const isHidden = product.status === "hidden";
      if (isHidden) {
        const user = await getSessionUser(req, env);
        if (!user) return new Response("San pham khong ton tai hoac da ngung kinh doanh", { status: 404 });
      }
      const related = await env.DB.prepare(
        "SELECT id, slug, title, price_int, image_url FROM products WHERE category = ? AND status = 'active' AND slug != ? ORDER BY sort_order ASC, id ASC LIMIT 4"
      )
        .bind(product.category, slug)
        .all();
      return new Response(productPage(product, related.results || [], url.origin, isHidden), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...(isHidden ? { "Cache-Control": "no-store" } : {}),
        },
      });
    }

    // ---- Render dynamic post with shared Flatsome shell (/posts/:slug.html & /bai-viet/:slug) ----
    const legacyPostMatch = path.match(/^\/posts\/([a-z0-9-]+)\.html$/);
    if (legacyPostMatch && req.method === "GET") {
      const slug = legacyPostMatch[1];
      let post = null;
      let dbFailed = false;
      try {
        post = await env.DB.prepare(
          `SELECT p.*, COALESCE(u.display_name, 'MasterCare For Pet') as author_name
           FROM posts p LEFT JOIN users u ON u.id = p.author_id WHERE p.slug = ?`
        )
          .bind(slug)
          .first();
      } catch (_) {
        dbFailed = true;
      }
      if (dbFailed) {
        return env.ASSETS.fetch(req);
      }
      if (!post) {
        return new Response("Khong tim thay bai viet", { status: 404 });
      }
      const isDraft = post.status === "draft";
      if (isDraft) {
        const user = await getSessionUser(req, env);
        if (!user) return new Response("Khong tim thay bai viet", { status: 404 });
      }
      return new Response(postPage(post, url.origin, isDraft), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...(isDraft ? { "Cache-Control": "no-store" } : {}),
        },
      });
    }

    const postSlugMatch = path.match(/^\/bai-viet\/([a-z0-9-]+)$/);
    if (postSlugMatch) {
      const slug = postSlugMatch[1];
      const post = await env.DB.prepare(
        `SELECT p.*, COALESCE(u.display_name, 'MasterCare For Pet') as author_name
         FROM posts p LEFT JOIN users u ON u.id = p.author_id WHERE p.slug = ?`
      )
        .bind(slug)
        .first();
      if (!post) return new Response("Khong tim thay bai viet", { status: 404 });
      const isDraft = post.status === "draft";
      if (isDraft) {
        const user = await getSessionUser(req, env);
        if (!user) return new Response("Khong tim thay bai viet", { status: 404 });
      }
      return new Response(postPage(post, url.origin, isDraft), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...(isDraft ? { "Cache-Control": "no-store" } : {}),
        },
      });
    }

    // ---- API: Users (admin only) ----
    if (path === "/api/users" && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Khong co quyen" }, 403);
      const rows = await env.DB.prepare("SELECT id, username, display_name, role, active FROM users ORDER BY id").all();
      return json(rows.results);
    }

    if (path === "/api/users" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Khong co quyen" }, 403);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      const display_name = String(body.display_name || "").trim();
      if (!username || !password || !display_name) return json({ error: "Thieu thong tin" }, 400);
      if (password.length < 8) return json({ error: "Mat khau phai co it nhat 8 ky tu" }, 400);
      const dup = await env.DB.prepare("SELECT id FROM users WHERE username = ?").bind(username).first();
      if (dup) return json({ error: "Ten dang nhap da ton tai" }, 409);
      const hash = await hashPassword(password);
      await env.DB.prepare("INSERT INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, 'staff')")
        .bind(username, hash, display_name)
        .run();
      return json({ ok: true });
    }

    const toggleMatch = path.match(/^\/api\/users\/(\d+)\/toggle$/);
    if (toggleMatch && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Khong co quyen" }, 403);
      const targetId = Number(toggleMatch[1]);
      const target = await env.DB.prepare("SELECT active, role FROM users WHERE id = ?").bind(targetId).first();
      if (!target || target.role === "admin") return json({ error: "Khong hop le" }, 400);
      const nextActive = target.active ? 0 : 1;
      await env.DB.prepare("UPDATE users SET active = ? WHERE id = ?")
        .bind(nextActive, targetId)
        .run();
      if (nextActive === 0) {
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();
      }
      return json({ ok: true });
    }

    if (path === "/api/me") {
      const user = await getSessionUser(req, env);
      return json(user || null);
    }

    if (path === "/api/change-password" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const current_password = String(body.current_password || "");
      const new_password = String(body.new_password || "");
      if (!current_password || !new_password) return json({ error: "Thieu thong tin" }, 400);
      if (new_password.length < 8) return json({ error: "Mat khau moi phai co it nhat 8 ky tu" }, 400);
      const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first();
      const check = row ? await verifyPassword(current_password, row.password_hash) : { valid: false };
      if (!check.valid) return json({ error: "Mat khau hien tai khong dung" }, 401);
      const newHash = await hashPassword(new_password);
      await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(newHash, user.id).run();
      // Revoke all other sessions for this user so stolen tokens cannot persist
      const currentToken = getCookie(req, "mc_session") || "";
      await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?")
        .bind(user.id, currentToken)
        .run();
      return json({ ok: true });
    }

    // ---- fallback: static site ----
    return env.ASSETS.fetch(req);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const resp = await handleRequest(req, env, url, path);
    const isAdmin = path === "/quan-tri" || path.startsWith("/quan-tri/");
    const isMedia = path.startsWith("/media/");
    const isApi = path.startsWith("/api/");
    return withSecurityHeaders(resp, { isAdmin, isMedia, isApi });
  },
};
