// MasterCare For Pet - CMS & SEO Worker
// Routes:
//   GET  /quan-tri                -> trang dang nhap / dashboard
//   POST /api/login, /api/logout, /api/change-password, GET /api/me
//   GET/POST /api/users, PUT /api/users/:id, POST /api/users/:id/toggle (admin)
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
import { analyzePostSeo, getClientSeoScript, slugifyVi, stripHtmlToText } from "./seo-analyzer.js";

function normalizeSafeCoverUrl(raw) {
  const trimmed = String(raw || "").trim().slice(0, 300);
  if (!trimmed) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed) || trimmed.startsWith("/") ? trimmed : "/" + trimmed;
  return sanitizeUrl(candidate) || null;
}

function buildCleanContentPreview(rawHtml, maxChars = 420) {
  const truncatedSafe = String(rawHtml || "").slice(0, 1500).replace(/<[^>]*$/, "");
  return stripHtmlToText(truncatedSafe).slice(0, maxChars);
}
import { PRODUCT_CATEGORIES, escapeHtml, sanitizeHtml, sanitizeUrl, formatVnd, productPage } from "./product-page.js";
import {
  AI_DAILY_GEN_LIMIT,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
  isValidGeminiModelId,
  fetchAndExtractUrl,
  matchInternalLinksFromDb,
  buildAiPrompt,
  parseAndSanitizeAiJson,
  generatePostWithGemini,
  testGeminiKeyAndModel,
  benchmarkGeminiModels,
  searchPexelsImages,
  isAllowedPexelsImageUrl,
  fetchWithSsrfGuard,
} from "./ai-writer.js";
import {
  hashPassword,
  verifyPassword,
  encryptSecretValue,
  decryptSecretValue,
  maskApiKey,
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

function bytesToBase64(bytes) {
  let bin = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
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
  const catsTabIndex = 3;
  const statsTabIndex = 4;
  const leadsTabIndex = 5;
  const usersTabIndex = isAdmin ? 6 : -1;
  const pwTabIndex = isAdmin ? 7 : 6;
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
.toolbar{display:flex;gap:4px;border:1px solid #cbd5e1;border-bottom:none;border-radius:8px 8px 0 0;padding:6px;background:#f8fafc;flex-wrap:wrap;align-items:center;margin-top:10px;position:sticky;top:0;z-index:20;box-shadow:0 2px 6px rgba(15,23,42,.05);}
.tb-grp{display:inline-flex;gap:2px;padding-right:5px;margin-right:2px;border-right:1px solid #cbd5e1;align-items:center;flex-wrap:wrap;}
.tb-grp:last-child{border-right:none;padding-right:0;margin-right:0;}
.toolbar button{height:26px;min-width:26px;padding:0 6px;background:#fff;border:1px solid #e2e8f0;border-radius:5px;font-size:11.5px;font-weight:700;cursor:pointer;color:#1e293b;}
.toolbar button:hover{background:#f1f5f9;}
.toolbar button.active{background:#dbeafe;border-color:#60a5fa;color:#1e40af;}
.editor{border:1px solid #cbd5e1;border-radius:0 0 8px 8px;min-height:360px;max-height:520px;resize:vertical;padding:14px;font-size:14px;font-weight:400;line-height:1.6;overflow-y:auto;background:#fff;outline:none;}
.editor p,.editor li{font-weight:400;}
.editor h2,.editor h3,.editor strong,.editor b{font-weight:700;}
.editor.expanded{max-height:none;min-height:620px;}
.editor:empty::before{content:attr(data-placeholder);color:#94a3b8;pointer-events:none;display:block;}
.editor img{max-width:100%;height:auto;display:block;margin:8px auto;border-radius:8px;cursor:pointer;transition:outline .12s;}
.editor figure{margin:14px auto;padding:5px;border:1px dashed transparent;border-radius:9px;text-align:center;max-width:100%;cursor:pointer;}
.editor figure:hover,.editor img:hover{outline:2px solid #99f6e4;}
.editor figure.mc-fig-selected,.editor img.mc-fig-selected{outline:2.5px solid #0f766e;background:#f0fdfa;}
.editor figure.mc-fig-sm{max-width:50%;}
.editor figure.mc-fig-md{max-width:75%;}
.editor figure.mc-fig-full{max-width:100%;}
.editor figure.mc-align-left{margin-left:0;margin-right:auto;text-align:left;}
.editor figure.mc-align-center{margin-left:auto;margin-right:auto;text-align:center;}
.editor figure.mc-align-right{margin-left:auto;margin-right:0;text-align:right;}
.editor figure img{margin:0 auto;}
.editor figure.mc-align-left img{margin-left:0;}
.editor figure.mc-align-right img{margin-right:0;}
.editor figcaption{font-size:12.5px;font-style:italic;color:#64748b;margin-top:5px;}
.editor blockquote{margin:12px 0;padding:10px 14px;border-left:4px solid #1c3d5a;background:#f8fafc;border-radius:0 8px 8px 0;}
.editor table{width:100%;border-collapse:collapse;margin:12px 0;}
.editor th,.editor td{border:1px solid #cbd5e1;padding:6px 8px;font-size:13px;}
.editor th{background:#f1f5f9;}
.editor mark.mc-kw-hl{background:#fef08a;color:#713f12;padding:0 2px;border-radius:3px;}
.html-src-area{display:none;width:100%;min-height:360px;max-height:520px;border:1px solid #cbd5e1;border-radius:0 0 8px 8px;padding:12px;font-family:Consolas,monospace;font-size:12.5px;line-height:1.5;background:#0f172a;color:#e2e8f0;resize:vertical;}
/* Inline Image & Link Inspectors */
.ins-panel{display:none;margin-top:10px;border:1px solid #99f6e4;background:#f0fdfa;border-radius:10px;padding:11px 12px;box-shadow:0 6px 18px rgba(15,23,42,.08);font-size:12px;}
.ins-panel.open{display:block;}
.ins-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-weight:700;color:#0f766e;}
.ins-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
@media(max-width:640px){.ins-grid{grid-template-columns:1fr;}}
.ins-panel label{margin:0 0 3px;font-size:11.5px;}
.ins-panel input[type="text"],.ins-panel input[type="url"]{padding:6px 8px;font-size:12px;border-radius:6px;}
.seg-grp{display:inline-flex;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;background:#fff;}
.seg-grp button{border:none;border-right:1px solid #cbd5e1;background:#f8fafc;color:#334155;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;}
.seg-grp button:last-child{border-right:none;}
.seg-grp button.active{background:#1c3d5a;color:#fff;}
.ins-foot{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-top:9px;padding-top:8px;border-top:1px solid #99f6e4;}
/* Inline Sidebar Media Library */
.mp-drop{border:1.5px dashed #0f766e;background:#f0fdfa;color:#115e59;border-radius:8px;padding:8px;text-align:center;font-size:11.5px;font-weight:700;cursor:pointer;margin-bottom:8px;transition:background .12s;}
.mp-drop.dragover{background:#ccfbf1;border-style:solid;}
.mp-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:7px;}
.mp-tab{border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:6px;padding:5px 3px;font-size:11px;font-weight:700;cursor:pointer;text-align:center;}
.mp-tab.active{background:#1c3d5a;border-color:#1c3d5a;color:#fff;}
.mp-ext{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0 7px;}
.mp-ext a{text-decoration:none;color:#1c3d5a;border:1px solid #cbd5e1;background:#fff;padding:2px 6px;border-radius:4px;font-size:10.5px;font-weight:700;}
.mp-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px;max-height:290px;overflow-y:auto;}
.mp-card{border:1px solid #e2e8f0;border-radius:7px;overflow:hidden;background:#fff;}
.mp-card img{width:100%;aspect-ratio:16/11;object-fit:cover;display:block;background:#e2e8f0;}
.mp-cap{font-size:10px;color:#334155;padding:3px 5px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.mp-acts{display:flex;gap:3px;padding:0 4px 4px;}
.mp-acts button{flex:1;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;border-radius:4px;padding:3px 2px;font-size:10px;font-weight:700;cursor:pointer;}
.mp-acts button.is-cover{background:#1c3d5a;border-color:#1c3d5a;color:#fff;}
.mp-acts button.is-ins{background:#0f766e;border-color:#0f766e;color:#fff;}
/* Custom Toast & Confirm/Input Modals (replace native browser alert/confirm/prompt) */
.mc-toast-stack{position:fixed;top:16px;right:16px;z-index:2000;display:flex;flex-direction:column;gap:8px;max-width:360px;width:calc(100% - 32px);pointer-events:none;}
.mc-toast{pointer-events:auto;background:#fff;border:1px solid #cbd5e1;border-left:4px solid #1c3d5a;border-radius:10px;padding:10px 12px;box-shadow:0 10px 28px rgba(15,23,42,.18);display:flex;align-items:flex-start;justify-content:space-between;gap:10px;font-size:12.5px;line-height:1.45;color:#0f172a;font-weight:600;animation:mcSlideIn .16s ease-out;}
.mc-toast.success{border-left-color:#16a34a;background:#f0fdf4;color:#166534;}
.mc-toast.error{border-left-color:#dc2626;background:#fef2f2;color:#991b1b;}
.mc-toast.warn{border-left-color:#d97706;background:#fffbeb;color:#92400e;}
.mc-toast.info{border-left-color:#0284c7;background:#f0f9ff;color:#0c4a6e;}
.mc-toast-x{border:none;background:none;color:inherit;font-size:15px;font-weight:800;cursor:pointer;padding:0 2px;line-height:1;opacity:.7;}
.mc-toast-x:hover{opacity:1;}
@keyframes mcSlideIn{from{opacity:0;transform:translateX(16px);}to{opacity:1;transform:translateX(0);}}
.mc-dlg-card{background:#fff;border-radius:12px;width:100%;max-width:420px;padding:18px;box-shadow:0 20px 45px rgba(15,23,42,.28);}
.mc-dlg-title{font-size:15px;font-weight:800;color:#1c3d5a;margin:0 0 8px;}
.mc-dlg-msg{font-size:13px;color:#334155;line-height:1.5;margin:0 0 14px;}
.mc-dlg-acts{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:14px;}
.btn-danger{background:#dc2626;color:#fff;}
.btn-danger:hover{background:#b91c1c;}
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
/* AI Post Assistant Modal */
.btn-ai-trigger{background:#0f766e;color:#fff;border:none;border-radius:7px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;}
.btn-ai-trigger:hover{background:#115e59;}
.ai-modal-card{background:#fff;border-radius:14px;width:100%;max-width:1080px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 22px 50px rgba(15,23,42,.3);}
.ai-modal-head{background:#1c3d5a;color:#fff;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;}
.ai-pill{font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;background:#fef3c7;color:#92400e;}
.ai-pill.ok{background:#dcfce7;color:#166534;}
.ai-modal-body{display:grid;grid-template-columns:1fr 1.08fr;gap:14px;padding:14px 16px;background:#f8fafc;overflow-y:auto;flex:1;}
@media(max-width:900px){.ai-modal-body{grid-template-columns:1fr;}}
.ai-box{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:13px;margin-bottom:12px;}
.ai-box:last-child{margin-bottom:0;}
.ai-step-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:7px;margin-bottom:9px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#1c3d5a;}
.ai-step-tag{font-size:11px;font-weight:700;color:#0f766e;background:#ccfbf1;padding:2px 8px;border-radius:999px;}
.ai-mini-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;}
.ai-mini-tab{font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;cursor:pointer;}
.ai-mini-tab.active{background:#1c3d5a;border-color:#1c3d5a;color:#fff;}
.ai-row{display:flex;gap:8px;align-items:center;}
.ai-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.ai-chk{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:600;color:#1e293b;margin-top:8px;cursor:pointer;}
.ai-chk input{width:auto;margin:0;}
.ai-link-list{margin-top:8px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;max-height:170px;overflow-y:auto;}
.ai-link-item{display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border-bottom:1px solid #e2e8f0;font-size:12px;}
.ai-link-item:last-child{border-bottom:none;}
.ai-link-item input{width:auto;margin-top:3px;}
.ai-lt{display:inline-block;font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;margin-right:4px;}
.ai-lt-prod{background:#dbeafe;color:#1e40af;}
.ai-lt-post{background:#fef3c7;color:#92400e;}
.ai-link-url{display:block;color:#475569;font-family:Consolas,monospace;font-size:11px;margin-top:2px;word-break:break-all;}
.ai-prompt-box{font-family:Consolas,monospace;font-size:11.2px;background:#f8fafc;min-height:110px;line-height:1.4;}
.ai-img-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;}
@media(max-width:600px){.ai-img-grid{grid-template-columns:repeat(2,1fr);}}
.ai-img-card{border:2px solid #e2e8f0;border-radius:8px;overflow:hidden;background:#fff;}
.ai-img-card.picked{border-color:#0f766e;}
.ai-img-card img{width:100%;aspect-ratio:16/10;object-fit:cover;display:block;background:#e2e8f0;}
.ai-img-foot{padding:5px 6px;display:flex;flex-direction:column;gap:4px;}
.ai-img-cap{font-size:10.5px;color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ai-img-acts{display:flex;gap:4px;}
.ai-img-acts button{flex:1;font-size:10px;font-weight:700;padding:3px 4px;border-radius:4px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;cursor:pointer;}
.ai-img-acts button.active{background:#0f766e;border-color:#0f766e;color:#fff;}
.ai-modal-foot{background:#fff;border-top:1px solid #e2e8f0;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;}
.ai-extract-box{margin-top:8px;padding:7px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:7px;font-size:12px;color:#166534;display:none;}
.ai-extract-box.err{background:#fef2f2;border-color:#fecaca;color:#b91c1c;}
.ai-preview-card{margin-top:8px;padding:9px 11px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;font-size:12px;color:#134e4a;display:none;}
</style></head>
<body>
<header>
  <div class="hdr-left"><b>MasterCare For Pet &mdash; Quản trị (<span id="hdrDisplayName">${escapeHtml(user.display_name)}</span> &middot; ${escapeHtml(user.role)})</b></div>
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
    <button class="tab-btn" onclick="showTab(${catsTabIndex})">Chuyên mục</button>
    <button class="tab-btn" onclick="showTab(${statsTabIndex})">Thống kê Zalo / Shopee</button>
    <button class="tab-btn" onclick="showTab(${leadsTabIndex})">Khách đăng ký</button>
    ${isAdmin ? `<button class="tab-btn" onclick="showTab(${usersTabIndex})">Quản lý nhân viên</button>` : ""}
    <button class="tab-btn" onclick="showTab(${pwTabIndex})">Tài khoản &amp; API Key</button>
  </div>

  <div class="panel active" id="p0">
    <div id="editBanner" style="display:none;background:#eff6ff;border:1px solid #bfdbfe;padding:9px 12px;border-radius:8px;font-size:12.5px;margin-bottom:12px;color:#1e40af;font-weight:600;"></div>
    <div id="draftRestoreBanner" style="display:none;background:#fffbeb;border:1px solid #fde68a;padding:9px 12px;border-radius:8px;font-size:12.5px;margin-bottom:12px;color:#92400e;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"></div>
    <div id="postNotice" style="display:none;background:#f0fdf4;border:1px solid #bbf7d0;padding:10px 14px;border-radius:8px;font-size:13px;margin-bottom:12px;color:#166534;font-weight:600;"></div>
    <div class="wp-grid">
      <div>
        <div class="wp-card">
          <div class="wp-card-head">
            <span>1. Nội dung bài viết</span>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span id="localDraftStatus" style="font-size:11px;font-weight:600;color:#64748b;"></span>
              <button type="button" class="btn-ai-trigger" onclick="openAiModal()">AI Tạo từ Link</button>
            </div>
          </div>
          <label for="title">Tiêu đề bài viết (H1)</label>
          <input id="title" maxlength="200" placeholder="Nhập tiêu đề bài viết (nên chứa từ khóa chính)...">
          <div class="permalink-row">
            <span>Đường dẫn tĩnh:</span>
            <code id="permalinkPrefix">/bai-viet/</code>
            <input id="slug" maxlength="160" placeholder="duong-dan-bai-viet">
            <button type="button" id="unlockSlugBtn" class="btn btn-outline" style="display:none;padding:3px 9px;font-size:11.5px;" onclick="unlockLegacySlug()">Mở khóa slug</button>
          </div>
          <div id="legacySlugNote" style="display:none;font-size:12px;color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:6px 10px;margin-top:6px;">Bài viết cũ đang dùng URL <code>/posts/*.html</code> — khóa slug để bảo vệ SEO (không gây lỗi 404).</div>
          <label>Nội dung bài viết</label>
          <div class="toolbar">
            <div class="tb-grp">
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('undo')" title="Hoàn tác (Ctrl+Z)">&#8630;</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('redo')" title="Làm lại (Ctrl+Y)">&#8631;</button>
            </div>
            <div class="tb-grp">
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('bold')" title="In đậm"><b>B</b></button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('italic')" title="In nghiêng"><i>I</i></button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('underline')" title="Gạch chân"><u>U</u></button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('strikeThrough')" title="Gạch ngang"><s>S</s></button>
            </div>
            <div class="tb-grp">
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('formatBlock','H2')">H2</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('formatBlock','H3')">H3</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('formatBlock','P')" title="Đoạn văn thường">P</button>
            </div>
            <div class="tb-grp">
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('insertUnorderedList')" title="Danh sách chấm">&bull; List</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('insertOrderedList')" title="Danh sách số">1. List</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="insertBlockquote()" title="Trích dẫn">&ldquo;&rdquo;</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('insertHorizontalRule')" title="Đường kẻ ngang">&mdash;</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="insertTableQuick()" title="Chèn bảng">Bảng</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="fmt('removeFormat')" title="Xóa định dạng">Tx</button>
            </div>
            <div class="tb-grp">
              <button type="button" onmousedown="event.preventDefault()" onclick="triggerUpload()" title="Tải ảnh lên từ máy">↑ Ảnh</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="insertImgUrl()" title="Chèn ảnh từ URL">URL</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="openInternalLinkModal()" title="Chèn link SP / bài nội bộ">SP</button>
              <button type="button" onmousedown="event.preventDefault()" onclick="insertLink()" title="Chèn link ngoài">Link</button>
              <button type="button" id="kwHlBtn" onmousedown="event.preventDefault()" onclick="toggleKwHighlight()" title="Tô sáng từ khóa chính trong bài">Tô từ khóa</button>
              <button type="button" id="htmlModeBtn" onmousedown="event.preventDefault()" onclick="toggleHtmlSource()" title="Xem / sửa mã HTML">&lt;/&gt;</button>
              <button type="button" id="toggleExpandBtn" onmousedown="event.preventDefault()" onclick="toggleEditorExpand()" title="Phóng to / Thu gọn khung bài viết">Phóng to</button>
            </div>
            <input type="file" id="imgFileInput" accept="image/*" style="display:none">
            <input type="file" id="replaceImgInput" accept="image/*" style="display:none">
          </div>
          <div class="editor" id="editor" contenteditable="true" data-placeholder="Nhập nội dung bài viết tại đây (bấm trực tiếp vào ảnh hoặc link trong bài để sửa)..."></div>
          <textarea class="html-src-area" id="htmlSrcArea" spellcheck="false" placeholder="Mã HTML nội dung bài viết..."></textarea>

          <!-- Image Inspector (bên ngoài khung cuộn để không bao giờ bị cắt) -->
          <div class="ins-panel" id="imgInspector">
            <div class="ins-head">
              <span>Chỉnh sửa ảnh trong bài</span>
              <button type="button" class="btn btn-outline" style="padding:2px 8px;font-size:11px;" onclick="closeImgInspector()">Đóng</button>
            </div>
            <div class="ins-grid">
              <div>
                <label for="insImgAlt">Tên / Alt text ảnh (SEO — nên chứa từ khóa)</label>
                <input type="text" id="insImgAlt" maxlength="240" placeholder="VD: cát vệ sinh cho mèo ít bụi">
              </div>
              <div>
                <label for="insImgCaption">Chú thích phía dưới ảnh (Caption)</label>
                <input type="text" id="insImgCaption" maxlength="300" placeholder="Nội dung hiển thị dưới ảnh...">
              </div>
            </div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin-top:8px;">
              <div>
                <label>Kích thước hiển thị</label>
                <div class="seg-grp" id="insImgSizeGrp">
                  <button type="button" data-size="sm" onclick="setInsImgSize('sm')">50%</button>
                  <button type="button" data-size="md" onclick="setInsImgSize('md')">75%</button>
                  <button type="button" data-size="full" onclick="setInsImgSize('full')">100%</button>
                </div>
              </div>
              <div>
                <label>Căn lề</label>
                <div class="seg-grp" id="insImgAlignGrp">
                  <button type="button" data-align="left" onclick="setInsImgAlign('left')">Trái</button>
                  <button type="button" data-align="center" onclick="setInsImgAlign('center')">Giữa</button>
                  <button type="button" data-align="right" onclick="setInsImgAlign('right')">Phải</button>
                </div>
              </div>
            </div>
            <div class="ins-foot">
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" style="padding:5px 10px;font-size:11px;" onclick="applyImgInspector()">Áp dụng</button>
                <button type="button" class="btn btn-outline" style="padding:5px 9px;font-size:11px;" onclick="setInspectedImgAsCover()">Đặt làm ảnh bìa</button>
                <button type="button" class="btn btn-outline" style="padding:5px 9px;font-size:11px;" onclick="triggerReplaceInspectedImg()">Đổi ảnh</button>
                <button type="button" class="btn btn-outline" style="padding:5px 8px;font-size:11px;" onclick="moveInspectedImg(-1)" title="Đưa lên trên">&uarr;</button>
                <button type="button" class="btn btn-outline" style="padding:5px 8px;font-size:11px;" onclick="moveInspectedImg(1)" title="Đưa xuống dưới">&darr;</button>
              </div>
              <button type="button" class="btn btn-outline" style="padding:5px 9px;font-size:11px;color:#b91c1c;border-color:#fecaca;" onclick="deleteInspectedImg()">Xóa ảnh</button>
            </div>
          </div>

          <!-- Link Inspector -->
          <div class="ins-panel" id="linkInspector" style="background:#eff6ff;border-color:#bfdbfe;">
            <div class="ins-head" style="color:#1e40af;">
              <span>Chỉnh sửa liên kết (Link)</span>
              <button type="button" class="btn btn-outline" style="padding:2px 8px;font-size:11px;" onclick="closeLinkInspector()">Đóng</button>
            </div>
            <div class="ins-grid">
              <div>
                <label for="insLinkText">Chữ hiển thị</label>
                <input type="text" id="insLinkText" maxlength="200">
              </div>
              <div>
                <label for="insLinkUrl">Đường dẫn (URL)</label>
                <input type="text" id="insLinkUrl" maxlength="400" placeholder="https://... hoặc /san-pham/...">
              </div>
            </div>
            <div class="ins-foot" style="border-top-color:#bfdbfe;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" style="padding:5px 10px;font-size:11px;" onclick="applyLinkInspector()">Cập nhật link</button>
                <label style="display:inline-flex;align-items:center;gap:4px;margin:0;cursor:pointer;"><input type="checkbox" id="insLinkBlank" style="width:auto;margin:0;"> Mở tab mới</label>
                <a id="insLinkOpen" href="#" target="_blank" rel="noopener" style="font-size:11px;color:#1d4ed8;font-weight:700;">Mở thử &nearr;</a>
              </div>
              <button type="button" class="btn btn-outline" style="padding:5px 9px;font-size:11px;color:#b91c1c;border-color:#fecaca;" onclick="unlinkInspectedLink()">Gỡ link</button>
            </div>
          </div>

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
            <input id="focusKeyword" maxlength="120" placeholder="Ví dụ: bệnh parvo ở chó, sữa tắm cho chó poodle...">

            <div class="serp-box">
              <div class="serp-switch">
                <strong style="margin-right:auto;font-size:12.5px;color:#334155;">Xem trước trên Google (Snippet Preview)</strong>
                <button type="button" class="active" onclick="setSerpMode('desktop', this)">Máy tính</button>
                <button type="button" onclick="setSerpMode('mobile', this)">Điện thoại</button>
              </div>
              <div class="serp-preview" id="serpPreview">
                <div class="serp-url" id="serpUrl">https://mastercareforpet.com/bai-viet/bai-viet</div>
                <div class="serp-title" id="serpTitle">Tiêu đề bài viết - MasterCare For Pet</div>
                <div class="serp-desc" id="serpDesc">Nhập Meta Description để xem mô tả hiển thị trên kết quả tìm kiếm Google...</div>
              </div>

              <label for="seoTitle">Tiêu đề SEO (Title tag) &mdash; <span id="seoTitleCount">0/60 ký tự</span></label>
              <input id="seoTitle" maxlength="120" placeholder="Để trống sẽ tự dùng Tiêu đề H1 ở trên">
              <div class="meter-track"><div class="meter-fill" id="seoTitleMeter" style="width:0%;background:#dc2626;"></div></div>

              <label for="metaDesc">Thẻ mô tả (Meta Description) &mdash; <span id="metaDescCount">0/160 ký tự</span></label>
              <textarea id="metaDesc" rows="2" maxlength="300" placeholder="Viết 120–160 ký tự hấp dẫn, có chứa từ khóa chính..."></textarea>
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
            <button class="btn btn-secondary btn-block" id="cancelEditBtn" style="display:none;" onclick="handleCancelEditClick()">Hủy sửa</button>
          </div>
          <div class="msg" id="postMsg"></div>
        </div>

        <div class="wp-card">
          <div class="wp-card-head">
            <span>Chuyên mục</span>
            <button type="button" class="btn btn-outline" style="padding:3px 9px;font-size:11.5px;" onclick="openQuickCatModal('post')">+ Tạo mới</button>
          </div>
          <select id="category">
            <option value="Tin tức">Tin tức</option>
            <option value="Kiến thức về thú cưng">Kiến thức về thú cưng</option>
            <option value="Bí quyết chăm sóc">Bí quyết chăm sóc</option>
          </select>
        </div>

        <div class="wp-card">
          <div class="wp-card-head">
            <span>Ảnh đại diện (Featured Image)</span>
            <button type="button" class="btn btn-outline" style="padding:2px 8px;font-size:11px;color:#b91c1c;border-color:#fecaca;" onclick="clearCoverImg()">Gỡ</button>
          </div>
          <div class="cover-box">
            <img id="coverPreviewImg" alt="" onerror="onCoverPreviewError()">
            <div class="cover-empty" id="coverEmpty">Chưa có ảnh bìa (16:9)</div>
            <button type="button" class="btn btn-outline btn-block" style="margin-bottom:8px;" onclick="document.getElementById('coverFileInput').click()">Tải ảnh bìa (tự nén WebP)</button>
            <input type="file" id="coverFileInput" accept="image/*" style="display:none">
            <input id="coverUrl" maxlength="300" placeholder="Hoặc dán URL ảnh bìa...">
            <label for="coverAlt" style="text-align:left;margin-top:8px;">Alt text ảnh bìa (chứa từ khóa)</label>
            <input id="coverAlt" maxlength="180" placeholder="Mô tả ảnh đại diện bài viết...">
          </div>
        </div>

        <div class="wp-card" id="mediaPanelCard">
          <div class="wp-card-head">
            <span>Kho ảnh nhanh (Chèn trực tiếp)</span>
          </div>
          <div class="mp-drop" id="mpDropZone" onclick="document.getElementById('mpFileInput').click()">
            Kéo thả ảnh vào đây / bấm để tải lên (WebP)
          </div>
          <input type="file" id="mpFileInput" accept="image/*" multiple style="display:none">
          <div class="mp-tabs">
            <button type="button" class="mp-tab active" id="mpTabFree" onclick="switchMediaTab('free')">Miễn phí</button>
            <button type="button" class="mp-tab" id="mpTabUploaded" onclick="switchMediaTab('uploaded')">Đã tải</button>
            <button type="button" class="mp-tab" id="mpTabProd" onclick="switchMediaTab('prod')">SP Shop</button>
          </div>
          <div id="mpSearchWrap">
            <div style="display:flex;gap:5px;">
              <input id="mpQuery" placeholder="Từ khóa ảnh (vd: cat litter, poodle)..." oninput="syncMpExtLinks()">
              <button type="button" class="btn btn-primary" style="padding:6px 10px;font-size:12px;" onclick="searchMediaPanel()">Tìm</button>
            </div>
            <div class="mp-ext">
              <a id="mpExtGFree" href="https://www.google.com/search?tbm=isch&tbs=sur:cl&q=dog+cat+pet+care" target="_blank" rel="noopener">Google miễn phí</a>
              <a id="mpExtGAll" href="https://www.google.com/search?tbm=isch&q=dog+cat+pet+care" target="_blank" rel="noopener">Google Ảnh</a>
              <a id="mpExtPexels" href="https://www.pexels.com/search/dog%20cat/" target="_blank" rel="noopener">Pexels</a>
              <a id="mpExtUnsplash" href="https://unsplash.com/s/photos/dog-cat" target="_blank" rel="noopener">Unsplash</a>
            </div>
          </div>
          <div id="mpStatus" style="font-size:11px;color:#64748b;margin-bottom:6px;">Bấm <b>Tìm</b> để lấy ảnh miễn phí hoặc kéo thả ảnh từ máy / Google.</div>
          <div class="mp-grid" id="mpGrid"></div>
          <div style="font-size:10.5px;color:#64748b;margin-top:7px;">
            <b>Bìa</b>: đặt Ảnh đại diện &middot; <b>+ Chèn</b>: chèn thẳng kèm Alt &amp; chú thích vào bài.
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

  <div class="mc-toast-stack" id="mcToastStack" aria-live="polite"></div>

  <div class="modal-backdrop" id="mcConfirmModal" style="z-index:1500;">
    <div class="mc-dlg-card">
      <h3 class="mc-dlg-title" id="mcConfirmTitle">Xác nhận thao tác</h3>
      <p class="mc-dlg-msg" id="mcConfirmMsg"></p>
      <div class="mc-dlg-acts">
        <button type="button" class="btn btn-secondary" id="mcConfirmCancelBtn">Hủy</button>
        <button type="button" class="btn btn-primary" id="mcConfirmOkBtn">Đồng ý</button>
      </div>
    </div>
  </div>

  <div class="modal-backdrop" id="imgUrlModal" style="z-index:1400;">
    <div class="mc-dlg-card">
      <h3 class="mc-dlg-title">Chèn ảnh từ URL</h3>
      <label for="imgUrlInput">Đường dẫn ảnh (https://... hoặc /media/...)</label>
      <input type="text" id="imgUrlInput" maxlength="400" placeholder="https://example.com/anh-minh-hoa.jpg">
      <label for="imgUrlAltInput">Mô tả ngắn / Alt text (tùy chọn — sửa lại sau vẫn được)</label>
      <input type="text" id="imgUrlAltInput" maxlength="240" placeholder="Để trống sẽ tự lấy theo từ khóa chính">
      <div class="mc-dlg-acts">
        <button type="button" class="btn btn-secondary" onclick="closeImgUrlModal()">Hủy</button>
        <button type="button" class="btn btn-primary" onclick="submitImgUrlModal()">Chèn vào bài</button>
      </div>
    </div>
  </div>

  <div class="modal-backdrop" id="aiModal">
    <div class="ai-modal-card">
      <div class="ai-modal-head">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <b style="font-size:14.5px;">AI Tạo bài viết chuẩn SEO từ Link tham khảo</b>
          <span class="ai-pill" id="aiModePill">Prompt Cầu Nối (0 key)</span>
          <span class="ai-pill" id="aiPexelsPill">Pexels: Đang kiểm tra...</span>
        </div>
        <button type="button" class="btn btn-secondary" style="padding:5px 11px;font-size:12px;" onclick="closeAiModal()">Đóng</button>
      </div>
      <div class="ai-modal-body">
        <div>
          <div class="ai-box">
            <div class="ai-step-head"><span>Nguồn tham khảo &amp; Cấu hình bài viết</span><span class="ai-step-tag">Bước 1</span></div>
            <div class="ai-mini-tabs">
              <button type="button" class="ai-mini-tab active" id="aiSrcTabUrl" onclick="setAiSourceTab('url')">Đọc từ URL</button>
              <button type="button" class="ai-mini-tab" id="aiSrcTabText" onclick="setAiSourceTab('text')">Dán nội dung thủ công</button>
            </div>
            <div id="aiSrcUrlBox">
              <label for="aiSourceUrl" style="margin-top:4px;">Link bài viết tham khảo</label>
              <div class="ai-row">
                <input id="aiSourceUrl" placeholder="https://example.com/bai-viet-tham-khao...">
                <button type="button" class="btn btn-primary" id="aiExtractBtn" onclick="aiExtractUrl()">Đọc nội dung</button>
              </div>
              <div class="ai-extract-box" id="aiExtractStatus"></div>
            </div>
            <div id="aiSrcTextBox" style="display:none;">
              <label for="aiManualText" style="margin-top:4px;">Dán nội dung gốc cần viết lại (khi web nguồn chặn bot)</label>
              <textarea id="aiManualText" rows="4" placeholder="Dán toàn bộ nội dung bài tham khảo vào đây..."></textarea>
            </div>
            <div class="ai-grid2">
              <div>
                <label for="aiCategory">Chuyên mục</label>
                <select id="aiCategory"></select>
              </div>
              <div>
                <label for="aiLength">Độ dài &amp; Giọng văn</label>
                <select id="aiLength">
                  <option value="standard">Chuẩn SEO (800–1.000 từ)</option>
                  <option value="short">Ngắn gọn (550–700 từ)</option>
                  <option value="deep">Chuyên sâu (1.200+ từ)</option>
                </select>
              </div>
            </div>
            <label for="aiKeyword">Từ khóa chính (2–5 từ; để trống AI tự chọn chuẩn SEO)</label>
            <input id="aiKeyword" maxlength="120" placeholder="VD: tắm cho chó poodle" oninput="checkAiKeywordLen()">
            <div id="aiKwWarn" style="display:none;font-size:11.5px;color:#b45309;margin-top:4px;"></div>
            <label class="ai-chk"><input type="checkbox" id="aiChkInline" checked> Tự chèn hyperlink nội bộ trong đoạn văn (chỉ URL D1 thật)</label>
            <label class="ai-chk"><input type="checkbox" id="aiChkRelated" checked> Tự thêm khung "Sản phẩm &amp; Bài viết liên quan" cuối bài</label>
          </div>
          <div class="ai-box">
            <div class="ai-step-head">
              <span>Link nội bộ D1 tự khớp (0% link chết 404)</span>
              <button type="button" class="btn btn-outline" style="padding:3px 9px;font-size:11px;" onclick="aiRefreshLinks()">Tìm lại theo từ khóa</button>
            </div>
            <div class="ai-link-list" id="aiLinkList"><div style="padding:12px;color:#64748b;font-size:12px;">Đọc URL hoặc bấm "Tìm lại theo từ khóa" để khớp sản phẩm &amp; bài viết liên quan.</div></div>
          </div>
        </div>
        <div>
          <div class="ai-box">
            <div class="ai-step-head">
              <span>Sinh bài viết chuẩn SEO</span>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="ai-mini-tab active" id="aiGenTabBridge" onclick="setAiGenMode('bridge')">Prompt Cầu Nối (0 key)</button>
                <button type="button" class="ai-mini-tab" id="aiGenTabAuto" onclick="setAiGenMode('auto')">Tự động 1-click</button>
              </div>
            </div>
            <div id="aiPanelBridge">
              <div class="ai-row" style="justify-content:space-between;flex-wrap:wrap;margin-bottom:6px;">
                <span style="font-size:12px;font-weight:700;color:#334155;">1. Prompt gói sẵn nội dung + URL thật D1</span>
                <button type="button" class="btn btn-outline" style="padding:4px 9px;font-size:11.5px;" onclick="aiBuildPrompt()">Tạo Prompt</button>
              </div>
              <textarea id="aiPromptOut" class="ai-prompt-box" readonly placeholder="Bấm 'Tạo Prompt' sau khi đọc URL hoặc dán nội dung gốc..."></textarea>
              <div class="ai-row" style="margin-top:7px;flex-wrap:wrap;">
                <button type="button" class="btn-ai-trigger" onclick="aiCopyPrompt()">Copy Prompt</button>
                <span style="font-size:11.5px;color:#64748b;">Mở nhanh:</span>
                <a class="btn btn-outline" style="padding:4px 9px;font-size:11.5px;text-decoration:none;" href="https://chat.deepseek.com" target="_blank" rel="noopener">DeepSeek</a>
                <a class="btn btn-outline" style="padding:4px 9px;font-size:11.5px;text-decoration:none;" href="https://chatgpt.com" target="_blank" rel="noopener">ChatGPT</a>
                <a class="btn btn-outline" style="padding:4px 9px;font-size:11.5px;text-decoration:none;" href="https://gemini.google.com" target="_blank" rel="noopener">Gemini</a>
              </div>
              <label for="aiJsonIn" style="margin-top:10px;">2. Dán kết quả JSON từ webchat</label>
              <textarea id="aiJsonIn" rows="3" placeholder='Dán khối { "title": "...", "content_html": "..." } trả về từ DeepSeek / ChatGPT / Gemini...'></textarea>
              <div class="ai-row" style="margin-top:7px;justify-content:space-between;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" onclick="aiParsePastedJson()">Phân tích JSON &amp; Chấm SEO</button>
                <span style="font-size:11px;color:#64748b;">Tự bóc khối &#96;&#96;&#96;json và lọc URL lạ</span>
              </div>
            </div>
            <div id="aiPanelAuto" style="display:none;">
              <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:11px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:#115e59;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
                  <span><b id="aiGeminiModelTxt">Gemini API</b></span>
                  <span id="aiQuotaTxt">Còn 0/20 lượt hôm nay</span>
                </div>
                <div id="aiKeyStatusBox" style="background:#fff;border:1px solid #99f6e4;border-radius:7px;padding:8px 10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;">
                  <span id="aiKeyStatusText">Đang kiểm tra Google API Key của tài khoản...</span>
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline" id="aiQuickTestBtn" style="padding:4px 9px;font-size:11px;" onclick="quickTestGeminiInModal()">Test model này</button>
                    <button type="button" class="btn btn-outline" id="aiQuickBenchBtn" style="padding:4px 9px;font-size:11px;color:#0f766e;border-color:#99f6e4;" onclick="quickBenchmarkGeminiInModal()">Chọn model tốt nhất</button>
                    <button type="button" class="btn btn-outline" id="aiManageKeyBtn" style="padding:4px 9px;font-size:11px;" onclick="goToAccountApiKey()">Quản lý key</button>
                  </div>
                </div>
                <div id="aiQuickTestMsg" style="display:none;font-size:11.5px;margin:-3px 0 8px;padding:6px 8px;border-radius:6px;line-height:1.4;"></div>
                <button type="button" class="btn-ai-trigger" id="aiAutoGenBtn" style="width:100%;padding:10px;" onclick="aiGenerateAuto()">Sinh bài chuẩn SEO + Chèn link + Gợi ý ảnh (1-click)</button>
                <div id="aiAutoHint" style="font-size:11.5px;color:#475569;margin-top:7px;"></div>
              </div>
            </div>
            <div class="ai-preview-card" id="aiResultPreview"></div>
            <div class="msg" id="aiGenMsg" style="margin-top:6px;"></div>
          </div>
          <div class="ai-box">
            <div class="ai-step-head"><span>Chọn ảnh minh họa (tự động tìm miễn phí)</span><span class="ai-step-tag">Bước 3</span></div>
            <div class="ai-mini-tabs">
              <button type="button" class="ai-mini-tab active" id="aiImgTabPexels" onclick="setAiImgTab('pexels')">Ảnh miễn phí (Tự động tìm)</button>
              <button type="button" class="ai-mini-tab" id="aiImgTabProd" onclick="setAiImgTab('prod')">Ảnh SP MasterCare (D1, 0 key)</button>
            </div>
            <div id="aiPexelsWrap">
              <div class="ai-row">
                <input id="aiImgQuery" placeholder="Từ khóa ảnh tiếng Anh (vd: poodle bath grooming)..." oninput="updateExternalImgLinks()">
                <button type="button" class="btn btn-outline" onclick="aiSearchPexels()">Tìm ảnh</button>
              </div>
              <div class="ai-row" style="margin-top:6px;flex-wrap:wrap;gap:5px;" id="aiExtImgLinks">
                <span style="font-size:11px;color:#64748b;">Mở nhanh:</span>
                <a class="btn btn-outline" style="padding:3px 8px;font-size:11px;text-decoration:none;" id="lnkGoogleFree" href="https://www.google.com/search?tbm=isch&tbs=sur:cl&q=dog+cat+pet+care" target="_blank" rel="noopener">Google Ảnh (miễn phí)</a>
                <a class="btn btn-outline" style="padding:3px 8px;font-size:11px;text-decoration:none;" id="lnkGoogleAll" href="https://www.google.com/search?tbm=isch&q=dog+cat+pet+care" target="_blank" rel="noopener">Google Ảnh</a>
                <a class="btn btn-outline" style="padding:3px 8px;font-size:11px;text-decoration:none;" id="lnkPexelsWeb" href="https://www.pexels.com/search/dog%20cat/" target="_blank" rel="noopener">Pexels</a>
                <a class="btn btn-outline" style="padding:3px 8px;font-size:11px;text-decoration:none;" id="lnkUnsplashWeb" href="https://unsplash.com/s/photos/dog-cat" target="_blank" rel="noopener">Unsplash</a>
                <a class="btn btn-outline" style="padding:3px 8px;font-size:11px;text-decoration:none;" id="lnkPixabayWeb" href="https://pixabay.com/images/search/dog%20cat/" target="_blank" rel="noopener">Pixabay</a>
              </div>
              <div id="aiPexelsNote" style="font-size:11.5px;color:#64748b;margin-top:5px;"></div>
              <div class="ai-img-grid" id="aiPexelsGrid"></div>
            </div>
            <div id="aiProdImgWrap" style="display:none;">
              <div class="ai-img-grid" id="aiProdImgGrid"></div>
            </div>
          </div>
        </div>
      </div>
      <div class="ai-modal-foot">
        <div style="font-size:12px;color:#334155;">
          <span class="badge pill-ok" id="aiSeoScorePill" style="margin-right:6px;">SEO: chưa có kết quả</span>
          Luôn đổ vào form ở trạng thái <b>Nháp</b> để rà soát trước khi Đăng.
        </div>
        <div class="ai-row">
          <button type="button" class="btn btn-secondary" onclick="closeAiModal()">Hủy</button>
          <button type="button" class="btn btn-primary" id="aiApplyBtn" onclick="aiApplyToEditor()" disabled>Đổ vào trình soạn thảo (Nháp)</button>
        </div>
      </div>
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
      <button type="button" class="btn btn-primary" onclick="handleNewPostClick()">+ Viết bài mới</button>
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
          <label for="prodCat" style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span>Nhóm sản phẩm</span>
            <button type="button" class="btn btn-outline" style="padding:2px 8px;font-size:11px;font-weight:700;" onclick="openQuickCatModal('product')">+ Tạo mới</button>
          </label>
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
      <label>Mô tả chi tiết sản phẩm</label>
      <div class="toolbar" id="prodToolbar">
        <div class="tb-grp">
          <button type="button" onmousedown="event.preventDefault()" onclick="prodFmt('undo')" title="Hoàn tác (Ctrl+Z)">&#8630;</button>
          <button type="button" onmousedown="event.preventDefault()" onclick="prodFmt('redo')" title="Làm lại (Ctrl+Y)">&#8631;</button>
        </div>
        <div class="tb-grp">
          <button type="button" id="prodBtnBold" onmousedown="event.preventDefault()" onclick="prodFmt('bold')" title="In đậm / Tắt in đậm"><b>B</b></button>
          <button type="button" id="prodBtnItalic" onmousedown="event.preventDefault()" onclick="prodFmt('italic')" title="In nghiêng"><i>I</i></button>
          <button type="button" id="prodBtnUnderline" onmousedown="event.preventDefault()" onclick="prodFmt('underline')" title="Gạch chân"><u>U</u></button>
          <button type="button" id="prodBtnStrike" onmousedown="event.preventDefault()" onclick="prodFmt('strikeThrough')" title="Gạch ngang"><s>S</s></button>
        </div>
        <div class="tb-grp">
          <button type="button" id="prodBtnH2" onmousedown="event.preventDefault()" onclick="prodFmt('formatBlock','H2')" title="Tiêu đề lớn (H2)">H2</button>
          <button type="button" id="prodBtnH3" onmousedown="event.preventDefault()" onclick="prodFmt('formatBlock','H3')" title="Tiêu đề nhỏ (H3)">H3</button>
          <button type="button" id="prodBtnP" onmousedown="event.preventDefault()" onclick="prodFmt('formatBlock','P')" title="Đoạn văn thường (không in đậm)">P</button>
        </div>
        <div class="tb-grp">
          <button type="button" onmousedown="event.preventDefault()" onclick="prodFmt('insertUnorderedList')" title="Danh sách chấm">&bull; Danh sách</button>
          <button type="button" onmousedown="event.preventDefault()" onclick="prodFmt('insertOrderedList')" title="Danh sách số">1. Danh sách</button>
          <button type="button" onmousedown="event.preventDefault()" onclick="prodClearFormat()" title="Xóa định dạng / Tắt in đậm về chữ thường">Tx</button>
        </div>
        <div class="tb-grp">
          <button type="button" onmousedown="event.preventDefault()" onclick="document.getElementById('prodDescImgFile').click()" title="Chèn ảnh vào mô tả">Chèn ảnh</button>
          <button type="button" id="prodHtmlModeBtn" onmousedown="event.preventDefault()" onclick="toggleProdHtmlSource()" title="Xem / sửa mã HTML">&lt;/&gt;</button>
        </div>
        <input type="file" id="prodDescImgFile" accept="image/*" style="display:none" onchange="uploadProdDescImage(this)">
      </div>
      <div class="editor" id="prodDescEditor" contenteditable="true" data-placeholder="Nhập mô tả chi tiết sản phẩm tại đây..." style="min-height:180px;"></div>
      <textarea class="html-src-area" id="prodDescHtmlArea" spellcheck="false" style="min-height:180px;max-height:420px;" placeholder="Mã HTML mô tả sản phẩm..."></textarea>
      <div style="font-size:11.5px;color:#64748b;margin-top:4px;">Mẹo: Nếu chữ bị in đậm sau khi dán từ Word/Zalo, hãy bôi đen (hoặc bấm <code>Ctrl+A</code>) rồi bấm <b>P</b> hoặc <b>Tx</b> để đưa về chữ thường.</div>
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

  <div class="panel" id="p${catsTabIndex}">
    <div class="wp-card" id="catFormCard">
      <div class="wp-card-head">
        <span id="catFormTitle">+ Tạo chuyên mục mới</span>
        <button type="button" class="btn btn-secondary" id="catCancelEditBtn" style="padding:4px 10px;display:none;" onclick="resetCatForm()">Hủy sửa</button>
      </div>
      <div style="display:grid;grid-template-columns:180px 1fr 1fr 90px 90px;gap:10px;align-items:end;">
        <div>
          <label for="catType">Áp dụng cho</label>
          <select id="catType">
            <option value="product">Nhóm sản phẩm</option>
            <option value="post">Chuyên mục bài viết</option>
          </select>
        </div>
        <div>
          <label for="catName">Tên chuyên mục</label>
          <input id="catName" placeholder="VD: Đồ chơi thú cưng" oninput="onCatNameInput()">
        </div>
        <div>
          <label for="catSlug">Đường dẫn (slug)</label>
          <input id="catSlug" placeholder="tu-dong-tao" oninput="catSlugManual=true">
        </div>
        <div>
          <label for="catIcon">Icon</label>
          <input id="catIcon" placeholder="🧸" maxlength="12">
        </div>
        <div>
          <label for="catSort">Thứ tự</label>
          <input id="catSort" type="number" value="10">
        </div>
      </div>
      <div class="actions-row" style="margin-top:12px;">
        <button type="button" class="btn btn-primary" onclick="saveCategory()">Lưu chuyên mục</button>
        <span style="font-size:12px;color:#64748b;">Cả Admin &amp; Staff đều tạo mới được; chỉ Admin được sửa/ẩn/xóa.</span>
      </div>
      <div class="msg" id="catMsg"></div>
    </div>

    <div class="wp-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="catFilterType" style="max-width:220px;margin:0;" onchange="renderCategoriesTable()">
            <option value="">Tất cả (Sản phẩm &amp; Bài viết)</option>
            <option value="product">Nhóm sản phẩm</option>
            <option value="post">Chuyên mục bài viết</option>
          </select>
          <span id="catCountLabel" style="font-size:12.5px;color:#64748b;font-weight:600;"></span>
        </div>
      </div>
      <div class="table-wrap"><table id="categoriesTable"><tr><th>Loại</th><th>Tên chuyên mục</th><th>Slug</th><th>Đang dùng</th><th>Thứ tự</th><th>Trạng thái</th><th></th></tr></table></div>
    </div>
  </div>

  <div class="modal-backdrop" id="quickCatModal">
    <div class="modal-card" style="max-width:440px;">
      <div class="wp-card-head" style="margin-bottom:8px;">
        <span id="quickCatModalTitle">+ Tạo chuyên mục mới</span>
        <button type="button" class="btn btn-secondary" style="padding:4px 10px;" onclick="closeQuickCatModal()">Đóng</button>
      </div>
      <input type="hidden" id="quickCatType" value="post">
      <label for="quickCatName">Tên chuyên mục</label>
      <input id="quickCatName" placeholder="VD: Khuyến mãi hot" oninput="if(!quickCatSlugManual){ document.getElementById('quickCatSlug').value = slugifyVi(this.value); }">
      <label for="quickCatSlug">Đường dẫn (slug)</label>
      <input id="quickCatSlug" placeholder="tu-dong-tao" oninput="quickCatSlugManual=true">
      <label for="quickCatIcon">Icon / Emoji (tùy chọn)</label>
      <input id="quickCatIcon" placeholder="VD: 🎁" maxlength="12">
      <div class="actions-row" style="margin-top:12px;">
        <button type="button" class="btn btn-primary" onclick="submitQuickCat()">Tạo &amp; chọn ngay</button>
        <button type="button" class="btn btn-secondary" onclick="closeQuickCatModal()">Hủy</button>
      </div>
      <div class="msg" id="quickCatMsg"></div>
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
    <h3 id="userFormTitle" style="font-size:14px;margin:0 0 8px;">+ Tạo tài khoản mới</h3>
    <label>Tên đăng nhập</label><input id="newUsername">
    <label id="newPasswordLabel">Mật khẩu</label><input id="newPassword" type="password">
    <label>Họ tên hiển thị</label><input id="newDisplay">
    <div class="actions-row">
      <button class="btn btn-primary" id="userSaveBtn" onclick="createUser()">+ Tạo tài khoản</button>
      <a class="act" id="userCancelEditBtn" style="display:none;" onclick="cancelEditUser()">Hủy sửa</a>
    </div>
    <div class="msg" id="userMsg"></div>
    <div class="table-wrap"><table id="usersTable"><tr><th>Tài khoản</th><th>Họ tên</th><th>Vai trò</th><th>Google Key</th><th></th></tr></table></div>
  </div>`
      : ""
  }

  <div class="panel" id="p${pwTabIndex}">
    <div style="border:1px solid #99f6e4;background:#f0fdfa;border-radius:10px;padding:15px;margin-bottom:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
        <h3 style="font-size:14.5px;margin:0;color:#0f766e;">Google Gemini API Key cá nhân</h3>
        <span class="badge pill-ok" id="myGeminiStatusBadge">Đang kiểm tra...</span>
      </div>
      <div style="font-size:12px;color:#334155;margin-bottom:8px;line-height:1.5;">
        Mỗi nhân viên tự gắn 1 lần key Google riêng của mình để dùng tính năng <b>AI Tạo từ Link</b>. Key được <b>mã hóa AES-GCM</b> khi lưu trên server và không bao giờ hiển thị lại key gốc.
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:#0f766e;font-weight:700;margin-left:4px;">Lấy key miễn phí tại Google AI Studio &nearr;</a>
      </div>
      <div id="myGeminiSecretWarn" style="display:none;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:7px;padding:8px 10px;font-size:12px;margin-bottom:8px;"></div>
      <label for="myGeminiKeyInput" style="color:#115e59;margin-top:6px;">API Key Google (bắt đầu bằng AIza...)</label>
      <div class="ai-row">
        <input type="password" id="myGeminiKeyInput" autocomplete="off" data-lpignore="true" spellcheck="false" maxlength="256" placeholder="Dán key AIza... mới để lưu hoặc thay thế (để trống nếu chỉ muốn đổi model / test key đã lưu)">
        <button type="button" class="btn btn-outline" style="padding:8px 11px;font-size:12px;" onclick="toggleKeyVisibility('myGeminiKeyInput', this)">Hiện</button>
      </div>
      <div class="ai-grid2" style="margin-top:6px;">
        <div>
          <label for="myGeminiModel" style="color:#115e59;">Model Gemini sử dụng</label>
          <select id="myGeminiModel"></select>
        </div>
        <div>
          <label style="color:#115e59;">Key đang lưu trên tài khoản</label>
          <div id="myGeminiMetaBox" style="padding:9px 11px;border:1px solid #99f6e4;border-radius:8px;background:#fff;font-size:12.5px;color:#334155;">Chưa có</div>
        </div>
      </div>
      <div class="actions-row" style="margin-top:12px;">
        <button type="button" class="btn-ai-trigger" id="myGeminiSaveBtn" style="padding:9px 16px;" onclick="saveMyGeminiKey()">Lưu API Key &amp; Model</button>
        <button type="button" class="btn btn-outline" id="myGeminiTestBtn" style="padding:9px 14px;" onclick="testMyGeminiKey()">Test model đang chọn</button>
        <button type="button" class="btn btn-primary" id="myGeminiBenchBtn" style="padding:9px 14px;" onclick="benchmarkMyGeminiModels()">Test &amp; ưu tiên model tốt nhất</button>
        <button type="button" class="btn btn-outline" id="myGeminiDelBtn" style="padding:9px 14px;color:#b91c1c;border-color:#fecaca;display:none;" onclick="deleteMyGeminiKey()">Xóa key đã lưu</button>
      </div>
      <div class="msg" id="myGeminiMsg"></div>
      <div id="myGeminiTestMsg" style="display:none;margin-top:8px;padding:9px 11px;border-radius:8px;font-size:12.5px;line-height:1.45;"></div>
      <div id="myGeminiSpecsBox" style="display:none;margin-top:8px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;font-size:12px;color:#334155;"></div>
      <div id="myGeminiBenchWrap" style="display:none;margin-top:10px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <b style="font-size:12.5px;color:#1c3d5a;">Kết quả test &amp; thông số từng model</b>
          <span id="myGeminiBenchSummary" style="font-size:11.5px;color:#475569;"></span>
        </div>
        <div class="table-wrap"><table id="myGeminiBenchTable" style="margin-top:4px;font-size:12px;"></table></div>
      </div>
    </div>

    <h3 style="font-size:14.5px;margin:0 0 6px;color:#1c3d5a;">Đổi mật khẩu tài khoản</h3>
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
var isPostDirty = false;
var legacySlugLocked = false;
var legacySlugUnlocked = false;
var SITE_ORIGIN = (location && (location.protocol === 'https:' || location.protocol === 'http:')) ? location.origin : 'https://mastercareforpet.com';
var PRODUCTS_TAB = ${productsTabIndex};
var CATS_TAB = ${catsTabIndex};
var USERS_TAB = ${usersTabIndex};
var PW_TAB = ${pwTabIndex};
var STATS_TAB = ${statsTabIndex};
var LEADS_TAB = ${leadsTabIndex};
var IS_ADMIN = ${isAdmin ? "true" : "false"};
var CURRENT_USER_ID = ${Number(user.id)};
var PRODUCT_CAT_LABELS = ${JSON.stringify(PRODUCT_CATEGORIES)};
var allCategoriesCache = [];
var editingCatId = null;
var catSlugManual = false;
var quickCatSlugManual = false;
var allProductsCache = [];
var allPostsCache = [];
var LEGACY_POST_SLUGS = new Set(${JSON.stringify(POST_SLUGS)});
function postUrl(slug){ return LEGACY_POST_SLUGS.has(slug) ? '/posts/' + slug + '.html' : '/bai-viet/' + slug; }
var editingProdId = null;
var prodSlugManual = false;
var PRODUCT_SLUGS = ${JSON.stringify(PRODUCT_SLUGS)};
var INTERNAL_HUBS = [
  { label: "Trang chủ MasterCare For Pet", url: "/" },
  { label: "Cửa hàng sản phẩm chính hãng", url: "/shop.html" },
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
  if(i===CATS_TAB) loadCategories();
  if(i===STATS_TAB) loadStats();
  if(i===LEADS_TAB) loadLeads();
  if(USERS_TAB>=0 && i===USERS_TAB) loadUsers();
  if(i===PW_TAB) loadMyGeminiKey();
}
function escapeHtmlAttr(str){
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function saveEditorSelection(){
  var ed = document.getElementById('editor');
  var sel = window.getSelection();
  if(ed && sel && sel.rangeCount > 0 && ed.contains(sel.anchorNode)){
    savedSelectionRange = sel.getRangeAt(0).cloneRange();
  }
}
// ---- Custom Toast & Confirm Dialogs (Zero native alert/confirm/prompt) ----
function mcToast(message, type){
  var stack = document.getElementById('mcToastStack');
  if(!stack) return;
  var kind = (type === 'success' || type === 'error' || type === 'warn') ? type : 'info';
  var el = document.createElement('div');
  el.className = 'mc-toast ' + kind;
  var txt = document.createElement('span');
  txt.textContent = String(message || '');
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'mc-toast-x';
  closeBtn.innerHTML = '&times;';
  closeBtn.onclick = function(){ if(el.parentNode) el.parentNode.removeChild(el); };
  el.append(txt, closeBtn);
  stack.appendChild(el);
  setTimeout(function(){ if(el.parentNode) el.parentNode.removeChild(el); }, kind === 'error' ? 5000 : 3500);
}
var mcConfirmResolver = null;
function mcConfirm(title, message, okLabel, isDanger){
  var modal = document.getElementById('mcConfirmModal');
  if(!modal) return Promise.resolve(false);
  document.getElementById('mcConfirmTitle').textContent = title || 'Xác nhận thao tác';
  document.getElementById('mcConfirmMsg').textContent = message || '';
  var okBtn = document.getElementById('mcConfirmOkBtn');
  var cancelBtn = document.getElementById('mcConfirmCancelBtn');
  okBtn.textContent = okLabel || 'Đồng ý';
  okBtn.className = 'btn ' + (isDanger ? 'btn-danger' : 'btn-primary');
  modal.classList.add('open');
  return new Promise(function(resolve){
    mcConfirmResolver = resolve;
    function finish(val){
      modal.classList.remove('open');
      mcConfirmResolver = null;
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(val);
    }
    okBtn.onclick = function(){ finish(true); };
    cancelBtn.onclick = function(){ finish(false); };
  });
}
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape'){
    var cm = document.getElementById('mcConfirmModal');
    if(cm && cm.classList.contains('open') && mcConfirmResolver){
      cm.classList.remove('open');
      var fn = mcConfirmResolver; mcConfirmResolver = null; fn(false);
      return;
    }
    closeImgUrlModal();
  }
});

async function confirmDiscardUnsaved(){
  if(!isPostDirty) return true;
  return await mcConfirm('Chưa lưu thay đổi', 'Bài viết đang soạn chưa được lưu. Bạn có chắc muốn bỏ thay đổi hiện tại?', 'Bỏ thay đổi', true);
}
async function handleCancelEditClick(){
  if(await confirmDiscardUnsaved()) cancelEdit();
}
async function handleNewPostClick(){
  if(!(await confirmDiscardUnsaved())) return;
  cancelEdit();
  showTab(0);
}
function fmt(cmd, val){ document.getElementById('editor').focus(); document.execCommand(cmd, false, val); isPostDirty = true; scheduleSeoCheck(); }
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
  isPostDirty = true;
  scheduleSeoCheck();
}
function insertFigureAtCursor(url, alt, caption, sizeCls, alignCls, autoEdit){
  var safeUrl = escapeHtmlAttr(url);
  var safeAlt = escapeHtmlAttr(alt || 'MasterCare For Pet');
  var capText = caption !== undefined ? String(caption || '').trim() : String(alt || '').trim();
  var sz = (sizeCls === 'sm' || sizeCls === 'full') ? sizeCls : 'md';
  var al = (alignCls === 'left' || alignCls === 'right') ? alignCls : 'center';
  var fig = '<figure class="mc-fig-' + sz + ' mc-align-' + al + '"><img data-mc-new-img="1" src="' + safeUrl + '" alt="' + safeAlt + '">';
  if(capText) fig += '<figcaption>' + escapeHtmlAttr(capText) + '</figcaption>';
  fig += '</figure><p><br></p>';
  insertHtmlAtCursor(fig);
  var ed = document.getElementById('editor');
  var inserted = ed ? ed.querySelector('img[data-mc-new-img="1"]') : null;
  if(inserted){
    inserted.removeAttribute('data-mc-new-img');
    if(autoEdit !== false){
      openImgInspectorFor(inserted);
      try { inserted.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      mcToast('Đã chèn ảnh! Anh/chị sửa Alt, chú thích hoặc kích thước ngay bên dưới.', 'success');
    }
  }
}
function insertImgWithAlt(url){
  var defaultAlt = document.getElementById('focusKeyword').value.trim() || document.getElementById('title').value.trim() || 'MasterCare For Pet';
  insertFigureAtCursor(url, defaultAlt, defaultAlt, 'md', 'center', true);
}
function normalizeEditorLinkUrl(raw){
  var u = String(raw || '').trim();
  if(!u) return '';
  var lower = u.toLowerCase();
  if(u.startsWith('/') || u.startsWith('#') || lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:') || lower.startsWith('tel:')) return u;
  if(/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u)) return '';
  return 'https://' + u;
}
function insertImgUrl(){
  if(htmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi chèn ảnh.', 'warn'); return; }
  saveEditorSelection();
  document.getElementById('imgUrlInput').value = '';
  document.getElementById('imgUrlAltInput').value = '';
  document.getElementById('imgUrlModal').classList.add('open');
  setTimeout(function(){ document.getElementById('imgUrlInput').focus(); }, 30);
}
function closeImgUrlModal(){
  var m = document.getElementById('imgUrlModal');
  if(m) m.classList.remove('open');
}
function submitImgUrlModal(){
  var raw = document.getElementById('imgUrlInput').value.trim();
  if(!raw){ mcToast('Vui lòng dán đường dẫn ảnh.', 'warn'); return; }
  var lower = raw.toLowerCase();
  if(/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) && !lower.startsWith('https://') && !lower.startsWith('http://')){
    mcToast('Chỉ hỗ trợ URL ảnh http://, https:// hoặc đường dẫn /...', 'error');
    return;
  }
  var alt = document.getElementById('imgUrlAltInput').value.trim() || document.getElementById('focusKeyword').value.trim() || document.getElementById('title').value.trim() || 'MasterCare For Pet';
  closeImgUrlModal();
  insertFigureAtCursor(raw, alt, alt, 'md', 'center', true);
}
function insertLink(){
  if(htmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi chèn liên kết.', 'warn'); return; }
  saveEditorSelection();
  var selectedText = savedSelectionRange ? savedSelectionRange.toString().trim() : '';
  var label = selectedText || 'Liên kết mới';
  insertHtmlAtCursor('<a data-mc-new-link="1" href="https://" target="_blank" rel="noopener noreferrer">' + escapeHtmlAttr(label) + '</a>');
  var ed = document.getElementById('editor');
  var inserted = ed ? ed.querySelector('a[data-mc-new-link="1"]') : null;
  if(inserted){
    inserted.removeAttribute('data-mc-new-link');
    openLinkInspectorFor(inserted);
    var urlEl = document.getElementById('insLinkUrl');
    if(urlEl){ urlEl.focus(); urlEl.select(); }
    mcToast('Đã chèn link! Dán URL & chỉnh chữ hiển thị ngay bên dưới.', 'info');
  }
}
function triggerUpload(){ saveEditorSelection(); document.getElementById('imgFileInput').click(); }
async function unlockLegacySlug(){
  if(!IS_ADMIN) return;
  const ok = await mcConfirm('Cảnh báo SEO', 'Đổi slug của bài viết cũ (/posts/*.html) có thể làm hỏng URL cũ và gây lỗi 404 nếu không redirect. Bạn vẫn muốn mở khóa?', 'Mở khóa slug', true);
  if(!ok) return;
  legacySlugUnlocked = true;
  document.getElementById('slug').readOnly = false;
  document.getElementById('unlockSlugBtn').style.display = 'none';
  document.getElementById('legacySlugNote').textContent = 'Đã mở khóa slug bài viết cũ — hãy cẩn trọng khi đổi URL!';
  mcToast('Đã mở khóa slug bài viết cũ.', 'warn');
}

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
function onCoverPreviewError(){
  var img = document.getElementById('coverPreviewImg');
  var emp = document.getElementById('coverEmpty');
  img.style.display = 'none';
  emp.textContent = 'Không tải được ảnh bìa — kiểm tra lại URL';
  emp.style.display = 'flex';
}
function updateCoverPreview(){
  var url = document.getElementById('coverUrl').value.trim();
  var img = document.getElementById('coverPreviewImg');
  var emp = document.getElementById('coverEmpty');
  if(url){
    emp.textContent = 'Chưa có ảnh bìa (16:9)';
    img.src = url;
    img.style.display = 'block';
    emp.style.display = 'none';
  } else {
    img.removeAttribute('src');
    img.style.display = 'none';
    emp.textContent = 'Chưa có ảnh bìa (16:9)';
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
  var curSlugVal = slugEl.value.trim();
  var curPermalink = postUrl(curSlugVal || 'bai-viet');
  var payload = {
    title: title,
    slug: curSlugVal,
    permalink: curPermalink,
    seo_title: document.getElementById('seoTitle').value,
    meta_description: document.getElementById('metaDesc').value,
    focus_keyword: document.getElementById('focusKeyword').value,
    content_html: getCleanEditorHtml(),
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
  var previewPath = postUrl(res.effective_slug || 'bai-viet');
  document.getElementById('serpUrl').textContent = SITE_ORIGIN + previewPath;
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
    ['good', 'Schema JSON-LD (Article + BreadcrumbList)', 'Tự động gắn khi xem tại ' + previewPath]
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
  scheduleLocalDraftSave();
}

['title','seoTitle','metaDesc','focusKeyword','coverUrl','coverAlt'].forEach(function(id){
  document.getElementById(id).addEventListener('input', function(){
    isPostDirty = true;
    if(id === 'coverUrl') updateCoverPreview();
    scheduleSeoCheck();
  });
});
document.getElementById('category').addEventListener('change', function(){ isPostDirty = true; scheduleLocalDraftSave(); });
document.getElementById('slug').addEventListener('input', function(){
  if(legacySlugLocked && !legacySlugUnlocked) return;
  isPostDirty = true;
  slugManuallyEdited = true;
  scheduleSeoCheck();
});
document.getElementById('editor').addEventListener('input', function(){
  isPostDirty = true;
  scheduleSeoCheck();
});
document.getElementById('htmlSrcArea').addEventListener('input', function(){
  isPostDirty = true;
  scheduleSeoCheck();
});
window.addEventListener('beforeunload', function(e){
  if(isPostDirty){ e.preventDefault(); e.returnValue = ''; }
});
async function uploadImageBlobAndGetUrl(file, maxW, quality){
  const data = await compressToWebP(file, maxW, quality);
  const r = await fetch('/api/upload', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ filename: file.name || 'pasted.webp', content_type: data.type, data_base64: data.b64 })
  });
  const d = await r.json().catch(function(){ return {}; });
  if(!r.ok || !d.url) throw new Error(d.error || ('Lỗi tải ảnh (HTTP ' + r.status + ')'));
  return d;
}
async function dataUrlToBlob(dataUrl){
  const res = await fetch(dataUrl);
  return await res.blob();
}
async function convertInlineDataImagesInEditor(){
  const ed = document.getElementById('editor');
  const imgs = Array.prototype.slice.call(ed.querySelectorAll('img[src^="data:image/"]'));
  if(!imgs.length) return;
  const msg = document.getElementById('postMsg');
  msg.style.color = '#1e40af';
  msg.textContent = 'Đang tự tải ' + imgs.length + ' ảnh dán lên máy chủ...';
  let okCount = 0;
  for(let i = 0; i < imgs.length; i++){
    const im = imgs[i];
    try {
      const blob = await dataUrlToBlob(im.getAttribute('src'));
      const file = new File([blob], 'pasted-' + Date.now() + '-' + i + '.png', { type: blob.type || 'image/png' });
      const d = await uploadImageBlobAndGetUrl(file, 1200, 0.82);
      im.setAttribute('src', d.url);
      if(!im.getAttribute('alt')){
        im.setAttribute('alt', document.getElementById('focusKeyword').value.trim() || document.getElementById('title').value.trim() || 'MasterCare For Pet');
      }
      okCount++;
    } catch (err) {
      im.setAttribute('data-upload-error', '1');
    }
  }
  isPostDirty = true;
  scheduleSeoCheck();
  if(okCount === imgs.length){
    msg.style.color = '#15803d';
    msg.textContent = 'Đã tự động tải ' + okCount + ' ảnh dán lên máy chủ (WebP).';
  } else {
    msg.style.color = '#b91c1c';
    msg.textContent = 'Một số ảnh dán chưa tải lên được (' + okCount + '/' + imgs.length + '). Vui lòng xóa ảnh lỗi và dùng nút "Tải ảnh lên".';
  }
}
document.getElementById('editor').addEventListener('paste', async function(e){
  const cd = e.clipboardData;
  if(!cd) return;
  const items = cd.items ? Array.prototype.slice.call(cd.items) : [];
  const imgItem = items.find(function(it){ return it.kind === 'file' && it.type && it.type.indexOf('image/') === 0; });
  if(imgItem){
    e.preventDefault();
    saveEditorSelection();
    const file = imgItem.getAsFile();
    if(!file) return;
    const msg = document.getElementById('postMsg');
    msg.style.color = '#1e40af';
    msg.textContent = 'Đang nén WebP và tải ảnh dán lên...';
    try {
      const d = await uploadImageBlobAndGetUrl(file, 1200, 0.82);
      insertImgWithAlt(d.url);
      msg.style.color = '#15803d';
      msg.textContent = 'Đã dán & tải ảnh lên (' + d.storage + '): ' + d.url;
    } catch (err) {
      msg.style.color = '#b91c1c';
      msg.textContent = err && err.message ? err.message : 'Không tải được ảnh dán lên.';
    }
    return;
  }
  setTimeout(function(){ convertInlineDataImagesInEditor(); }, 50);
});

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
      isPostDirty = true;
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
  document.getElementById('pvContent').value = getCleanEditorHtml();
  document.getElementById('pvSeoTitle').value = document.getElementById('seoTitle').value.trim();
  document.getElementById('pvMetaDesc').value = document.getElementById('metaDesc').value.trim();
  document.getElementById('pvCoverUrl').value = document.getElementById('coverUrl').value.trim();
  document.getElementById('pvCoverAlt').value = document.getElementById('coverAlt').value.trim();
  document.getElementById('previewForm').submit();
}

function cancelEdit(keepNotice){
  editingId = null;
  slugManuallyEdited = false;
  isPostDirty = false;
  legacySlugLocked = false;
  legacySlugUnlocked = false;
  closeImgInspector();
  closeLinkInspector();
  if(htmlSourceMode) toggleHtmlSource();
  kwHighlightOn = false;
  var kwBtn = document.getElementById('kwHlBtn');
  if(kwBtn) kwBtn.classList.remove('active');
  var slugEl = document.getElementById('slug');
  slugEl.readOnly = false;
  document.getElementById('legacySlugNote').style.display='none';
  document.getElementById('unlockSlugBtn').style.display='none';
  document.getElementById('editBanner').style.display='none';
  document.getElementById('cancelEditBtn').style.display='none';
  document.getElementById('submitPostBtn').textContent='Đăng bài ngay';
  document.getElementById('permalinkPrefix').textContent='/bai-viet/';
  if(!keepNotice){
    document.getElementById('postNotice').style.display='none';
    document.getElementById('postMsg').textContent='';
  }
  ['title','slug','focusKeyword','seoTitle','metaDesc','coverUrl','coverAlt'].forEach(function(id){
    document.getElementById(id).value='';
  });
  document.getElementById('editor').innerHTML='';
  document.getElementById('htmlSrcArea').value='';
  clearLocalDraft();
  updateCoverPreview();
  runLiveSeoCheck();
}

async function editPost(id){
  if(!(await confirmDiscardUnsaved())) return;
  try {
    const r = await fetch('/api/posts/' + id);
    const p = await r.json().catch(()=>({}));
    if(!r.ok){ mcToast(p.error || 'Không tải được bài viết (HTTP ' + r.status + ')', 'error'); return; }
    editingId = p.id;
    slugManuallyEdited = true;
    const isLegacy = LEGACY_POST_SLUGS.has(p.slug);
    legacySlugLocked = isLegacy;
    legacySlugUnlocked = false;
    document.getElementById('title').value = p.title || '';
    const slugEl = document.getElementById('slug');
    slugEl.value = p.slug || '';
    slugEl.readOnly = isLegacy;
    document.getElementById('permalinkPrefix').textContent = isLegacy ? '/posts/' : '/bai-viet/';
    const slugNote = document.getElementById('legacySlugNote');
    slugNote.style.display = isLegacy ? 'block' : 'none';
    if(isLegacy){ slugNote.innerHTML = 'Bài viết cũ đang dùng URL <code>/posts/*.html</code> — khóa slug để bảo vệ SEO (không gây lỗi 404).'; }
    document.getElementById('unlockSlugBtn').style.display = (isLegacy && IS_ADMIN) ? 'inline-flex' : 'none';
    document.getElementById('focusKeyword').value = p.focus_keyword || '';
    document.getElementById('seoTitle').value = p.seo_title || '';
    document.getElementById('metaDesc').value = p.meta_description || '';
    document.getElementById('coverUrl').value = p.cover_image_url || '';
    document.getElementById('coverAlt').value = p.cover_image_alt || '';
    updateCoverPreview();
    const sel = document.getElementById('category');
    if(p.category){ ensureSelectOption(sel, p.category, p.category); sel.value = p.category; }
    document.getElementById('editor').innerHTML = p.content_html || '';
    closeImgInspector();
    closeLinkInspector();
    if(htmlSourceMode) toggleHtmlSource();
    kwHighlightOn = false;
    var kwB = document.getElementById('kwHlBtn');
    if(kwB) kwB.classList.remove('active');
    isPostDirty = false;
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
    mcToast('Lỗi kết nối khi tải bài viết: ' + (err && err.message ? err.message : 'Vui lòng thử lại'), 'error');
  }
}

async function submitPost(status){
  const targetStatus = status === 'draft' ? 'draft' : 'published';
  const title = document.getElementById('title').value.trim();
  const slug = document.getElementById('slug').value.trim();
  const category = document.getElementById('category').value;
  const content_html = getCleanEditorHtml();
  const focus_keyword = document.getElementById('focusKeyword').value.trim();
  const seo_title = document.getElementById('seoTitle').value.trim();
  const meta_description = document.getElementById('metaDesc').value.trim();
  const cover_image_url = document.getElementById('coverUrl').value.trim();
  const cover_image_alt = document.getElementById('coverAlt').value.trim();
  const msg = document.getElementById('postMsg');
  const notice = document.getElementById('postNotice');
  function showPostErr(txt){
    msg.style.color = '#b91c1c';
    msg.textContent = txt;
    notice.style.display = 'block';
    notice.style.background = '#fef2f2';
    notice.style.borderColor = '#fecaca';
    notice.style.color = '#b91c1c';
    notice.textContent = txt;
  }
  if(!title){
    showPostErr('Vui lòng nhập tiêu đề bài viết trước khi lưu.');
    document.getElementById('title').focus();
    return;
  }
  if(targetStatus === 'published' && !stripHtmlToText(content_html)){
    showPostErr('Vui lòng nhập nội dung bài viết trước khi đăng công khai (hoặc bấm "Lưu nháp").');
    document.getElementById('editor').focus();
    return;
  }
  if(content_html.toLowerCase().includes('data:image/')){
    showPostErr('Trong bài vẫn còn ảnh dán (data:image) chưa tải xong lên máy chủ. Vui lòng đợi vài giây hoặc xóa ảnh lỗi và dùng nút "Tải ảnh lên".');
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
    const payloadBody = { title, slug, category, content_html, focus_keyword, seo_title, meta_description, cover_image_url, cover_image_alt, status: targetStatus };
    if(legacySlugUnlocked) payloadBody.unlock_legacy_slug = true;
    const r = await fetch(endpoint, { method, headers:{'Content-Type':'application/json'},
      body: JSON.stringify(payloadBody) });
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
        isPostDirty = false;
        clearLocalDraft();
        if(d.slug){
          document.getElementById('slug').value = d.slug;
          document.getElementById('permalinkPrefix').textContent = LEGACY_POST_SLUGS.has(d.slug) ? '/posts/' : '/bai-viet/';
        }
        const b = document.getElementById('editBanner');
        b.textContent = 'Đang sửa bản nháp #' + editingId + ': ' + title;
        b.style.display = 'block';
        pubBtn.textContent = 'Xuất bản bài này';
        document.getElementById('cancelEditBtn').style.display = 'inline-block';
        try { runLiveSeoCheck(); } catch (_) {}
      } else {
        cancelEdit(true);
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
    if(!r.ok){ const d = await r.json().catch(()=>({})); mcToast(d.error || 'Không xuất bản được', 'error'); }
    else { mcToast('Đã xuất bản bài viết thành công!', 'success'); }
    loadPosts();
  } catch (err) {
    mcToast('Lỗi kết nối khi xuất bản bài viết', 'error');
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
  if(!(await mcConfirm('Xóa bài viết', 'Bạn có chắc muốn xóa vĩnh viễn bài viết này? Thao tác không thể hoàn tác.', 'Xóa vĩnh viễn', true))) return;
  try {
    const r = await fetch('/api/posts/'+id, {method:'DELETE'});
    if(!r.ok){ const d = await r.json().catch(()=>({})); mcToast(d.error || 'Không xóa được', 'error'); }
    else { mcToast('Đã xóa bài viết.', 'success'); }
    loadPosts();
  } catch (err) {
    mcToast('Lỗi kết nối khi xóa bài viết', 'error');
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

var editingUserId = null;

async function createUser(){
  const username = document.getElementById('newUsername').value.trim();
  const password = document.getElementById('newPassword').value;
  const display_name = document.getElementById('newDisplay').value.trim();
  const el = document.getElementById('userMsg');
  if(editingUserId){
    const editedId = editingUserId;
    const r = await fetch('/api/users/'+editedId, { method:'PUT', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ username, password, display_name }) });
    const d = await r.json();
    if(r.ok){
      if(editedId === CURRENT_USER_ID){
        const hdrName = document.getElementById('hdrDisplayName');
        if(hdrName) hdrName.textContent = display_name;
      }
      el.style.color='#15803d'; el.textContent='Đã cập nhật tài khoản '+username; cancelEditUser(); loadUsers();
    }
    else { el.style.color='#b91c1c'; el.textContent = d.error || 'Lỗi'; }
    return;
  }
  const r = await fetch('/api/users', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username, password, display_name }) });
  const d = await r.json();
  if(r.ok){ el.style.color='#15803d'; el.textContent='Đã tạo tài khoản '+username; document.getElementById('newUsername').value=''; document.getElementById('newPassword').value=''; document.getElementById('newDisplay').value=''; loadUsers(); }
  else { el.style.color='#b91c1c'; el.textContent = d.error || 'Lỗi'; }
}

function editUser(u){
  editingUserId = u.id;
  document.getElementById('newUsername').value = u.username;
  document.getElementById('newPassword').value = '';
  document.getElementById('newDisplay').value = u.display_name;
  document.getElementById('userFormTitle').textContent = 'Sửa tài khoản: ' + u.username;
  document.getElementById('newPasswordLabel').textContent = 'Mật khẩu mới (để trống nếu không đổi)';
  document.getElementById('userSaveBtn').textContent = 'Lưu thay đổi';
  document.getElementById('userCancelEditBtn').style.display = '';
  document.getElementById('userMsg').textContent = '';
  document.getElementById('newDisplay').focus();
}

function cancelEditUser(){
  editingUserId = null;
  document.getElementById('newUsername').value = '';
  document.getElementById('newPassword').value = '';
  document.getElementById('newDisplay').value = '';
  document.getElementById('userFormTitle').textContent = '+ Tạo tài khoản mới';
  document.getElementById('newPasswordLabel').textContent = 'Mật khẩu';
  document.getElementById('userSaveBtn').textContent = '+ Tạo tài khoản';
  document.getElementById('userCancelEditBtn').style.display = 'none';
}

async function loadUsers(){
  const r = await fetch('/api/users');
  const items = await r.json();
  const tbl = document.getElementById('usersTable');
  tbl.innerHTML = '<tr><th>Tài khoản</th><th>Họ tên</th><th>Vai trò</th><th>Google Key</th><th></th></tr>';
  items.forEach(u => {
    const tr = document.createElement('tr');
    const t1 = document.createElement('td'); t1.textContent = u.username;
    const t2 = document.createElement('td'); t2.textContent = u.display_name;
    const t3 = document.createElement('td');
    const sp = document.createElement('span');
    sp.className = 'badge badge-' + (u.role === 'admin' ? 'admin' : 'staff');
    sp.textContent = u.role;
    t3.appendChild(sp);
    const tKey = document.createElement('td');
    const kSp = document.createElement('span');
    if(u.has_gemini_key){
      kSp.className = 'badge pill-good';
      kSp.textContent = 'Đã gắn' + (u.gemini_key_mask ? ' (' + u.gemini_key_mask + ')' : '');
      tKey.appendChild(kSp);
      if(u.gemini_model){
        const kMod = document.createElement('div');
        kMod.style.fontSize = '11px';
        kMod.style.color = '#475569';
        kMod.style.marginTop = '2px';
        kMod.textContent = u.gemini_model;
        tKey.appendChild(kMod);
      }
    } else {
      kSp.className = 'badge pill-ok';
      kSp.textContent = 'Chưa gắn';
      tKey.appendChild(kSp);
    }
    const t4 = document.createElement('td');
    const aEdit = document.createElement('a');
    aEdit.className='act'; aEdit.textContent = 'Sửa';
    aEdit.style.marginRight = '10px';
    aEdit.onclick = function(){ editUser(u); };
    t4.appendChild(aEdit);
    if(u.role !== 'admin'){
      const a = document.createElement('a');
      a.className='del'; a.textContent = u.active ? 'Khóa' : 'Mở khóa';
      a.onclick = function(){ toggleUser(u.id); };
      t4.appendChild(a);
    }
    tr.append(t1, t2, t3, tKey, t4);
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

var GEMINI_DEFAULT_MODELS = ${JSON.stringify(GEMINI_MODEL_OPTIONS)};
var myGeminiCache = { has_key: false, key_mask: '', model: '', effective_model: '${DEFAULT_GEMINI_MODEL}', secret_configured: false };

function populateGeminiModelSelect(selectedModel, extraModels){
  var sel = document.getElementById('myGeminiModel');
  if(!sel) return;
  var cur = selectedModel || sel.value || '${DEFAULT_GEMINI_MODEL}';
  var seen = {};
  sel.innerHTML = '';
  GEMINI_DEFAULT_MODELS.forEach(function(item){
    seen[item.id] = true;
    var opt = document.createElement('option');
    opt.value = item.id; opt.textContent = item.label;
    sel.appendChild(opt);
  });
  (extraModels || []).forEach(function(mid){
    if(mid && !seen[mid]){
      seen[mid] = true;
      var opt = document.createElement('option');
      opt.value = mid; opt.textContent = mid + ' (Google API trả về)';
      sel.appendChild(opt);
    }
  });
  if(cur && !seen[cur]){
    var cOpt = document.createElement('option');
    cOpt.value = cur; cOpt.textContent = cur;
    sel.appendChild(cOpt);
  }
  sel.value = cur;
}

function renderGeminiTestBox(boxId, ok, text){
  var box = document.getElementById(boxId);
  if(!box) return;
  box.style.display = 'block';
  box.style.background = ok ? '#dcfce7' : '#fef2f2';
  box.style.border = ok ? '1px solid #86efac' : '1px solid #fecaca';
  box.style.color = ok ? '#166534' : '#991b1b';
  box.textContent = text;
}

async function loadMyGeminiKey(){
  populateGeminiModelSelect(myGeminiCache.effective_model || '${DEFAULT_GEMINI_MODEL}', []);
  var badge = document.getElementById('myGeminiStatusBadge');
  var meta = document.getElementById('myGeminiMetaBox');
  var warn = document.getElementById('myGeminiSecretWarn');
  var delBtn = document.getElementById('myGeminiDelBtn');
  var saveBtn = document.getElementById('myGeminiSaveBtn');
  try {
    var r = await fetch('/api/me/gemini-key');
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok) return;
    myGeminiCache = d;
    populateGeminiModelSelect(d.effective_model || d.model || '${DEFAULT_GEMINI_MODEL}', (d.allowed_models || []).map(function(x){ return x.id; }));
    if(d.secret_configured === false){
      warn.style.display = 'block';
      warn.textContent = 'Server chưa cấu hình Worker Secret USER_KEY_SECRET nên tạm thời chưa lưu được API Key mã hóa. Anh vui lòng cấu hình secret này trên Cloudflare trước khi nhân viên lưu key.';
      if(saveBtn) saveBtn.disabled = true;
    } else {
      warn.style.display = 'none';
      if(saveBtn) saveBtn.disabled = false;
    }
    if(d.has_key){
      badge.className = 'badge pill-good';
      badge.textContent = 'Đã lưu: ' + (d.key_mask || '***');
      meta.textContent = (d.key_mask || '***') + (d.updated_at ? ' · Cập nhật ' + d.updated_at : '');
      if(delBtn) delBtn.style.display = '';
    } else {
      badge.className = 'badge pill-ok';
      badge.textContent = 'Chưa gắn key';
      meta.textContent = d.server_gemini_ready ? 'Chưa có key riêng (đang dùng key hệ thống)' : 'Chưa gắn Google API Key';
      if(delBtn) delBtn.style.display = 'none';
    }
  } catch (e) {}
}

async function saveMyGeminiKey(){
  var inp = document.getElementById('myGeminiKeyInput');
  var modelSel = document.getElementById('myGeminiModel');
  var msg = document.getElementById('myGeminiMsg');
  var apiKey = inp ? inp.value.trim() : '';
  var model = modelSel ? modelSel.value : '${DEFAULT_GEMINI_MODEL}';
  if(!apiKey && !myGeminiCache.has_key){
    msg.style.color = '#b91c1c';
    msg.textContent = 'Vui lòng dán Google Gemini API Key (bắt đầu bằng AIza...) trước khi lưu.';
    return;
  }
  var btn = document.getElementById('myGeminiSaveBtn');
  if(btn) btn.disabled = true;
  msg.style.color = '#475569'; msg.textContent = 'Đang mã hóa và lưu...';
  try {
    var payload = { model: model };
    if(apiKey) payload.api_key = apiKey;
    var r = await fetch('/api/me/gemini-key', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){
      msg.style.color = '#b91c1c';
      msg.textContent = d.error || 'Không lưu được API Key.';
      return;
    }
    if(inp){ inp.value = ''; inp.type = 'password'; }
    msg.style.color = '#15803d';
    msg.textContent = 'Đã lưu thành công! Bạn có thể bấm "Test key & model" để kiểm tra ngay.';
    mcToast('Đã lưu Google API Key cho tài khoản.', 'success');
    await loadMyGeminiKey();
  } catch (e) {
    msg.style.color = '#b91c1c'; msg.textContent = 'Lỗi kết nối khi lưu API Key.';
  } finally {
    if(btn && myGeminiCache.secret_configured !== false) btn.disabled = false;
  }
}

function formatTokenLimit(n){
  var num = Number(n || 0);
  if(!num) return '—';
  if(num >= 1000000) return (num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 2) + 'M';
  if(num >= 1000) return (num / 1000).toFixed(num % 1000 === 0 ? 0 : 1) + 'K';
  return String(num);
}

function renderModelSpecsCard(specs, latencyMs, replyText){
  var box = document.getElementById('myGeminiSpecsBox');
  if(!box) return;
  if(!specs || !specs.id){ box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML = '';
  var head = document.createElement('div');
  head.style.cssText = 'font-weight:700;color:#1c3d5a;margin-bottom:4px;';
  head.textContent = 'Thông số model: ' + (specs.display_name || specs.id) + ' (' + specs.id + ')';
  box.appendChild(head);
  var grid = document.createElement('div');
  grid.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:#334155;';
  var items = [
    ['Phiên bản', specs.version || '—'],
    ['Tốc độ phản hồi', (latencyMs || specs.latency_ms || 0) + ' ms'],
    ['Input tối đa', formatTokenLimit(specs.input_token_limit) + ' tokens'],
    ['Output tối đa', formatTokenLimit(specs.output_token_limit) + ' tokens'],
    ['Thinking', specs.thinking ? 'Có hỗ trợ' : 'Không'],
    ['Phản hồi mẫu', replyText ? ('"' + replyText + '"') : (specs.reply ? '"' + specs.reply + '"' : '—')]
  ];
  items.forEach(function(pair){
    var sp = document.createElement('span');
    var b = document.createElement('b'); b.textContent = pair[0] + ': ';
    sp.append(b, document.createTextNode(pair[1]));
    grid.appendChild(sp);
  });
  box.appendChild(grid);
  if(specs.description){
    var desc = document.createElement('div');
    desc.style.cssText = 'font-size:11px;color:#64748b;margin-top:4px;';
    desc.textContent = specs.description;
    box.appendChild(desc);
  }
  if(Array.isArray(specs.supported_methods) && specs.supported_methods.length){
    var mth = document.createElement('div');
    mth.style.cssText = 'font-size:11px;color:#475569;margin-top:3px;';
    mth.textContent = 'Hỗ trợ: ' + specs.supported_methods.join(', ');
    box.appendChild(mth);
  }
}

var lastBenchResults = [];

function renderBenchTable(results, bestId, totalAvailable){
  lastBenchResults = Array.isArray(results) ? results : [];
  var wrap = document.getElementById('myGeminiBenchWrap');
  var sum = document.getElementById('myGeminiBenchSummary');
  var tbl = document.getElementById('myGeminiBenchTable');
  if(!wrap || !tbl) return;
  if(!lastBenchResults.length){ wrap.style.display = 'none'; return; }
  wrap.style.display = 'block';
  var okCount = lastBenchResults.filter(function(r){ return r.ok; }).length;
  if(sum){
    sum.textContent = okCount + '/' + lastBenchResults.length + ' model hoạt động' + (totalAvailable ? (' · Tổng ' + totalAvailable + ' model trên key') : '');
  }
  tbl.innerHTML = '<tr><th>Trạng thái</th><th>Model</th><th>Tốc độ</th><th>Thông số (In / Out)</th><th>Ghi chú / Lỗi</th><th></th></tr>';
  lastBenchResults.forEach(function(item){
    var tr = document.createElement('tr');
    var tdSt = document.createElement('td');
    var pill = document.createElement('span');
    if(item.ok && item.id === bestId){
      pill.className = 'badge pill-good';
      pill.textContent = '#1 Ưu tiên';
    } else if(item.ok){
      pill.className = 'badge pill-good';
      pill.textContent = 'OK (' + (item.score || 0) + 'đ)';
    } else if(item.status === 429){
      pill.className = 'badge pill-ok';
      pill.textContent = 'Hết quota 429';
    } else {
      pill.className = 'badge pill-bad';
      pill.textContent = 'Lỗi ' + (item.status || '');
    }
    tdSt.appendChild(pill);

    var tdM = document.createElement('td');
    var bM = document.createElement('b');
    bM.style.fontFamily = 'Consolas,monospace';
    bM.textContent = item.id;
    tdM.appendChild(bM);
    var dn = document.createElement('div');
    dn.style.cssText = 'font-size:11px;color:#475569;';
    dn.textContent = (item.display_name || '') + (item.version ? ' · v' + item.version : '') + (item.thinking ? ' · Thinking' : '');
    tdM.appendChild(dn);

    var tdLat = document.createElement('td');
    tdLat.style.whiteSpace = 'nowrap';
    tdLat.textContent = item.latency_ms ? (item.latency_ms + ' ms') : '—';

    var tdSp = document.createElement('td');
    tdSp.style.whiteSpace = 'nowrap';
    tdSp.textContent = formatTokenLimit(item.input_token_limit) + ' / ' + formatTokenLimit(item.output_token_limit);

    var tdNote = document.createElement('td');
    tdNote.style.cssText = 'font-size:11px;max-width:220px;' + (item.ok ? 'color:#166534;' : 'color:#991b1b;');
    tdNote.textContent = item.ok ? ('Phản hồi: "' + (item.reply || 'OK') + '"') : (item.error || 'Không khả dụng');

    var tdAct = document.createElement('td');
    tdAct.style.whiteSpace = 'nowrap';
    if(item.ok){
      var btnUse = document.createElement('button');
      btnUse.type = 'button';
      btnUse.className = 'btn btn-outline';
      btnUse.style.cssText = 'padding:3px 8px;font-size:11px;margin-right:4px;color:#0f766e;border-color:#99f6e4;';
      btnUse.textContent = 'Chọn dùng';
      btnUse.onclick = function(){ chooseBenchModel(item.id); };
      tdAct.appendChild(btnUse);
    }
    var btnRe = document.createElement('button');
    btnRe.type = 'button';
    btnRe.className = 'btn btn-outline';
    btnRe.style.cssText = 'padding:3px 8px;font-size:11px;';
    btnRe.textContent = 'Test lại';
    btnRe.onclick = function(){ testSingleModelFromTable(item.id); };
    tdAct.appendChild(btnRe);

    tr.append(tdSt, tdM, tdLat, tdSp, tdNote, tdAct);
    tbl.appendChild(tr);
  });
}

async function chooseBenchModel(modelId){
  populateGeminiModelSelect(modelId, []);
  var sel = document.getElementById('myGeminiModel');
  if(sel) sel.value = modelId;
  var found = lastBenchResults.find(function(x){ return x.id === modelId; });
  if(found) renderModelSpecsCard(found, found.latency_ms, found.reply);
  if(myGeminiCache.has_key){
    var r = await fetch('/api/me/gemini-key', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelId })
    });
    if(r.ok){
      aiState.geminiModel = modelId;
      mcToast('Đã ưu tiên và lưu model ' + modelId + '.', 'success');
      await loadMyGeminiKey();
      return;
    }
  }
  mcToast('Đã chọn model ' + modelId + ' — bấm "Lưu API Key & Model" để áp dụng.', 'info');
}

async function testSingleModelFromTable(modelId){
  populateGeminiModelSelect(modelId, []);
  var sel = document.getElementById('myGeminiModel');
  if(sel) sel.value = modelId;
  await testMyGeminiKey(modelId);
}

async function testMyGeminiKey(overrideModel){
  var inp = document.getElementById('myGeminiKeyInput');
  var modelSel = document.getElementById('myGeminiModel');
  var btn = document.getElementById('myGeminiTestBtn');
  var apiKey = inp ? inp.value.trim() : '';
  var model = overrideModel || (modelSel ? modelSel.value : '${DEFAULT_GEMINI_MODEL}');
  if(btn){ btn.disabled = true; btn.textContent = 'Đang kiểm tra...'; }
  renderGeminiTestBox('myGeminiTestMsg', true, 'Đang gọi thử Google Gemini API với model ' + model + '...');
  try {
    var payload = { model: model };
    if(apiKey) payload.api_key = apiKey;
    var r = await fetch('/api/me/gemini-key/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    var d = await r.json().catch(function(){ return {}; });
    if(Array.isArray(d.available_models) && d.available_models.length){
      populateGeminiModelSelect(model, d.available_models);
    }
    if(d.model_specs) renderModelSpecsCard(d.model_specs, d.latency_ms, d.reply);
    if(!r.ok || !d.ok){
      var errTxt = (d.error || 'Kiểm tra thất bại.');
      if(Array.isArray(d.available_models) && d.available_models.length){
        errTxt += ' (Các model khả dụng đã được nạp vào ô Model; anh có thể bấm "Test & ưu tiên model tốt nhất".)';
      }
      renderGeminiTestBox('myGeminiTestMsg', false, 'Lỗi (' + model + '): ' + errTxt);
      return;
    }
    var srcLabel = d.key_source === 'input' ? 'key vừa nhập (chưa lưu)' : (d.key_source === 'user' ? 'key đã lưu của bạn' : 'key hệ thống');
    var info = 'Hoạt động tốt! (' + srcLabel + ' · model ' + d.model + ' · ' + (d.latency_ms || 0) + 'ms · phản hồi: "' + (d.reply || 'OK') + '")';
    if(Array.isArray(d.available_models) && d.available_models.length){
      info += ' · Tìm thấy ' + d.available_models.length + ' model Gemini khả dụng.';
    }
    renderGeminiTestBox('myGeminiTestMsg', true, info);
  } catch (e) {
    renderGeminiTestBox('myGeminiTestMsg', false, 'Lỗi kết nối khi test Google Gemini API.');
  } finally {
    if(btn){ btn.disabled = false; btn.textContent = 'Test model đang chọn'; }
  }
}

async function benchmarkMyGeminiModels(){
  var inp = document.getElementById('myGeminiKeyInput');
  var btn = document.getElementById('myGeminiBenchBtn');
  var apiKey = inp ? inp.value.trim() : '';
  if(btn){ btn.disabled = true; btn.textContent = 'Đang test các model...'; }
  renderGeminiTestBox('myGeminiTestMsg', true, 'Đang lấy danh sách model từ Google và kiểm tra song song tốc độ / quota từng model...');
  try {
    var payload = { auto_apply: (!apiKey && Boolean(myGeminiCache.has_key)) };
    if(apiKey) payload.api_key = apiKey;
    var r = await fetch('/api/me/gemini-key/test-models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){
      renderGeminiTestBox('myGeminiTestMsg', false, 'Lỗi: ' + (d.error || 'Không thể test danh sách model.'));
      return;
    }
    var bestId = d.best_model ? d.best_model.id : '';
    if(Array.isArray(d.available_models) && d.available_models.length){
      populateGeminiModelSelect(bestId || undefined, d.available_models);
    }
    renderBenchTable(d.results || [], bestId, d.total_available || 0);
    if(d.best_model){
      var sel = document.getElementById('myGeminiModel');
      if(sel) sel.value = bestId;
      renderModelSpecsCard(d.best_model, d.best_model.latency_ms, d.best_model.reply);
      var msg = 'Model ưu tiên tốt nhất: ' + bestId + ' (' + (d.best_model.latency_ms || 0) + 'ms · Output ' + formatTokenLimit(d.best_model.output_token_limit) + ').';
      if(d.auto_applied){
        aiState.geminiModel = bestId;
        msg += ' Đã tự lưu làm model mặc định cho tài khoản!';
        await loadMyGeminiKey();
      } else {
        msg += ' Đã chọn sẵn trong ô Model — bấm "Lưu API Key & Model" để lưu.';
      }
      renderGeminiTestBox('myGeminiTestMsg', true, msg);
    } else {
      renderGeminiTestBox('myGeminiTestMsg', false, 'Không có model nào phản hồi OK (có thể key hết hạn mức 429 hoặc chưa bật quyền). Xem chi tiết bảng bên dưới.');
    }
  } catch (e) {
    renderGeminiTestBox('myGeminiTestMsg', false, 'Lỗi kết nối khi test danh sách model.');
  } finally {
    if(btn){ btn.disabled = false; btn.textContent = 'Test & ưu tiên model tốt nhất'; }
  }
}

async function deleteMyGeminiKey(){
  var ok = await mcConfirm('Xóa Google API Key đã lưu trên tài khoản của bạn?', { title: 'Xóa Google API Key', okText: 'Xóa key', danger: true });
  if(!ok) return;
  try {
    var r = await fetch('/api/me/gemini-key', { method: 'DELETE' });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){
      mcToast(d.error || 'Không xóa được API Key.', 'error');
      return;
    }
    document.getElementById('myGeminiMsg').style.color = '#15803d';
    document.getElementById('myGeminiMsg').textContent = 'Đã xóa Google API Key khỏi tài khoản.';
    document.getElementById('myGeminiTestMsg').style.display = 'none';
    mcToast('Đã xóa Google API Key đã lưu.', 'success');
    await loadMyGeminiKey();
  } catch (e) {
    mcToast('Lỗi kết nối khi xóa API Key.', 'error');
  }
}

function goToAccountApiKey(){
  closeAiModal();
  showTab(PW_TAB);
  setTimeout(function(){
    var inp = document.getElementById('myGeminiKeyInput');
    if(inp) inp.focus();
  }, 60);
}
var prodHtmlSourceMode = false;
function prodIsHeadingTag(tag){
  return tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6';
}
function getProdActiveBlock(ed){
  var sel = window.getSelection();
  if(!sel || !sel.rangeCount) return null;
  var node = sel.anchorNode;
  if(!node || !ed.contains(node)) return null;
  var el = node.nodeType === 1 ? node : node.parentElement;
  while(el && el !== ed){
    var t = el.tagName;
    if(t === 'P' || t === 'LI' || t === 'DIV' || prodIsHeadingTag(t)){
      if(el.classList && el.classList.contains('mc-pd-desc')) return null;
      return el;
    }
    el = el.parentElement;
  }
  return null;
}
function prodStripBoldInElement(root){
  if(!root) return;
  root.querySelectorAll('b, strong').forEach(function(el){
    var parent = el.parentNode;
    if(!parent) return;
    while(el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
  if(root.style && root.style.fontWeight){
    root.style.fontWeight = '';
    if(!root.getAttribute('style')) root.removeAttribute('style');
  }
  root.querySelectorAll('[style]').forEach(function(el){
    el.style.fontWeight = '';
    if(!el.getAttribute('style')) el.removeAttribute('style');
  });
}
function prodUnwrapBoldAncestors(ed, node){
  var cur = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
  while(cur && cur !== ed){
    var next = cur.parentElement;
    if(cur.tagName === 'B' || cur.tagName === 'STRONG'){
      while(cur.firstChild) next.insertBefore(cur.firstChild, cur);
      next.removeChild(cur);
    } else if(cur.style && cur.style.fontWeight){
      cur.style.fontWeight = '';
      if(!cur.getAttribute('style')) cur.removeAttribute('style');
    }
    cur = next;
  }
}
function prodElementIsBold(ed, node){
  var cur = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
  while(cur && cur !== ed){
    if(cur.tagName === 'B' || cur.tagName === 'STRONG') return true;
    if(prodIsHeadingTag(cur.tagName)) return true;
    if(cur.style && (cur.style.fontWeight === 'bold' || Number(cur.style.fontWeight) >= 600)) return true;
    cur = cur.parentElement;
  }
  try {
    var el = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
    if(el && ed.contains(el)){
      var fw = window.getComputedStyle(el).fontWeight;
      if(fw === 'bold' || Number(fw) >= 600) return true;
    }
  } catch(_) {}
  return false;
}
function updateProdToolbarState(){
  var ed = document.getElementById('prodDescEditor');
  if(!ed || prodHtmlSourceMode) return;
  var sel = window.getSelection();
  var inEd = sel && sel.rangeCount && ed.contains(sel.anchorNode);
  var setAct = function(id, on){
    var b = document.getElementById(id);
    if(b) b.classList.toggle('active', Boolean(on));
  };
  if(!inEd){
    ['prodBtnBold','prodBtnItalic','prodBtnUnderline','prodBtnStrike','prodBtnH2','prodBtnH3','prodBtnP'].forEach(function(id){ setAct(id, false); });
    return;
  }
  var boldOn = false, itOn = false, ulOn = false, stOn = false;
  try {
    boldOn = document.queryCommandState('bold') || prodElementIsBold(ed, sel.anchorNode);
    itOn = document.queryCommandState('italic');
    ulOn = document.queryCommandState('underline');
    stOn = document.queryCommandState('strikeThrough');
  } catch(_) {}
  var block = getProdActiveBlock(ed);
  var tag = block ? block.tagName : 'P';
  setAct('prodBtnBold', boldOn);
  setAct('prodBtnItalic', itOn);
  setAct('prodBtnUnderline', ulOn);
  setAct('prodBtnStrike', stOn);
  setAct('prodBtnH2', tag === 'H2');
  setAct('prodBtnH3', tag === 'H3');
  setAct('prodBtnP', tag === 'P');
}
function prodFmt(cmd, val){
  if(prodHtmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi định dạng.', 'warn'); return; }
  var ed = document.getElementById('prodDescEditor');
  if(!ed) return;
  ed.focus();
  if(cmd === 'bold'){
    var sel = window.getSelection();
    var wasBold = false;
    try { wasBold = document.queryCommandState('bold'); } catch(_) {}
    var activeNode = sel && sel.rangeCount ? sel.anchorNode : null;
    if(!wasBold && activeNode && ed.contains(activeNode)){
      wasBold = prodElementIsBold(ed, activeNode);
    }
    if(wasBold){
      try { document.execCommand('bold', false, null); } catch(_) {}
      // Nếu vùng chọn vẫn bị đậm (do thẻ strong/b bọc ngoài, inline font-weight, hoặc nằm trong H2/H3)
      var stillBold = false;
      try { stillBold = document.queryCommandState('bold'); } catch(_) {}
      if(stillBold || (sel && sel.rangeCount && ed.contains(sel.anchorNode) && prodElementIsBold(ed, sel.anchorNode))){
        var block = getProdActiveBlock(ed);
        if(block && prodIsHeadingTag(block.tagName)){
          try { document.execCommand('formatBlock', false, 'P'); } catch(_) {}
        }
        if(sel && sel.rangeCount){
          var range = sel.getRangeAt(0);
          if(!range.collapsed){
            var frag = range.extractContents();
            prodStripBoldInElement(frag);
            range.insertNode(frag);
          } else {
            prodUnwrapBoldAncestors(ed, sel.anchorNode);
          }
        }
      }
      updateProdToolbarState();
      return;
    }
  }
  try {
    document.execCommand(cmd, false, val);
  } catch(_) {}
  updateProdToolbarState();
}
function prodClearFormat(){
  if(prodHtmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi xóa định dạng.', 'warn'); return; }
  var ed = document.getElementById('prodDescEditor');
  if(!ed) return;
  ed.focus();
  var sel = window.getSelection();
  if(!sel || !sel.rangeCount || !ed.contains(sel.anchorNode)){
    updateProdToolbarState();
    return;
  }
  var range = sel.getRangeAt(0);
  try { document.execCommand('removeFormat', false, null); } catch(_) {}
  if(range.collapsed){
    var blk = getProdActiveBlock(ed);
    if(blk){
      prodStripBoldInElement(blk);
      if(prodIsHeadingTag(blk.tagName)){
        try { document.execCommand('formatBlock', false, 'P'); } catch(_) {}
      }
    }
    prodUnwrapBoldAncestors(ed, sel.anchorNode);
  } else {
    var allSelected = ed.textContent.trim() && range.toString().replace(/\\s+/g, '') === ed.textContent.replace(/\\s+/g, '');
    if(allSelected){
      ed.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function(h){
        var p = document.createElement('p');
        while(h.firstChild) p.appendChild(h.firstChild);
        h.replaceWith(p);
      });
      prodStripBoldInElement(ed);
      ed.querySelectorAll('i,em,u,s,strike,font').forEach(function(el){
        var par = el.parentNode;
        if(!par) return;
        while(el.firstChild) par.insertBefore(el.firstChild, el);
        par.removeChild(el);
      });
    } else {
      var common = range.commonAncestorContainer;
      var rootEl = common.nodeType === 1 ? common : common.parentElement;
      if(rootEl && ed.contains(rootEl)){
        rootEl.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function(h){
          if(range.intersectsNode(h)){
            var p = document.createElement('p');
            while(h.firstChild) p.appendChild(h.firstChild);
            h.replaceWith(p);
          }
        });
      }
      var frag = range.extractContents();
      prodStripBoldInElement(frag);
      range.insertNode(frag);
      prodUnwrapBoldAncestors(ed, sel.anchorNode);
    }
  }
  updateProdToolbarState();
  mcToast('Đã xóa định dạng về chữ thường.', 'success');
}
function toggleProdHtmlSource(){
  var ed = document.getElementById('prodDescEditor');
  var area = document.getElementById('prodDescHtmlArea');
  var btn = document.getElementById('prodHtmlModeBtn');
  if(!ed || !area) return;
  if(!prodHtmlSourceMode){
    area.value = ed.innerHTML;
    ed.style.display = 'none';
    area.style.display = 'block';
    prodHtmlSourceMode = true;
    if(btn) btn.classList.add('active');
    area.focus();
  } else {
    ed.innerHTML = area.value;
    area.style.display = 'none';
    ed.style.display = 'block';
    prodHtmlSourceMode = false;
    if(btn) btn.classList.remove('active');
    ed.focus();
    updateProdToolbarState();
  }
}
function setProdHtmlSourceMode(on){
  if(prodHtmlSourceMode !== Boolean(on)) toggleProdHtmlSource();
}
function sanitizeProdPastedHtml(html){
  var doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll('script,style,meta,link,iframe,object,embed').forEach(function(n){ n.remove(); });
  doc.body.querySelectorAll('[style]').forEach(function(el){
    el.style.fontWeight = '';
    el.style.fontFamily = '';
    el.style.fontSize = '';
    el.style.color = '';
    el.style.background = '';
    el.style.backgroundColor = '';
    el.style.lineHeight = '';
    if(!el.getAttribute('style')) el.removeAttribute('style');
  });
  doc.body.querySelectorAll('font,span').forEach(function(el){
    if(!el.getAttribute('style') && !el.getAttribute('class')){
      var par = el.parentNode;
      if(!par) return;
      while(el.firstChild) par.insertBefore(el.firstChild, el);
      par.removeChild(el);
    }
  });
  return doc.body.innerHTML;
}
(function initProdDescEditor(){
  var ed = document.getElementById('prodDescEditor');
  if(!ed) return;
  ['keyup','mouseup','focus','input'].forEach(function(ev){
    ed.addEventListener(ev, updateProdToolbarState);
  });
  document.addEventListener('selectionchange', function(){
    if(document.activeElement === ed) updateProdToolbarState();
  });
  ed.addEventListener('paste', function(e){
    var cd = e.clipboardData || window.clipboardData;
    if(!cd) return;
    var html = cd.getData('text/html');
    if(html){
      e.preventDefault();
      var clean = sanitizeProdPastedHtml(html);
      document.execCommand('insertHTML', false, clean);
      updateProdToolbarState();
    }
  });
})();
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
  setProdHtmlSourceMode(false);
  document.getElementById('prodDescEditor').innerHTML = '<div class="mc-pd-desc"><h3>Thông tin chi tiết sản phẩm</h3><p><br></p></div>';
  updateProdToolbarState();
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
  setProdHtmlSourceMode(false);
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
  setProdHtmlSourceMode(false);
  document.getElementById('prodDescEditor').innerHTML = p.description_html || '';
  updateProdToolbarState();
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
    description_html: prodHtmlSourceMode ? document.getElementById('prodDescHtmlArea').value : document.getElementById('prodDescEditor').innerHTML,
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
  if(!(await mcConfirm('Xóa sản phẩm', 'Xóa vĩnh viễn sản phẩm này khỏi hệ thống?', 'Xóa vĩnh viễn', true))) return;
  const r = await fetch('/api/products/' + id, { method:'DELETE' });
  if(r.ok){ mcToast('Đã xóa sản phẩm.', 'success'); loadProducts(); }
  else { mcToast('Không xóa được sản phẩm.', 'error'); }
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

function ensureSelectOption(sel, value, label){
  if(!sel || !value) return;
  for(var k=0;k<sel.options.length;k++){
    if(sel.options[k].value === value) return;
  }
  var opt = document.createElement('option');
  opt.value = value;
  opt.textContent = label || value;
  sel.appendChild(opt);
}
function syncCategorySelects(){
  var prodCats = allCategoriesCache.filter(function(c){ return c.type === 'product'; });
  var postCats = allCategoriesCache.filter(function(c){ return c.type === 'post'; });
  if(prodCats.length){
    var nextLabels = {};
    prodCats.forEach(function(c){ nextLabels[c.slug] = c.name; });
    PRODUCT_CAT_LABELS = nextLabels;
    var prodSel = document.getElementById('prodCat');
    var prodFilter = document.getElementById('prodFilterCat');
    if(prodSel){
      var prevP = prodSel.value;
      prodSel.innerHTML = '';
      prodCats.forEach(function(c){
        if(c.status === 'hidden' && c.slug !== prevP) return;
        var opt = document.createElement('option');
        opt.value = c.slug;
        opt.textContent = c.name + (c.status === 'hidden' ? ' (Đã ẩn)' : '');
        prodSel.appendChild(opt);
      });
      if(prevP){ ensureSelectOption(prodSel, prevP, PRODUCT_CAT_LABELS[prevP] || prevP); prodSel.value = prevP; }
    }
    if(prodFilter){
      var prevPF = prodFilter.value;
      prodFilter.innerHTML = '<option value="">Tất cả (' + prodCats.length + ' nhóm)</option>';
      prodCats.forEach(function(c){
        var opt = document.createElement('option');
        opt.value = c.slug;
        opt.textContent = c.name + (c.status === 'hidden' ? ' (Đã ẩn)' : '');
        prodFilter.appendChild(opt);
      });
      prodFilter.value = prevPF;
    }
  }
  if(postCats.length){
    var postSel = document.getElementById('category');
    var postFilter = document.getElementById('postFilterCat');
    if(postSel){
      var prevC = postSel.value;
      postSel.innerHTML = '';
      postCats.forEach(function(c){
        if(c.status === 'hidden' && c.name !== prevC) return;
        var opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = c.name + (c.status === 'hidden' ? ' (Đã ẩn)' : '');
        postSel.appendChild(opt);
      });
      if(prevC){ ensureSelectOption(postSel, prevC, prevC); postSel.value = prevC; }
    }
    if(postFilter){
      var prevCF = postFilter.value;
      postFilter.innerHTML = '<option value="">Tất cả chuyên mục</option>';
      postCats.forEach(function(c){
        var opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = c.name + (c.status === 'hidden' ? ' (Đã ẩn)' : '');
        postFilter.appendChild(opt);
      });
      postFilter.value = prevCF;
    }
  }
  if(allProductsCache && allProductsCache.length) renderProductsTable();
}
async function loadCategories(){
  try{
    const r = await fetch('/api/categories?include_hidden=1');
    if(!r.ok) return;
    allCategoriesCache = await r.json();
    syncCategorySelects();
    renderCategoriesTable();
  }catch(e){}
}
function onCatNameInput(){
  if(!editingCatId && !catSlugManual){
    document.getElementById('catSlug').value = slugifyVi(document.getElementById('catName').value);
  }
}
function resetCatForm(){
  editingCatId = null;
  catSlugManual = false;
  document.getElementById('catFormTitle').textContent = '+ Tạo chuyên mục mới';
  document.getElementById('catCancelEditBtn').style.display = 'none';
  document.getElementById('catType').disabled = false;
  document.getElementById('catName').value = '';
  document.getElementById('catSlug').value = '';
  document.getElementById('catIcon').value = '';
  document.getElementById('catSort').value = '10';
  document.getElementById('catMsg').textContent = '';
}
function startEditCategory(c){
  editingCatId = c.id;
  catSlugManual = true;
  document.getElementById('catFormTitle').textContent = 'Đang sửa chuyên mục #' + c.id;
  document.getElementById('catCancelEditBtn').style.display = 'inline-block';
  document.getElementById('catType').value = c.type;
  document.getElementById('catType').disabled = true;
  document.getElementById('catName').value = c.name || '';
  document.getElementById('catSlug').value = c.slug || '';
  document.getElementById('catIcon').value = c.icon || '';
  document.getElementById('catSort').value = c.sort_order || 0;
  document.getElementById('catMsg').textContent = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function saveCategory(){
  const el = document.getElementById('catMsg');
  const payload = {
    type: document.getElementById('catType').value,
    name: document.getElementById('catName').value.trim(),
    slug: document.getElementById('catSlug').value.trim(),
    icon: document.getElementById('catIcon').value.trim(),
    sort_order: Number(document.getElementById('catSort').value) || 0
  };
  if(!payload.name){ el.style.color='#b91c1c'; el.textContent='Vui lòng nhập tên chuyên mục'; return; }
  const url = editingCatId ? '/api/categories/' + editingCatId : '/api/categories';
  const method = editingCatId ? 'PUT' : 'POST';
  const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  const d = await r.json();
  if(r.ok){
    const msgTxt = editingCatId ? 'Đã cập nhật chuyên mục!' : 'Đã tạo chuyên mục mới!';
    resetCatForm();
    el.style.color='#15803d';
    el.textContent = msgTxt;
    await loadCategories();
  } else {
    el.style.color='#b91c1c';
    el.textContent = d.error || 'Lỗi lưu chuyên mục';
  }
}
async function toggleCategoryStatus(c){
  const nextStatus = c.status === 'active' ? 'hidden' : 'active';
  const r = await fetch('/api/categories/' + c.id, {
    method:'PUT', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ status: nextStatus })
  });
  if(r.ok){ mcToast(nextStatus === 'active' ? 'Đã hiện chuyên mục.' : 'Đã ẩn chuyên mục.', 'success'); await loadCategories(); }
  else {
    const d = await r.json().catch(function(){ return {}; });
    mcToast(d.error || 'Không thể đổi trạng thái', 'error');
  }
}
async function deleteCategory(c){
  if(!(await mcConfirm('Xóa chuyên mục', 'Xóa vĩnh viễn chuyên mục "' + c.name + '"?', 'Xóa vĩnh viễn', true))) return;
  const r = await fetch('/api/categories/' + c.id, { method:'DELETE' });
  const d = await r.json().catch(function(){ return {}; });
  if(r.ok){ mcToast('Đã xóa chuyên mục.', 'success'); await loadCategories(); }
  else { mcToast(d.error || 'Không thể xóa chuyên mục', 'error'); }
}
function renderCategoriesTable(){
  const tbl = document.getElementById('categoriesTable');
  if(!tbl) return;
  const typeF = document.getElementById('catFilterType').value;
  tbl.innerHTML = '<tr><th>Loại</th><th>Tên chuyên mục</th><th>Slug</th><th>Đang dùng</th><th>Thứ tự</th><th>Trạng thái</th><th></th></tr>';
  const rows = allCategoriesCache.filter(function(c){ return !typeF || c.type === typeF; });
  const cntEl = document.getElementById('catCountLabel');
  if(cntEl) cntEl.textContent = rows.length + ' chuyên mục';
  if(!rows.length){
    const trE = document.createElement('tr');
    const tdE = document.createElement('td');
    tdE.colSpan = 7; tdE.style.cssText = 'text-align:center;color:#64748b;padding:18px;';
    tdE.textContent = 'Chưa có chuyên mục nào.';
    trE.appendChild(tdE); tbl.appendChild(trE);
    return;
  }
  rows.forEach(function(c){
    const tr = document.createElement('tr');
    const tdType = document.createElement('td');
    const spT = document.createElement('span');
    spT.className = 'badge ' + (c.type === 'product' ? 'badge-admin' : 'badge-pub');
    spT.textContent = c.type === 'product' ? 'Sản phẩm' : 'Bài viết';
    tdType.appendChild(spT);

    const tdName = document.createElement('td');
    tdName.style.fontWeight = '700';
    tdName.textContent = (c.icon ? c.icon + ' ' : '') + c.name;

    const tdSlug = document.createElement('td');
    const code = document.createElement('code');
    code.style.cssText = 'font-size:12px;color:#1d4ed8;';
    code.textContent = c.slug;
    tdSlug.appendChild(code);

    const tdCnt = document.createElement('td');
    tdCnt.textContent = String(c.item_count || 0) + (c.type === 'product' ? ' SP' : ' bài');

    const tdSort = document.createElement('td');
    tdSort.textContent = String(c.sort_order || 0);

    const tdSt = document.createElement('td');
    const spSt = document.createElement('span');
    spSt.className = 'badge ' + (c.status === 'active' ? 'badge-pub' : 'badge-draft');
    spSt.textContent = c.status === 'active' ? 'Đang hiện' : 'Đang ẩn';
    tdSt.appendChild(spSt);

    const tdAct = document.createElement('td');
    tdAct.style.whiteSpace = 'nowrap';
    if(IS_ADMIN && c.id){
      const bEdit = document.createElement('a'); bEdit.className='act'; bEdit.textContent='Sửa'; bEdit.onclick=function(){ startEditCategory(c); };
      const bTog = document.createElement('a'); bTog.className='act'; bTog.textContent=c.status==='active'?'Ẩn':'Hiện'; bTog.onclick=function(){ toggleCategoryStatus(c); };
      const bDel = document.createElement('a'); bDel.className='del'; bDel.textContent='Xóa'; bDel.onclick=function(){ deleteCategory(c); };
      tdAct.append(bEdit, bTog, bDel);
    } else if(!c.id){
      tdAct.style.color='#64748b'; tdAct.style.fontSize='11.5px'; tdAct.textContent='Mặc định';
    }
    tr.append(tdType, tdName, tdSlug, tdCnt, tdSort, tdSt, tdAct);
    tbl.appendChild(tr);
  });
}
function openQuickCatModal(type){
  quickCatSlugManual = false;
  document.getElementById('quickCatType').value = type;
  document.getElementById('quickCatModalTitle').textContent = type === 'product' ? '+ Tạo nhóm sản phẩm mới' : '+ Tạo chuyên mục bài viết mới';
  document.getElementById('quickCatName').value = '';
  document.getElementById('quickCatSlug').value = '';
  document.getElementById('quickCatIcon').value = '';
  document.getElementById('quickCatMsg').textContent = '';
  document.getElementById('quickCatModal').style.display = 'flex';
  setTimeout(function(){ document.getElementById('quickCatName').focus(); }, 30);
}
function closeQuickCatModal(){
  document.getElementById('quickCatModal').style.display = 'none';
}
async function submitQuickCat(){
  const el = document.getElementById('quickCatMsg');
  const type = document.getElementById('quickCatType').value;
  const name = document.getElementById('quickCatName').value.trim();
  const slug = document.getElementById('quickCatSlug').value.trim();
  const icon = document.getElementById('quickCatIcon').value.trim();
  if(!name){ el.style.color='#b91c1c'; el.textContent='Vui lòng nhập tên chuyên mục'; return; }
  const r = await fetch('/api/categories', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ type, name, slug, icon, sort_order: 10 })
  });
  const d = await r.json().catch(function(){ return {}; });
  if(r.ok && d.ok){
    await loadCategories();
    if(type === 'product'){
      const pSel = document.getElementById('prodCat');
      ensureSelectOption(pSel, d.slug, d.name);
      pSel.value = d.slug;
    } else {
      const cSel = document.getElementById('category');
      ensureSelectOption(cSel, d.name, d.name);
      cSel.value = d.name;
    }
    closeQuickCatModal();
  } else {
    el.style.color='#b91c1c';
    el.textContent = d.error || 'Lỗi tạo chuyên mục';
  }
}

runLiveSeoCheck();
loadCategories();

// ---- AI Post Assistant Modal Logic ----
var aiState = {
  srcTab: 'url',
  genMode: 'bridge',
  extractedTitle: '',
  extractedText: '',
  geminiReady: false,
  geminiSource: 'none',
  userGeminiMask: '',
  geminiModel: '${DEFAULT_GEMINI_MODEL}',
  pexelsReady: false,
  matchedLinks: [],
  parsedPost: null,
  pickedCoverUrl: '',
  pickedCoverAlt: '',
  insertedImgs: []
};

async function openAiModal(){
  var aiCat = document.getElementById('aiCategory');
  var mainCat = document.getElementById('category');
  if(aiCat && mainCat){
    aiCat.innerHTML = mainCat.innerHTML;
    aiCat.value = mainCat.value;
  }
  document.getElementById('aiModal').classList.add('open');
  try {
    var r = await fetch('/api/ai/status');
    var d = await r.json().catch(function(){ return {}; });
    if(r.ok){
      aiState.geminiReady = Boolean(d.gemini_ready);
      aiState.geminiSource = d.gemini_source || 'none';
      aiState.userGeminiMask = d.user_gemini_mask || '';
      aiState.geminiModel = d.gemini_model || '${DEFAULT_GEMINI_MODEL}';
      aiState.pexelsReady = Boolean(d.pexels_ready);
      var pill = document.getElementById('aiModePill');
      if(aiState.geminiSource === 'user'){
        pill.textContent = 'Google Key: Tài khoản (' + (aiState.userGeminiMask || '***') + ')';
      } else if(aiState.geminiSource === 'server'){
        pill.textContent = 'GEMINI_API_KEY: Sẵn sàng (' + (d.daily_remaining || 0) + '/' + (d.daily_limit || 20) + ')';
      } else {
        pill.textContent = 'Prompt Cầu Nối (0 key)';
      }
      pill.classList.toggle('ok', aiState.geminiReady);
      var pPill = document.getElementById('aiPexelsPill');
      pPill.textContent = aiState.pexelsReady ? 'Ảnh miễn phí: Pexels' : 'Ảnh miễn phí: Openverse (0 key)';
      pPill.classList.add('ok');
      document.getElementById('aiGeminiModelTxt').textContent = 'Gemini (' + aiState.geminiModel + ')';
      document.getElementById('aiQuotaTxt').textContent = aiState.geminiSource === 'user'
        ? 'Key tài khoản (không trừ lượt server)'
        : ('Còn ' + (d.daily_remaining || 0) + ' / ' + (d.daily_limit || 20) + ' lượt hôm nay');
      var qtMsg = document.getElementById('aiQuickTestMsg');
      if(qtMsg) qtMsg.style.display = 'none';
      syncAiAutoKeyUi();
      if(aiState.geminiReady && aiState.genMode === 'bridge' && !document.getElementById('aiPromptOut').value){
        setAiGenMode('auto');
      }
      document.getElementById('aiPexelsNote').textContent = aiState.pexelsReady
        ? 'Sẵn sàng tự động tìm ảnh Pexels miễn phí (hoặc bấm mở nhanh Google Ảnh bên trên).'
        : 'Đang dùng nguồn ảnh miễn phí Openverse (0 key, không cần đăng ký) — tự động tìm ngay khi có kết quả bài viết.';
    }
  } catch (e) {}
  if(!aiState.matchedLinks.length) aiRefreshLinks();
}
function closeAiModal(){ document.getElementById('aiModal').classList.remove('open'); }
function setAiSourceTab(tab){
  aiState.srcTab = tab;
  var isUrl = tab === 'url';
  document.getElementById('aiSrcTabUrl').classList.toggle('active', isUrl);
  document.getElementById('aiSrcTabText').classList.toggle('active', !isUrl);
  document.getElementById('aiSrcUrlBox').style.display = isUrl ? 'block' : 'none';
  document.getElementById('aiSrcTextBox').style.display = isUrl ? 'none' : 'block';
}
function setAiGenMode(mode){
  aiState.genMode = mode;
  var isAuto = mode === 'auto';
  document.getElementById('aiGenTabBridge').classList.toggle('active', !isAuto);
  document.getElementById('aiGenTabAuto').classList.toggle('active', isAuto);
  document.getElementById('aiPanelBridge').style.display = isAuto ? 'none' : 'block';
  document.getElementById('aiPanelAuto').style.display = isAuto ? 'block' : 'none';
}
function setAiImgTab(tab){
  var isP = tab === 'pexels';
  document.getElementById('aiImgTabPexels').classList.toggle('active', isP);
  document.getElementById('aiImgTabProd').classList.toggle('active', !isP);
  document.getElementById('aiPexelsWrap').style.display = isP ? 'block' : 'none';
  document.getElementById('aiProdImgWrap').style.display = isP ? 'none' : 'block';
  if(!isP) renderAiProdImages();
}
function getAiSourcePayload(){
  if(aiState.srcTab === 'text'){
    return { source_title: document.getElementById('aiKeyword').value.trim(), source_text: document.getElementById('aiManualText').value.trim() };
  }
  return { source_title: aiState.extractedTitle, source_text: aiState.extractedText };
}
function getSelectedAiLinks(){
  var checks = document.querySelectorAll('#aiLinkList input[type="checkbox"][data-idx]');
  var out = [];
  checks.forEach(function(ch){
    if(ch.checked){
      var item = aiState.matchedLinks[Number(ch.getAttribute('data-idx'))];
      if(item) out.push(item);
    }
  });
  return out;
}
function setAiMsg(txt, isErr){
  var el = document.getElementById('aiGenMsg');
  el.style.color = isErr ? '#b91c1c' : '#15803d';
  el.textContent = txt;
}
async function aiExtractUrl(){
  var urlVal = document.getElementById('aiSourceUrl').value.trim();
  var st = document.getElementById('aiExtractStatus');
  if(!urlVal){ st.style.display='block'; st.classList.add('err'); st.textContent='Vui lòng dán URL tham khảo.'; return; }
  var btn = document.getElementById('aiExtractBtn');
  btn.disabled = true; btn.textContent = 'Đang đọc...';
  st.style.display='block'; st.classList.remove('err'); st.textContent='Đang đọc và lọc nội dung sạch từ trang nguồn...';
  try {
    var r = await fetch('/api/ai/extract-url', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ url: urlVal })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){
      st.classList.add('err');
      st.textContent = d.error || 'Không đọc được URL.';
      return;
    }
    aiState.extractedTitle = d.title || '';
    aiState.extractedText = d.text || '';
    st.classList.remove('err');
    st.textContent = 'Đã đọc xong: "' + (d.title || 'Không tiêu đề') + '" · ' + (d.word_count || 0) + ' từ · ' + (d.headings_count || 0) + ' heading. (Để trống Từ khóa chính để AI tự chọn 2–5 từ chuẩn SEO).';
    checkAiKeywordLen();
    await aiRefreshLinks();
  } catch (e) {
    st.classList.add('err');
    st.textContent = 'Lỗi kết nối khi đọc URL.';
  } finally {
    btn.disabled = false; btn.textContent = 'Đọc nội dung';
  }
}
async function aiRefreshLinks(){
  var src = getAiSourcePayload();
  var q = [document.getElementById('aiKeyword').value.trim(), src.source_title].filter(Boolean).join(' ');
  var cat = document.getElementById('aiCategory').value || '';
  var box = document.getElementById('aiLinkList');
  box.innerHTML = '<div style="padding:10px;color:#64748b;font-size:12px;">Đang khớp sản phẩm &amp; bài viết trong D1...</div>';
  try {
    var r = await fetch('/api/ai/match-links', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ query: q, category: cat })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){ box.innerHTML='<div style="padding:10px;color:#b91c1c;font-size:12px;">Không tải được danh sách link D1.</div>'; return; }
    aiState.matchedLinks = d.all || [];
    renderAiLinks();
    renderAiProdImages();
  } catch (e) {
    box.innerHTML = '<div style="padding:10px;color:#b91c1c;font-size:12px;">Lỗi kết nối khi tìm link D1.</div>';
  }
}
function renderAiLinks(){
  var box = document.getElementById('aiLinkList');
  box.innerHTML = '';
  if(!aiState.matchedLinks.length){
    box.innerHTML = '<div style="padding:10px;color:#64748b;font-size:12px;">Chưa tìm thấy sản phẩm / bài viết phù hợp.</div>';
    return;
  }
  aiState.matchedLinks.forEach(function(it, idx){
    var row = document.createElement('label');
    row.className = 'ai-link-item';
    row.style.margin = '0';
    var chk = document.createElement('input');
    chk.type = 'checkbox'; chk.checked = true; chk.setAttribute('data-idx', String(idx));
    var info = document.createElement('div');
    var tag = document.createElement('span');
    tag.className = 'ai-lt ' + (it.type === 'product' ? 'ai-lt-prod' : 'ai-lt-post');
    tag.textContent = it.type === 'product' ? 'SP' : 'BÀI';
    var title = document.createElement('b');
    title.textContent = it.title + (it.price_text && it.price_text !== 'Liên hệ' ? ' (' + it.price_text + ')' : '');
    var url = document.createElement('span');
    url.className = 'ai-link-url';
    url.textContent = it.url;
    info.append(tag, title, url);
    row.append(chk, info);
    box.appendChild(row);
  });
}
async function aiBuildPrompt(){
  var src = getAiSourcePayload();
  if(!src.source_text){ setAiMsg('Hãy đọc URL hoặc dán nội dung thủ công ở Bước 1 trước.', true); return; }
  setAiMsg('Đang tạo prompt chuẩn SEO...', false);
  try {
    var r = await fetch('/api/ai/build-prompt', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        source_title: src.source_title,
        source_text: src.source_text,
        category: document.getElementById('aiCategory').value,
        focus_keyword: document.getElementById('aiKeyword').value.trim(),
        length_preset: document.getElementById('aiLength').value,
        selected_links: getSelectedAiLinks(),
        include_inline_links: document.getElementById('aiChkInline').checked,
        include_related_block: document.getElementById('aiChkRelated').checked
      })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){ setAiMsg(d.error || 'Không tạo được prompt.', true); return; }
    document.getElementById('aiPromptOut').value = d.prompt || '';
    setAiMsg('Đã tạo Prompt! Bấm "Copy Prompt", dán vào DeepSeek / ChatGPT / Gemini rồi copy JSON trả về.', false);
  } catch (e) { setAiMsg('Lỗi kết nối khi tạo prompt.', true); }
}
async function aiCopyPrompt(){
  var el = document.getElementById('aiPromptOut');
  if(!el.value.trim()){ await aiBuildPrompt(); }
  if(!el.value.trim()) return;
  try {
    if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(el.value); }
    else { el.select(); document.execCommand('copy'); }
    setAiMsg('Đã copy Prompt vào clipboard! Hãy mở DeepSeek / ChatGPT / Gemini và dán (Ctrl+V).', false);
  } catch (e) {
    el.select();
    setAiMsg('Đã bôi đen Prompt — anh bấm Ctrl+C để copy nhé.', false);
  }
}
function toggleEditorExpand(){
  var ed = document.getElementById('editor');
  var btn = document.getElementById('toggleExpandBtn');
  if(!ed || !btn) return;
  var exp = ed.classList.toggle('expanded');
  btn.textContent = exp ? 'Thu gọn khung' : 'Phóng to khung';
}
function checkAiKeywordLen(){
  var kw = (document.getElementById('aiKeyword').value || '').trim();
  var warn = document.getElementById('aiKwWarn');
  if(!warn) return;
  var n = kw ? kw.split(' ').filter(Boolean).length : 0;
  if(n > 6){
    warn.style.display = 'block';
    warn.textContent = 'Từ khóa đang có ' + n + ' từ (hơi dài, chuẩn SEO nên 2–5 từ). AI sẽ tự rút gọn lại.';
  } else {
    warn.style.display = 'none';
  }
}
function updateExternalImgLinks(){
  var q = (document.getElementById('aiImgQuery').value || document.getElementById('aiKeyword').value || 'dog cat pet care').trim();
  var enc = encodeURIComponent(q);
  var slug = q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet-care';
  var g1 = document.getElementById('lnkGoogleFree');
  var g2 = document.getElementById('lnkGoogleAll');
  var px = document.getElementById('lnkPexelsWeb');
  var un = document.getElementById('lnkUnsplashWeb');
  var pb = document.getElementById('lnkPixabayWeb');
  if(g1) g1.href = 'https://www.google.com/search?tbm=isch&tbs=sur:cl&q=' + enc;
  if(g2) g2.href = 'https://www.google.com/search?tbm=isch&q=' + enc;
  if(px) px.href = 'https://www.pexels.com/search/' + enc + '/';
  if(un) un.href = 'https://unsplash.com/s/photos/' + encodeURIComponent(slug);
  if(pb) pb.href = 'https://pixabay.com/images/search/' + enc + '/';
}
function showAiResult(postObj, seoScore, seoStatus){
  aiState.parsedPost = postObj;
  aiState.insertedImgs = [];
  var prev = document.getElementById('aiResultPreview');
  prev.style.display = 'block';
  prev.innerHTML = '';
  var l1 = document.createElement('div');
  var b1 = document.createElement('b'); b1.textContent = 'Tiêu đề: ';
  l1.append(b1, document.createTextNode(postObj.title));
  var l2 = document.createElement('div');
  var b2 = document.createElement('b'); b2.textContent = 'Meta (' + (postObj.meta_description || '').length + ' ký tự): ';
  l2.append(b2, document.createTextNode(postObj.meta_description || ''));
  var l3 = document.createElement('div');
  var b3 = document.createElement('b'); b3.textContent = 'Từ khóa & Ảnh gợi ý: ';
  l3.append(b3, document.createTextNode((postObj.focus_keyword || '(tự động)') + ' · ' + (postObj.image_query_en || '')));
  prev.append(l1, l2, l3);
  var pill = document.getElementById('aiSeoScorePill');
  pill.className = 'badge pill-' + (seoStatus || 'ok');
  pill.textContent = 'SEO dự kiến: ' + (seoScore || 0) + '/100';
  document.getElementById('aiApplyBtn').disabled = false;
  var imgQ = postObj.image_query_en || postObj.focus_keyword || 'dog cat pet care';
  document.getElementById('aiImgQuery').value = imgQ;
  updateExternalImgLinks();
  aiSearchPexels();
}
async function aiParsePastedJson(){
  var rawJson = document.getElementById('aiJsonIn').value.trim();
  if(!rawJson){ setAiMsg('Hãy dán kết quả JSON từ webchat trước.', true); return; }
  setAiMsg('Đang phân tích JSON & lọc URL nội bộ...', false);
  try {
    var r = await fetch('/api/ai/parse-json', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        raw_json: rawJson,
        selected_links: getSelectedAiLinks(),
        include_related_block: document.getElementById('aiChkRelated').checked
      })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){ setAiMsg(d.error || 'JSON không hợp lệ.', true); return; }
    showAiResult(d.post, d.seo_score, d.seo_status);
    setAiMsg('Phân tích thành công! Có thể chọn thêm ảnh bên dưới rồi bấm "Đổ vào trình soạn thảo (Nháp)".', false);
  } catch (e) { setAiMsg('Lỗi kết nối khi phân tích JSON.', true); }
}
function toggleKeyVisibility(inputId, btn){
  var el = document.getElementById(inputId);
  if(!el) return;
  var show = el.type === 'password';
  el.type = show ? 'text' : 'password';
  if(btn) btn.textContent = show ? 'Ẩn' : 'Hiện';
}
function syncAiAutoKeyUi(){
  var btn = document.getElementById('aiAutoGenBtn');
  var hint = document.getElementById('aiAutoHint');
  var stTxt = document.getElementById('aiKeyStatusText');
  var testBtn = document.getElementById('aiQuickTestBtn');
  var benchBtn = document.getElementById('aiQuickBenchBtn');
  var manageBtn = document.getElementById('aiManageKeyBtn');
  var ready = Boolean(aiState.geminiReady);
  if(btn) btn.disabled = !ready;
  if(testBtn) testBtn.style.display = ready ? '' : 'none';
  if(benchBtn) benchBtn.style.display = ready ? '' : 'none';
  if(stTxt){
    if(aiState.geminiSource === 'user'){
      stTxt.innerHTML = '';
      stTxt.appendChild(document.createTextNode('Google API Key: '));
      var c = document.createElement('code');
      c.style.cssText = 'font-family:Consolas,monospace;color:#0f766e;font-weight:700;';
      c.textContent = aiState.userGeminiMask || '***';
      stTxt.appendChild(c);
      if(manageBtn) manageBtn.textContent = 'Quản lý key';
    } else if(aiState.geminiSource === 'server'){
      stTxt.textContent = 'Đang dùng Google API Key hệ thống (có thể gắn key riêng)';
      if(manageBtn) manageBtn.textContent = 'Gắn key riêng';
    } else {
      stTxt.innerHTML = '';
      var w = document.createElement('span');
      w.style.cssText = 'color:#92400e;font-weight:700;';
      w.textContent = 'Chưa thêm Google API Key cho tài khoản này';
      stTxt.appendChild(w);
      if(manageBtn) manageBtn.textContent = 'Thêm key ngay';
    }
  }
  if(hint){
    if(aiState.geminiSource === 'user'){
      hint.textContent = 'Tự dùng key Google đã lưu trên tài khoản của bạn (' + aiState.geminiModel + '). Không trừ lượt server.';
    } else if(aiState.geminiSource === 'server'){
      hint.textContent = 'Bấm 1 nút để Gemini viết lại bài chuẩn SEO, chèn link nội bộ D1 và gợi ý từ khóa tìm ảnh.';
    } else {
      hint.textContent = 'Vào tab "Tài khoản & API Key" để tự thêm Google API Key 1 lần dùng mãi, hoặc dùng tab Prompt Cầu Nối (0 key).';
    }
  }
}
async function quickTestGeminiInModal(){
  var btn = document.getElementById('aiQuickTestBtn');
  if(btn){ btn.disabled = true; btn.textContent = 'Đang test...'; }
  renderGeminiTestBox('aiQuickTestMsg', true, 'Đang kiểm tra kết nối Google API Key & model ' + (aiState.geminiModel || '${DEFAULT_GEMINI_MODEL}') + '...');
  try {
    var r = await fetch('/api/me/gemini-key/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: aiState.geminiModel || '${DEFAULT_GEMINI_MODEL}' })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){
      renderGeminiTestBox('aiQuickTestMsg', false, 'Lỗi: ' + (d.error || 'Key hoặc model chưa sẵn sàng.'));
      return;
    }
    renderGeminiTestBox('aiQuickTestMsg', true, 'Sẵn sàng! model ' + d.model + ' · ' + (d.latency_ms || 0) + 'ms · In/Out ' + formatTokenLimit(d.model_specs && d.model_specs.input_token_limit) + '/' + formatTokenLimit(d.model_specs && d.model_specs.output_token_limit) + ' · "' + (d.reply || 'OK') + '"');
  } catch (e) {
    renderGeminiTestBox('aiQuickTestMsg', false, 'Lỗi kết nối khi test Google API Key.');
  } finally {
    if(btn){ btn.disabled = false; btn.textContent = 'Test model này'; }
  }
}
async function quickBenchmarkGeminiInModal(){
  var btn = document.getElementById('aiQuickBenchBtn');
  if(btn){ btn.disabled = true; btn.textContent = 'Đang chọn...'; }
  renderGeminiTestBox('aiQuickTestMsg', true, 'Đang kiểm tra các model để ưu tiên model chạy tốt nhất...');
  try {
    var r = await fetch('/api/me/gemini-key/test-models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auto_apply: aiState.geminiSource === 'user' })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){
      renderGeminiTestBox('aiQuickTestMsg', false, 'Lỗi: ' + (d.error || 'Không thể kiểm tra danh sách model.'));
      return;
    }
    if(d.best_model){
      aiState.geminiModel = d.best_model.id;
      document.getElementById('aiGeminiModelTxt').textContent = 'Gemini (' + d.best_model.id + ')';
      syncAiAutoKeyUi();
      renderGeminiTestBox('aiQuickTestMsg', true, 'Ưu tiên: ' + d.best_model.id + ' (' + (d.best_model.latency_ms || 0) + 'ms · Out ' + formatTokenLimit(d.best_model.output_token_limit) + ' · ' + d.ok_count + '/' + d.tested_count + ' model OK)' + (d.auto_applied ? ' — đã lưu!' : ''));
    } else {
      renderGeminiTestBox('aiQuickTestMsg', false, 'Không có model nào khả dụng lúc này (' + (d.tested_count || 0) + ' đã test).');
    }
  } catch (e) {
    renderGeminiTestBox('aiQuickTestMsg', false, 'Lỗi kết nối khi kiểm tra các model.');
  } finally {
    if(btn){ btn.disabled = false; btn.textContent = 'Chọn model tốt nhất'; }
  }
}
async function aiGenerateAuto(){
  var src = getAiSourcePayload();
  if(!src.source_text){ setAiMsg('Hãy đọc URL hoặc dán nội dung thủ công ở Bước 1 trước.', true); return; }
  var btn = document.getElementById('aiAutoGenBtn');
  btn.disabled = true; btn.textContent = 'Đang nhờ Gemini viết bài chuẩn SEO...';
  setAiMsg('Đang xử lý (thường mất 8–20 giây)...', false);
  try {
    var payload = {
      source_title: src.source_title,
      source_text: src.source_text,
      category: document.getElementById('aiCategory').value,
      focus_keyword: document.getElementById('aiKeyword').value.trim(),
      length_preset: document.getElementById('aiLength').value,
      selected_links: getSelectedAiLinks(),
      include_inline_links: document.getElementById('aiChkInline').checked,
      include_related_block: document.getElementById('aiChkRelated').checked
    };
    var r = await fetch('/api/ai/generate', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){ setAiMsg(d.error || 'Không thể sinh bài viết.', true); return; }
    if(d.used_user_key){
      document.getElementById('aiQuotaTxt').textContent = 'Key tài khoản (không trừ lượt server)';
    } else {
      document.getElementById('aiQuotaTxt').textContent = 'Còn ' + (d.daily_remaining || 0) + ' / ' + (d.daily_limit || 20) + ' lượt hôm nay';
    }
    showAiResult(d.post, d.seo_score, d.seo_status);
    setAiMsg('Đã sinh xong bằng ' + (d.model || 'Gemini') + '! Hãy chọn ảnh (nếu muốn) rồi bấm "Đổ vào trình soạn thảo (Nháp)".', false);
  } catch (e) {
    setAiMsg('Lỗi kết nối khi gọi Gemini API.', true);
  } finally {
    syncAiAutoKeyUi();
    btn.textContent = 'Sinh bài chuẩn SEO + Chèn link + Gợi ý ảnh (1-click)';
  }
}
async function aiSearchPexels(){
  var q = document.getElementById('aiImgQuery').value.trim() || 'cute dog cat pet care';
  updateExternalImgLinks();
  var grid = document.getElementById('aiPexelsGrid');
  var note = document.getElementById('aiPexelsNote');
  grid.innerHTML = '';
  note.textContent = 'Đang tự động tìm ảnh miễn phí...';
  try {
    var r = await fetch('/api/ai/search-images', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ query: q })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){ note.textContent = d.error || 'Không tìm được ảnh miễn phí lúc này — hãy bấm mở nhanh Google Ảnh bên trên.'; return; }
    var imgs = d.images || [];
    var srcLabel = d.source === 'pexels' ? 'Pexels' : 'Openverse (0 key, thương mại)';
    note.textContent = imgs.length
      ? ('Tìm thấy ' + imgs.length + ' ảnh miễn phí từ ' + srcLabel + '. Bấm "Ảnh bìa" hoặc "+ Chèn bài" (có thể Copy Image từ Google Ảnh rồi Ctrl+V thẳng vào bài):')
      : 'Không tìm thấy ảnh phù hợp — thử từ khóa tiếng Anh ngắn hơn hoặc bấm mở nhanh Google Ảnh / Pexels bên trên.';
    imgs.forEach(function(im){
      grid.appendChild(buildAiImgCard(im.thumb_url, im.alt, im.download_url, true));
    });
  } catch (e) { note.textContent = 'Lỗi kết nối tìm ảnh — anh bấm mở nhanh Google Ảnh / Pexels bên trên.'; }
}
function renderAiProdImages(){
  var grid = document.getElementById('aiProdImgGrid');
  if(!grid) return;
  grid.innerHTML = '';
  var prods = (aiState.matchedLinks || []).filter(function(x){ return x.type === 'product' && x.image_url; });
  if(!prods.length){
    grid.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:#64748b;padding:8px;">Chưa có ảnh sản phẩm khớp.</div>';
    return;
  }
  prods.forEach(function(p){
    var u = p.image_url.startsWith('http') || p.image_url.startsWith('/') ? p.image_url : '/' + p.image_url;
    grid.appendChild(buildAiImgCard(u, p.title, u, false));
  });
}
function buildAiImgCard(previewUrl, altText, targetUrl, needImport){
  var card = document.createElement('div');
  card.className = 'ai-img-card';
  if(aiState.pickedCoverUrl === targetUrl) card.classList.add('picked');
  var img = document.createElement('img');
  img.src = previewUrl; img.alt = altText || ''; img.loading = 'lazy';
  var foot = document.createElement('div'); foot.className = 'ai-img-foot';
  var cap = document.createElement('div'); cap.className = 'ai-img-cap'; cap.textContent = altText || 'Ảnh minh họa';
  var acts = document.createElement('div'); acts.className = 'ai-img-acts';
  var btnCover = document.createElement('button'); btnCover.type = 'button'; btnCover.textContent = 'Ảnh bìa';
  if(aiState.pickedCoverUrl === targetUrl) btnCover.classList.add('active');
  btnCover.onclick = async function(){
    var finalUrl = targetUrl;
    if(needImport){
      btnCover.disabled = true; btnCover.textContent = 'Đang lưu...';
      finalUrl = await importPexelsToMedia(targetUrl);
      btnCover.disabled = false; btnCover.textContent = 'Ảnh bìa';
      if(!finalUrl) return;
    }
    aiState.pickedCoverUrl = finalUrl;
    aiState.pickedCoverAlt = altText || '';
    document.querySelectorAll('.ai-img-card').forEach(function(c){ c.classList.remove('picked'); });
    document.querySelectorAll('.ai-img-acts button.active').forEach(function(b){ b.classList.remove('active'); });
    card.classList.add('picked'); btnCover.classList.add('active');
    setAiMsg('Đã chọn ảnh bìa: ' + finalUrl, false);
  };
  var btnInsert = document.createElement('button'); btnInsert.type = 'button'; btnInsert.textContent = '+ Chèn bài';
  btnInsert.onclick = async function(){
    var finalUrl = targetUrl;
    if(needImport){
      btnInsert.disabled = true; btnInsert.textContent = 'Đang lưu...';
      finalUrl = await importPexelsToMedia(targetUrl);
      btnInsert.disabled = false; btnInsert.textContent = '+ Chèn bài';
      if(!finalUrl) return;
    }
    aiState.insertedImgs.push({ url: finalUrl, alt: altText || 'MasterCare For Pet' });
    btnInsert.classList.add('active');
    setAiMsg('Đã thêm 1 ảnh chèn vào bài viết (' + aiState.insertedImgs.length + ' ảnh).', false);
  };
  acts.append(btnCover, btnInsert);
  foot.append(cap, acts);
  card.append(img, foot);
  return card;
}
async function importPexelsToMedia(url){
  setAiMsg('Đang tải ảnh Pexels về máy chủ...', false);
  try {
    var r = await fetch('/api/ai/import-image', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ url: url })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok || !d.url){ setAiMsg(d.error || 'Không lưu được ảnh Pexels.', true); return ''; }
    return d.url;
  } catch (e) {
    setAiMsg('Lỗi kết nối khi lưu ảnh Pexels.', true);
    return '';
  }
}
async function aiApplyToEditor(){
  var p = aiState.parsedPost;
  if(!p) return;
  if(!(await confirmDiscardUnsaved())) return;
  cancelEdit(true);
  document.getElementById('title').value = p.title || '';
  document.getElementById('slug').value = p.slug || '';
  slugManuallyEdited = true;
  document.getElementById('focusKeyword').value = p.focus_keyword || '';
  document.getElementById('seoTitle').value = p.seo_title || '';
  document.getElementById('metaDesc').value = p.meta_description || '';
  var targetCat = document.getElementById('aiCategory').value;
  var mainCat = document.getElementById('category');
  if(targetCat){ ensureSelectOption(mainCat, targetCat, targetCat); mainCat.value = targetCat; }
  if(aiState.pickedCoverUrl){
    document.getElementById('coverUrl').value = aiState.pickedCoverUrl;
    document.getElementById('coverAlt').value = p.cover_image_alt || aiState.pickedCoverAlt || p.focus_keyword || p.title;
  } else {
    document.getElementById('coverAlt').value = p.cover_image_alt || p.focus_keyword || p.title;
  }
  var finalHtml = p.content_html || '';
  if(aiState.insertedImgs.length){
    var imgBlocks = aiState.insertedImgs.map(function(im){
      return '<figure class="mc-fig-md mc-align-center"><img src="' + escapeHtmlAttr(im.url) + '" alt="' + escapeHtmlAttr(im.alt) + '"><figcaption>' + escapeHtmlAttr(im.alt) + '</figcaption></figure>';
    }).join('');
    var h2Idx = finalHtml.indexOf('</h2>');
    if(h2Idx !== -1){
      finalHtml = finalHtml.slice(0, h2Idx + 5) + imgBlocks + finalHtml.slice(h2Idx + 5);
    } else {
      finalHtml = imgBlocks + finalHtml;
    }
  }
  document.getElementById('editor').innerHTML = finalHtml;
  updateCoverPreview();
  var kwSeed = p.image_query_en || p.focus_keyword || '';
  if(kwSeed){
    var mpQ = document.getElementById('mpQuery');
    if(mpQ){ mpQ.value = kwSeed; syncMpExtLinks(); }
  }
  isPostDirty = true;
  runLiveSeoCheck();
  scheduleLocalDraftSave();
  var notice = document.getElementById('postNotice');
  notice.style.display = 'block';
  notice.style.background = '#f0fdfa';
  notice.style.borderColor = '#99f6e4';
  notice.style.color = '#115e59';
  notice.textContent = 'Đã đổ bài viết AI vào trình soạn thảo (chưa đăng). Anh/chị dùng "Kho ảnh nhanh" bên phải để thêm ảnh bìa/ảnh bài, bấm vào ảnh để sửa Alt & chú thích, rồi bấm "Lưu nháp" hoặc "Đăng bài ngay".';
  closeAiModal();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---- Upgraded Editor: Clean HTML, Keyword Highlight, Source Mode, Blockquote, Table ----
var htmlSourceMode = false;
var kwHighlightOn = false;
var inspectedFig = null;
var inspectedImg = null;
var insImgSize = 'md';
var insImgAlign = 'center';
var inspectedLinkEl = null;
var mpActiveTab = 'free';
var localDraftTimer = null;
var LOCAL_DRAFT_KEY = 'mc_post_draft_v1';

function stripKwHighlightsInNode(root){
  var marks = Array.prototype.slice.call(root.querySelectorAll('mark.mc-kw-hl'));
  marks.forEach(function(m){
    var parent = m.parentNode;
    if(!parent) return;
    while(m.firstChild) parent.insertBefore(m.firstChild, m);
    parent.removeChild(m);
    parent.normalize();
  });
}
function getCleanEditorHtml(){
  if(htmlSourceMode){
    return document.getElementById('htmlSrcArea').value;
  }
  var ed = document.getElementById('editor');
  var clone = ed.cloneNode(true);
  stripKwHighlightsInNode(clone);
  clone.querySelectorAll('.mc-fig-selected').forEach(function(el){
    el.classList.remove('mc-fig-selected');
    if(!el.className.trim()) el.removeAttribute('class');
  });
  return clone.innerHTML;
}
function toggleKwHighlight(){
  var btn = document.getElementById('kwHlBtn');
  var ed = document.getElementById('editor');
  if(htmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi tô sáng từ khóa.', 'warn'); return; }
  if(kwHighlightOn){
    stripKwHighlightsInNode(ed);
    kwHighlightOn = false;
    btn.classList.remove('active');
    return;
  }
  var kw = (document.getElementById('focusKeyword').value || '').trim();
  if(!kw){ mcToast('Vui lòng nhập Từ khóa chính (Focus Keyphrase) ở mục 2 bên dưới trước.', 'warn'); return; }
  stripKwHighlightsInNode(ed);
  var kwLower = kw.toLowerCase();
  var walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT, null);
  var textNodes = [];
  var node;
  while((node = walker.nextNode())){
    if(!node.nodeValue || !node.parentNode) continue;
    var pTag = node.parentNode.nodeName;
    if(pTag === 'SCRIPT' || pTag === 'STYLE' || pTag === 'MARK') continue;
    if(node.nodeValue.toLowerCase().indexOf(kwLower) !== -1) textNodes.push(node);
  }
  var hits = 0;
  textNodes.forEach(function(tn){
    var val = tn.nodeValue;
    var lower = val.toLowerCase();
    var frag = document.createDocumentFragment();
    var pos = 0;
    while(true){
      var idx = lower.indexOf(kwLower, pos);
      if(idx === -1) break;
      if(idx > pos) frag.appendChild(document.createTextNode(val.slice(pos, idx)));
      var mk = document.createElement('mark');
      mk.className = 'mc-kw-hl';
      mk.textContent = val.slice(idx, idx + kw.length);
      frag.appendChild(mk);
      hits++;
      pos = idx + kw.length;
    }
    if(pos < val.length) frag.appendChild(document.createTextNode(val.slice(pos)));
    tn.parentNode.replaceChild(frag, tn);
  });
  kwHighlightOn = true;
  btn.classList.add('active');
  var msg = document.getElementById('postMsg');
  msg.style.color = '#1e40af';
  msg.textContent = 'Đã tô sáng ' + hits + ' vị trí chứa từ khóa "' + kw + '" trong bài (không ảnh hưởng khi lưu).';
}
function toggleHtmlSource(){
  var ed = document.getElementById('editor');
  var area = document.getElementById('htmlSrcArea');
  var btn = document.getElementById('htmlModeBtn');
  closeImgInspector();
  closeLinkInspector();
  if(!htmlSourceMode){
    if(kwHighlightOn){
      stripKwHighlightsInNode(ed);
      kwHighlightOn = false;
      document.getElementById('kwHlBtn').classList.remove('active');
    }
    area.value = getCleanEditorHtml();
    ed.style.display = 'none';
    area.style.display = 'block';
    htmlSourceMode = true;
    btn.classList.add('active');
  } else {
    ed.innerHTML = area.value;
    area.style.display = 'none';
    ed.style.display = 'block';
    htmlSourceMode = false;
    btn.classList.remove('active');
    runLiveSeoCheck();
  }
}
function insertBlockquote(){
  if(htmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi chèn trích dẫn.', 'warn'); return; }
  saveEditorSelection();
  var sel = savedSelectionRange ? savedSelectionRange.toString().trim() : '';
  var txt = sel || 'Lưu ý: Đưa bé đi khám bác sĩ thú y ngay nếu có dấu hiệu bất thường.';
  insertHtmlAtCursor('<blockquote><p>' + escapeHtmlAttr(txt) + '</p></blockquote><p><br></p>');
  mcToast('Đã chèn khung trích dẫn — bấm thẳng vào chữ để chỉnh sửa.', 'info');
}
function insertTableQuick(){
  if(htmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi chèn bảng.', 'warn'); return; }
  saveEditorSelection();
  var html = '<table><thead><tr><th>Tiêu đề 1</th><th>Tiêu đề 2</th><th>Tiêu đề 3</th></tr></thead><tbody><tr><td>Nội dung</td><td>Nội dung</td><td>Nội dung</td></tr><tr><td>Nội dung</td><td>Nội dung</td><td>Nội dung</td></tr></tbody></table><p><br></p>';
  insertHtmlAtCursor(html);
  mcToast('Đã chèn bảng 3×3 — bấm vào từng ô để nhập nội dung.', 'info');
}
function clearCoverImg(){
  document.getElementById('coverUrl').value = '';
  updateCoverPreview();
  isPostDirty = true;
  scheduleSeoCheck();
}

// ---- Inline Image Inspector ----
function syncInsSegButtons(){
  document.querySelectorAll('#insImgSizeGrp button').forEach(function(b){
    b.classList.toggle('active', b.getAttribute('data-size') === insImgSize);
  });
  document.querySelectorAll('#insImgAlignGrp button').forEach(function(b){
    b.classList.toggle('active', b.getAttribute('data-align') === insImgAlign);
  });
}
function setInsImgSize(sz){ insImgSize = sz; syncInsSegButtons(); }
function setInsImgAlign(al){ insImgAlign = al; syncInsSegButtons(); }
function openImgInspectorFor(imgEl){
  closeLinkInspector();
  document.querySelectorAll('#editor .mc-fig-selected').forEach(function(el){ el.classList.remove('mc-fig-selected'); });
  inspectedImg = imgEl;
  inspectedFig = imgEl.closest('figure');
  var target = inspectedFig || inspectedImg;
  target.classList.add('mc-fig-selected');
  document.getElementById('insImgAlt').value = imgEl.getAttribute('alt') || '';
  var capEl = inspectedFig ? inspectedFig.querySelector('figcaption') : null;
  document.getElementById('insImgCaption').value = capEl ? (capEl.textContent || '') : '';
  insImgSize = 'full';
  insImgAlign = 'center';
  if(inspectedFig){
    if(inspectedFig.classList.contains('mc-fig-sm')) insImgSize = 'sm';
    else if(inspectedFig.classList.contains('mc-fig-md')) insImgSize = 'md';
    if(inspectedFig.classList.contains('mc-align-left')) insImgAlign = 'left';
    else if(inspectedFig.classList.contains('mc-align-right')) insImgAlign = 'right';
  }
  syncInsSegButtons();
  document.getElementById('imgInspector').classList.add('open');
}
function closeImgInspector(){
  document.querySelectorAll('#editor .mc-fig-selected').forEach(function(el){ el.classList.remove('mc-fig-selected'); });
  inspectedFig = null;
  inspectedImg = null;
  var panel = document.getElementById('imgInspector');
  if(panel) panel.classList.remove('open');
}
function applyImgInspector(){
  if(!inspectedImg) return;
  var alt = document.getElementById('insImgAlt').value.trim();
  var cap = document.getElementById('insImgCaption').value.trim();
  inspectedImg.setAttribute('alt', alt);
  if(alt) inspectedImg.setAttribute('title', alt);
  else inspectedImg.removeAttribute('title');
  var fig = inspectedFig;
  if(!fig){
    fig = document.createElement('figure');
    inspectedImg.parentNode.insertBefore(fig, inspectedImg);
    fig.appendChild(inspectedImg);
    inspectedFig = fig;
  }
  fig.classList.remove('mc-fig-sm','mc-fig-md','mc-fig-full','mc-align-left','mc-align-center','mc-align-right');
  fig.classList.add('mc-fig-' + insImgSize, 'mc-align-' + insImgAlign, 'mc-fig-selected');
  var capEl = fig.querySelector('figcaption');
  if(cap){
    if(!capEl){ capEl = document.createElement('figcaption'); fig.appendChild(capEl); }
    capEl.textContent = cap;
  } else if(capEl){
    capEl.parentNode.removeChild(capEl);
  }
  isPostDirty = true;
  scheduleSeoCheck();
  var msg = document.getElementById('postMsg');
  msg.style.color = '#15803d';
  msg.textContent = 'Đã cập nhật thông tin ảnh (Alt, chú thích, kích thước, căn lề).';
}
function setInspectedImgAsCover(){
  if(!inspectedImg) return;
  var src = inspectedImg.getAttribute('src') || '';
  if(!src) return;
  document.getElementById('coverUrl').value = src;
  document.getElementById('coverAlt').value = document.getElementById('insImgAlt').value.trim() || inspectedImg.getAttribute('alt') || document.getElementById('focusKeyword').value.trim() || document.getElementById('title').value.trim();
  updateCoverPreview();
  isPostDirty = true;
  scheduleSeoCheck();
  var msg = document.getElementById('postMsg');
  msg.style.color = '#15803d';
  msg.textContent = 'Đã đặt ảnh này làm Ảnh đại diện (Featured Image).';
}
function triggerReplaceInspectedImg(){
  if(!inspectedImg) return;
  document.getElementById('replaceImgInput').click();
}
document.getElementById('replaceImgInput').addEventListener('change', async function(e){
  var file = e.target.files && e.target.files[0];
  e.target.value = '';
  if(!file || !inspectedImg) return;
  var msg = document.getElementById('postMsg');
  msg.style.color = '#1e40af'; msg.textContent = 'Đang nén WebP và đổi ảnh...';
  try {
    var d = await uploadImageBlobAndGetUrl(file, 1200, 0.82);
    inspectedImg.setAttribute('src', d.url);
    isPostDirty = true;
    scheduleSeoCheck();
    msg.style.color = '#15803d'; msg.textContent = 'Đã đổi ảnh thành công: ' + d.url;
  } catch (err) {
    msg.style.color = '#b91c1c'; msg.textContent = err && err.message ? err.message : 'Lỗi đổi ảnh.';
  }
});
function moveInspectedImg(dir){
  var target = inspectedFig || inspectedImg;
  if(!target || !target.parentNode) return;
  var parent = target.parentNode;
  if(dir < 0 && target.previousElementSibling){
    parent.insertBefore(target, target.previousElementSibling);
  } else if(dir > 0 && target.nextElementSibling){
    parent.insertBefore(target.nextElementSibling, target);
  }
  isPostDirty = true;
  scheduleSeoCheck();
}
async function deleteInspectedImg(){
  var target = inspectedFig || inspectedImg;
  if(!target) return;
  if(!(await mcConfirm('Xóa ảnh khỏi bài', 'Bạn có chắc muốn xóa ảnh này khỏi nội dung bài viết?', 'Xóa ảnh', true))) return;
  if(target.parentNode) target.parentNode.removeChild(target);
  closeImgInspector();
  isPostDirty = true;
  scheduleSeoCheck();
  mcToast('Đã xóa ảnh khỏi bài viết.', 'success');
}

// ---- Inline Link Inspector ----
function openLinkInspectorFor(aEl){
  closeImgInspector();
  inspectedLinkEl = aEl;
  var href = aEl.getAttribute('href') || '';
  document.getElementById('insLinkText').value = aEl.textContent || '';
  document.getElementById('insLinkUrl').value = href;
  document.getElementById('insLinkBlank').checked = aEl.getAttribute('target') === '_blank';
  document.getElementById('insLinkOpen').href = href || '#';
  document.getElementById('linkInspector').classList.add('open');
}
function closeLinkInspector(){
  inspectedLinkEl = null;
  var panel = document.getElementById('linkInspector');
  if(panel) panel.classList.remove('open');
}
function applyLinkInspector(){
  if(!inspectedLinkEl) return;
  var url = normalizeEditorLinkUrl(document.getElementById('insLinkUrl').value);
  if(!url){ mcToast('Đường dẫn không hợp lệ (chỉ hỗ trợ http://, https://, /..., mailto:, tel:).', 'error'); return; }
  var text = document.getElementById('insLinkText').value.trim();
  inspectedLinkEl.setAttribute('href', url);
  if(text) inspectedLinkEl.textContent = text;
  if(document.getElementById('insLinkBlank').checked){
    inspectedLinkEl.setAttribute('target', '_blank');
    inspectedLinkEl.setAttribute('rel', 'noopener noreferrer');
  } else {
    inspectedLinkEl.removeAttribute('target');
    inspectedLinkEl.removeAttribute('rel');
  }
  document.getElementById('insLinkOpen').href = url;
  isPostDirty = true;
  scheduleSeoCheck();
  closeLinkInspector();
}
function unlinkInspectedLink(){
  if(!inspectedLinkEl || !inspectedLinkEl.parentNode) return;
  var parent = inspectedLinkEl.parentNode;
  while(inspectedLinkEl.firstChild) parent.insertBefore(inspectedLinkEl.firstChild, inspectedLinkEl);
  parent.removeChild(inspectedLinkEl);
  parent.normalize();
  isPostDirty = true;
  scheduleSeoCheck();
  closeLinkInspector();
}

document.getElementById('editor').addEventListener('click', function(e){
  var img = e.target.closest('img');
  if(img && this.contains(img)){
    e.preventDefault();
    openImgInspectorFor(img);
    return;
  }
  var a = e.target.closest('a');
  if(a && this.contains(a)){
    e.preventDefault();
    openLinkInspectorFor(a);
    return;
  }
  closeImgInspector();
  closeLinkInspector();
});

// ---- Inline Sidebar Media Library (Kho ảnh nhanh) ----
function syncMpExtLinks(){
  var q = (document.getElementById('mpQuery').value || document.getElementById('focusKeyword').value || 'dog cat pet care').trim();
  var enc = encodeURIComponent(q);
  var slug = q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet-care';
  var gf = document.getElementById('mpExtGFree');
  var ga = document.getElementById('mpExtGAll');
  var px = document.getElementById('mpExtPexels');
  var un = document.getElementById('mpExtUnsplash');
  if(gf) gf.href = 'https://www.google.com/search?tbm=isch&tbs=sur:cl&q=' + enc;
  if(ga) ga.href = 'https://www.google.com/search?tbm=isch&q=' + enc;
  if(px) px.href = 'https://www.pexels.com/search/' + enc + '/';
  if(un) un.href = 'https://unsplash.com/s/photos/' + encodeURIComponent(slug);
}
function switchMediaTab(tab){
  mpActiveTab = tab;
  document.getElementById('mpTabFree').classList.toggle('active', tab === 'free');
  document.getElementById('mpTabUploaded').classList.toggle('active', tab === 'uploaded');
  document.getElementById('mpTabProd').classList.toggle('active', tab === 'prod');
  document.getElementById('mpSearchWrap').style.display = tab === 'uploaded' ? 'none' : 'block';
  if(tab === 'uploaded') loadUploadedMediaPanel();
  else if(tab === 'prod') loadProductMediaPanel();
  else {
    var st = document.getElementById('mpStatus');
    if(!document.getElementById('mpGrid').children.length) st.textContent = 'Nhập từ khóa tiếng Anh (vd: cat litter) rồi bấm Tìm.';
  }
}
function renderMpCard(previewUrl, labelText, targetUrl, needImport, mediaKey, canDelete){
  var card = document.createElement('div'); card.className = 'mp-card';
  var img = document.createElement('img'); img.src = previewUrl; img.alt = labelText || ''; img.loading = 'lazy';
  var cap = document.createElement('div'); cap.className = 'mp-cap'; cap.textContent = labelText || 'Ảnh';
  var acts = document.createElement('div'); acts.className = 'mp-acts';
  var bCov = document.createElement('button'); bCov.type = 'button'; bCov.textContent = 'Bìa';
  bCov.onclick = async function(){
    var finalUrl = targetUrl;
    if(needImport){
      bCov.disabled = true; bCov.textContent = '...';
      finalUrl = await importPexelsToMedia(targetUrl);
      bCov.disabled = false; bCov.textContent = 'Bìa';
      if(!finalUrl){ document.getElementById('mpStatus').textContent = 'Không lưu được ảnh này — thử ảnh khác nhé.'; return; }
    }
    var alt = document.getElementById('focusKeyword').value.trim() || labelText || document.getElementById('title').value.trim();
    document.getElementById('coverUrl').value = finalUrl;
    document.getElementById('coverAlt').value = alt;
    updateCoverPreview();
    isPostDirty = true;
    scheduleSeoCheck();
    document.querySelectorAll('.mp-acts button.is-cover').forEach(function(b){ b.classList.remove('is-cover'); });
    bCov.classList.add('is-cover');
    document.getElementById('mpStatus').textContent = 'Đã đặt làm Ảnh đại diện!';
  };
  var bIns = document.createElement('button'); bIns.type = 'button'; bIns.textContent = '+ Chèn';
  bIns.onclick = async function(){
    if(htmlSourceMode){ mcToast('Hãy thoát chế độ HTML (</>) trước khi chèn ảnh nhanh.', 'warn'); return; }
    var finalUrl = targetUrl;
    if(needImport){
      bIns.disabled = true; bIns.textContent = '...';
      finalUrl = await importPexelsToMedia(targetUrl);
      bIns.disabled = false; bIns.textContent = '+ Chèn';
      if(!finalUrl){ document.getElementById('mpStatus').textContent = 'Không lưu được ảnh này — thử ảnh khác nhé.'; return; }
    }
    var alt = document.getElementById('focusKeyword').value.trim() || labelText || 'MasterCare For Pet';
    saveEditorSelection();
    insertFigureAtCursor(finalUrl, alt, labelText || alt, 'md', 'center', true);
    bIns.classList.add('is-ins');
    document.getElementById('mpStatus').textContent = 'Đã chèn ảnh vào bài! Sửa Alt/chú thích ngay khung bên dưới bài.';
  };
  acts.append(bCov, bIns);
  if(mediaKey && canDelete){
    var bDel = document.createElement('button');
    bDel.type = 'button';
    bDel.textContent = 'Xóa';
    bDel.style.cssText = 'flex:0 0 auto;padding:3px 6px;color:#b91c1c;border-color:#fecaca;background:#fef2f2;';
    bDel.title = 'Xóa vĩnh viễn ảnh đã tải lên';
    bDel.onclick = async function(){
      var ok = await mcConfirm('Xóa ảnh đã tải lên', 'Xóa vĩnh viễn ảnh "' + (labelText || mediaKey) + '" khỏi máy chủ? (Hệ thống sẽ chặn nếu ảnh đang dùng trong bài viết hoặc sản phẩm.)', 'Xóa ảnh', true);
      if(!ok) return;
      bDel.disabled = true; bDel.textContent = '...';
      try {
        var r = await fetch('/api/media/' + mediaKey, { method: 'DELETE' });
        var d = await r.json().catch(function(){ return {}; });
        if(!r.ok){
          mcToast(d.error || 'Không xóa được ảnh (HTTP ' + r.status + ').', 'error');
          bDel.disabled = false; bDel.textContent = 'Xóa';
          return;
        }
        if(document.getElementById('coverUrl').value.trim() === targetUrl){
          clearCoverImg();
        }
        mcToast('Đã xóa ảnh khỏi máy chủ.', 'success');
        loadUploadedMediaPanel();
      } catch (e) {
        mcToast('Lỗi kết nối khi xóa ảnh.', 'error');
        bDel.disabled = false; bDel.textContent = 'Xóa';
      }
    };
    acts.appendChild(bDel);
  }
  card.append(img, cap, acts);
  return card;
}
async function searchMediaPanel(){
  if(mpActiveTab === 'prod'){ loadProductMediaPanel(); return; }
  var q = (document.getElementById('mpQuery').value || document.getElementById('focusKeyword').value || 'cute dog cat pet care').trim();
  syncMpExtLinks();
  var st = document.getElementById('mpStatus');
  var grid = document.getElementById('mpGrid');
  grid.innerHTML = '';
  st.textContent = 'Đang tìm ảnh miễn phí cho "' + q + '"...';
  try {
    var r = await fetch('/api/ai/search-images', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ query: q })
    });
    var d = await r.json().catch(function(){ return {}; });
    if(!r.ok || !d.ok){ st.textContent = d.error || 'Lỗi tìm ảnh.'; return; }
    var imgs = d.images || [];
    var src = d.source === 'pexels' ? 'Pexels' : 'Openverse (0 key)';
    st.textContent = imgs.length ? ('Tìm thấy ' + imgs.length + ' ảnh ' + src + ':') : 'Không thấy ảnh phù hợp, thử từ khóa tiếng Anh khác.';
    imgs.forEach(function(im){ grid.appendChild(renderMpCard(im.thumb_url, im.alt, im.download_url, true)); });
  } catch (e) { st.textContent = 'Lỗi kết nối tìm ảnh.'; }
}
async function loadUploadedMediaPanel(){
  var st = document.getElementById('mpStatus');
  var grid = document.getElementById('mpGrid');
  grid.innerHTML = '';
  st.textContent = 'Đang tải danh sách ảnh đã upload...';
  try {
    var r = await fetch('/api/media');
    var items = await r.json().catch(function(){ return []; });
    if(!r.ok || !Array.isArray(items)){ st.textContent = 'Không tải được ảnh đã upload.'; return; }
    st.textContent = items.length ? ('Có ' + items.length + ' ảnh gần đây trên máy chủ:') : 'Chưa có ảnh nào được tải lên. Kéo thả ảnh vào ô phía trên nhé!';
    items.forEach(function(it){
      var label = String(it.key || '').split('/').pop() || 'Ảnh đã tải';
      grid.appendChild(renderMpCard(it.url, label, it.url, false, it.key, it.can_delete !== false));
    });
  } catch (e) { st.textContent = 'Lỗi kết nối /api/media.'; }
}
async function loadProductMediaPanel(){
  var st = document.getElementById('mpStatus');
  var grid = document.getElementById('mpGrid');
  grid.innerHTML = '';
  st.textContent = 'Đang lấy ảnh sản phẩm MasterCare...';
  try {
    var q = (document.getElementById('mpQuery').value || document.getElementById('focusKeyword').value || document.getElementById('title').value || '').trim();
    var r = await fetch('/api/ai/match-links', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ query: q, category: document.getElementById('category').value || '' })
    });
    var d = await r.json().catch(function(){ return {}; });
    var prods = (d.products || []).filter(function(p){ return p.image_url; });
    st.textContent = prods.length ? ('Gợi ý ' + prods.length + ' ảnh sản phẩm liên quan:') : 'Không thấy ảnh SP phù hợp.';
    prods.forEach(function(p){
      var u = p.image_url.startsWith('http') || p.image_url.startsWith('/') ? p.image_url : '/' + p.image_url;
      grid.appendChild(renderMpCard(u, p.title, u, false));
    });
  } catch (e) { st.textContent = 'Lỗi tải ảnh sản phẩm.'; }
}
async function handleMediaPanelFiles(files){
  var list = Array.prototype.slice.call(files || []);
  if(!list.length) return;
  var st = document.getElementById('mpStatus');
  for(var i = 0; i < list.length; i++){
    var f = list[i];
    if(!f.type || f.type.indexOf('image/') !== 0) continue;
    st.textContent = 'Đang nén WebP & tải lên (' + (i + 1) + '/' + list.length + ')...';
    try {
      var d = await uploadImageBlobAndGetUrl(f, 1200, 0.82);
      st.textContent = 'Đã tải lên: ' + d.url;
    } catch (err) {
      st.textContent = err && err.message ? err.message : 'Lỗi tải ảnh.';
    }
  }
  switchMediaTab('uploaded');
}
document.getElementById('mpFileInput').addEventListener('change', function(e){
  handleMediaPanelFiles(e.target.files);
  e.target.value = '';
});
var mpDrop = document.getElementById('mpDropZone');
if(mpDrop){
  mpDrop.addEventListener('dragover', function(e){ e.preventDefault(); mpDrop.classList.add('dragover'); });
  mpDrop.addEventListener('dragleave', function(){ mpDrop.classList.remove('dragover'); });
  mpDrop.addEventListener('drop', function(e){
    e.preventDefault(); mpDrop.classList.remove('dragover');
    if(e.dataTransfer && e.dataTransfer.files) handleMediaPanelFiles(e.dataTransfer.files);
  });
}

// ---- Local Draft Auto-save (localStorage) ----
function scheduleLocalDraftSave(){
  if(localDraftTimer) clearTimeout(localDraftTimer);
  localDraftTimer = setTimeout(saveLocalDraftNow, 1500);
}
function saveLocalDraftNow(){
  if(editingId) return; // Don't overwrite new-post draft while editing existing DB post
  var title = document.getElementById('title').value.trim();
  var html = getCleanEditorHtml();
  if(!title && !stripHtmlToText(html)) return;
  try {
    var now = new Date();
    var hhmm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    var payload = {
      title: document.getElementById('title').value,
      slug: document.getElementById('slug').value,
      category: document.getElementById('category').value,
      focus_keyword: document.getElementById('focusKeyword').value,
      seo_title: document.getElementById('seoTitle').value,
      meta_description: document.getElementById('metaDesc').value,
      cover_image_url: document.getElementById('coverUrl').value,
      cover_image_alt: document.getElementById('coverAlt').value,
      content_html: html,
      saved_at: hhmm
    };
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(payload));
    var st = document.getElementById('localDraftStatus');
    if(st) st.textContent = 'Đã tự lưu nháp máy lúc ' + hhmm;
  } catch (e) {}
}
function clearLocalDraft(){
  try { localStorage.removeItem(LOCAL_DRAFT_KEY); } catch (e) {}
  var st = document.getElementById('localDraftStatus');
  if(st) st.textContent = '';
  var rb = document.getElementById('draftRestoreBanner');
  if(rb) rb.style.display = 'none';
}
function checkLocalDraftRestore(){
  try {
    var raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    if(!raw) return;
    var d = JSON.parse(raw);
    if(!d || (!d.title && !d.content_html)) return;
    var rb = document.getElementById('draftRestoreBanner');
    if(!rb) return;
    rb.innerHTML = '';
    var txt = document.createElement('span');
    txt.textContent = 'Tìm thấy bản nháp chưa đăng lưu tạm trên máy lúc ' + (d.saved_at || '--:--') + ': "' + String(d.title || 'Chưa tiêu đề').slice(0, 50) + '"';
    var acts = document.createElement('span');
    acts.style.cssText = 'display:flex;gap:6px;';
    var bRes = document.createElement('button');
    bRes.type = 'button'; bRes.className = 'btn btn-primary'; bRes.style.cssText = 'padding:4px 10px;font-size:11.5px;';
    bRes.textContent = 'Khôi phục';
    bRes.onclick = function(){
      document.getElementById('title').value = d.title || '';
      document.getElementById('slug').value = d.slug || '';
      slugManuallyEdited = Boolean(d.slug);
      document.getElementById('focusKeyword').value = d.focus_keyword || '';
      document.getElementById('seoTitle').value = d.seo_title || '';
      document.getElementById('metaDesc').value = d.meta_description || '';
      document.getElementById('coverUrl').value = d.cover_image_url || '';
      document.getElementById('coverAlt').value = d.cover_image_alt || '';
      if(d.category){ ensureSelectOption(document.getElementById('category'), d.category, d.category); document.getElementById('category').value = d.category; }
      document.getElementById('editor').innerHTML = d.content_html || '';
      updateCoverPreview();
      isPostDirty = true;
      rb.style.display = 'none';
      runLiveSeoCheck();
    };
    var bDel = document.createElement('button');
    bDel.type = 'button'; bDel.className = 'btn btn-outline'; bDel.style.cssText = 'padding:4px 9px;font-size:11.5px;';
    bDel.textContent = 'Bỏ bản nháp';
    bDel.onclick = clearLocalDraft;
    acts.append(bRes, bDel);
    rb.append(txt, acts);
    rb.style.display = 'flex';
  } catch (e) {}
}
checkLocalDraftRestore();
</script>
</body></html>`;
}

function postPage(post, origin, isPreview = false, postCatHubMap = null) {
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
    permalink: postPublicPath(post.slug),
    meta_description: post.meta_description,
    focus_keyword: post.focus_keyword,
    content_html: safeBody,
    cover_image_url: post.cover_image_url,
    cover_image_alt: post.cover_image_alt,
  });
  const metaDesc = seoEval.effective_excerpt || post.title;
  const safeMetaDesc = escapeHtml(metaDesc);
  const coverUrl = normalizeSafeCoverUrl(post.cover_image_url) || "";
  const absCover = coverUrl
    ? (coverUrl.startsWith("http") ? coverUrl : `${origin}${coverUrl}`)
    : `${origin}/assets/images/banner-website-2.jpg`;
  const safeOgImg = escapeHtml(absCover);
  const coverAlt = escapeHtml((post.cover_image_alt || "").trim() || post.title);

  const defaultHubMap = {
    "Kiến thức về thú cưng": "/kien-thuc-ve-thu-cung.html",
    "Bí quyết chăm sóc": "/bi-quyet-cham-soc.html",
  };
  const catHubMap = postCatHubMap || defaultHubMap;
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
    <a href="${escapeHtml(catHref)}">${safeCat}</a>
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

const DEFAULT_PRODUCT_CAT_ROWS = [
  { id: null, type: "product", slug: "sua-tam-nuoc-hoa", name: "Sữa tắm & Nước hoa", icon: "🧴", sort_order: 1, status: "active" },
  { id: null, type: "product", slug: "ve-ran-tai-mat", name: "Ve rận & Tai Mắt", icon: "🛡️", sort_order: 2, status: "active" },
  { id: null, type: "product", slug: "hat-dinh-duong", name: "Hạt & Dinh dưỡng", icon: "🥣", sort_order: 3, status: "active" },
  { id: null, type: "product", slug: "banh-thuong-say-kho", name: "Bánh thưởng & Sấy khô", icon: "🥩", sort_order: 4, status: "active" },
  { id: null, type: "product", slug: "phu-kien", name: "Phụ kiện", icon: "🐾", sort_order: 5, status: "active" },
];

const DEFAULT_POST_CAT_ROWS = [
  { id: null, type: "post", slug: "tin-tuc", name: "Tin tức", icon: "", sort_order: 1, status: "active" },
  { id: null, type: "post", slug: "kien-thuc-ve-thu-cung", name: "Kiến thức về thú cưng", icon: "", sort_order: 2, status: "active" },
  { id: null, type: "post", slug: "bi-quyet-cham-soc", name: "Bí quyết chăm sóc", icon: "", sort_order: 3, status: "active" },
];

async function loadCategoriesFromDb(env, type = null, includeHidden = false) {
  try {
    const whereParts = [];
    const binds = [];
    if (type === "product" || type === "post") {
      whereParts.push("type = ?");
      binds.push(type);
    }
    if (!includeHidden) whereParts.push("status = 'active'");
    const whereSql = whereParts.length ? "WHERE " + whereParts.join(" AND ") : "";
    const stmt = env.DB.prepare(
      `SELECT id, type, slug, name, icon, sort_order, status, created_at, updated_at
       FROM categories ${whereSql} ORDER BY type ASC, sort_order ASC, id ASC`
    );
    const res = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
    const rows = res.results || [];
    if (rows.length > 0) return rows;
  } catch (_) {}
  const defaults = type === "product"
    ? DEFAULT_PRODUCT_CAT_ROWS
    : type === "post"
      ? DEFAULT_POST_CAT_ROWS
      : DEFAULT_PRODUCT_CAT_ROWS.concat(DEFAULT_POST_CAT_ROWS);
  return defaults.slice();
}

async function getProductCatMap(env) {
  const map = { ...PRODUCT_CATEGORIES };
  const rows = await loadCategoriesFromDb(env, "product", true);
  for (const r of rows) {
    if (r.slug && r.name) map[r.slug] = r.name;
  }
  return map;
}

async function getPostCatHubMap(env) {
  const map = {
    "Tin tức": "/tin-tuc.html",
    "Kiến thức về thú cưng": "/kien-thuc-ve-thu-cung.html",
    "Bí quyết chăm sóc": "/bi-quyet-cham-soc.html",
  };
  const rows = await loadCategoriesFromDb(env, "post", true);
  for (const r of rows) {
    if (r.name && !map[r.name]) {
      map[r.name] = `/tin-tuc.html?cat=${encodeURIComponent(r.slug)}`;
    }
  }
  return map;
}

const JSON_MUTATION_PATHS = new Set([
  "/api/login",
  "/api/posts",
  "/api/products",
  "/api/categories",
  "/api/upload",
  "/api/ai/extract-url",
  "/api/ai/match-links",
  "/api/ai/build-prompt",
  "/api/ai/parse-json",
  "/api/ai/generate",
  "/api/ai/search-images",
  "/api/ai/import-image",
  "/api/users",
  "/api/change-password",
  "/api/me/gemini-key",
  "/api/me/gemini-key/test",
  "/api/me/gemini-key/test-models",
  "/api/leads",
  "/api/track",
]);

function requiresJsonContentType(path, method) {
  if (method !== "POST" && method !== "PUT") return false;
  if (JSON_MUTATION_PATHS.has(path)) return true;
  if (/^\/api\/(?:posts|products|categories|users)\/\d+$/.test(path)) return true;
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
      const catHubMap = await getPostCatHubMap(env);
      return new Response(postPage(post, url.origin, true, catHubMap), {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    // ---- API: Posts CRUD ----
    if (path === "/api/posts/counts" && req.method === "GET") {
      const catRows = await env.DB.prepare(
        "SELECT category, COUNT(*) as cnt FROM posts WHERE status = 'published' GROUP BY category"
      ).all();
      const byCategory = {};
      let total = 0;
      for (const r of catRows.results || []) {
        const key = String(r.category || "").trim() || "Tin tức";
        const cnt = Number(r.cnt || 0);
        byCategory[key] = (byCategory[key] || 0) + cnt;
        total += cnt;
      }
      let productsCount = 0;
      try {
        const prodRow = await env.DB.prepare(
          "SELECT COUNT(*) as cnt FROM products WHERE status = 'active'"
        ).first();
        productsCount = Number(prodRow?.cnt || 0);
      } catch (_e) {}
      return json({ total, by_category: byCategory, products: productsCount });
    }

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
                          substr(p.content_html, 1, 1500) as content_preview,
                          p.created_at, p.updated_at, COALESCE(u.display_name, 'MasterCare For Pet') as author_name
                   FROM posts p LEFT JOIN users u ON u.id = p.author_id
                   ${whereSql}
                   ORDER BY p.created_at DESC, p.id DESC LIMIT 200`;
      const stmt = env.DB.prepare(sql);
      const rows = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
      const cleaned = (rows.results || []).map((r) => ({
        ...r,
        content_preview: buildCleanContentPreview(r.content_preview),
      }));
      return json(cleaned);
    }

    if (path === "/api/posts" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const title = String(body.title || "").trim().slice(0, 200);
      const content_html = sanitizeHtml(body.content_html || "");
      const requestedCategory = String(body.category || "Tin tức").trim().slice(0, 80);
      const postCats = await loadCategoriesFromDb(env, "post", true);
      const validCat = postCats.find((c) => c.name === requestedCategory);
      if (!validCat) return json({ error: "Chuyên mục bài viết không hợp lệ" }, 400);
      const category = validCat.name;
      const status = body.status === "draft" ? "draft" : "published";
      const focus_keyword = String(body.focus_keyword || "").trim().slice(0, 120);
      const seo_title = String(body.seo_title || "").trim().slice(0, 120);
      const meta_description = String(body.meta_description || "").trim().slice(0, 300);
      const cover_image_url = normalizeSafeCoverUrl(body.cover_image_url);
      const cover_image_alt = String(body.cover_image_alt || "").trim().slice(0, 180);
      if (!title) return json({ error: "Thiếu tiêu đề bài viết" }, 400);
      if (status === "published" && !stripHtmlToText(content_html)) {
        return json({ error: "Vui lòng nhập nội dung bài viết trước khi đăng công khai (hoặc bấm Lưu nháp)." }, 400);
      }
      let slug = slugifyVi(body.slug || title);
      const exists = await env.DB.prepare("SELECT id FROM posts WHERE slug = ?").bind(slug).first();
      if (exists) slug = slug + "-" + Date.now().toString(36);
      const seoEval = analyzePostSeo({
        title,
        slug,
        permalink: postPublicPath(slug),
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
      const post = await env.DB.prepare("SELECT author_id, slug, status, category FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.status !== "published" && post.author_id !== user.id) {
        return json({ error: "Khong co quyen" }, 403);
      }
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const title = String(body.title || "").trim().slice(0, 200);
      const content_html = sanitizeHtml(body.content_html || "");
      const requestedCategory = String(body.category || post.category || "Tin tức").trim().slice(0, 80);
      const postCats = await loadCategoriesFromDb(env, "post", true);
      const validCat = postCats.find((c) => c.name === requestedCategory);
      const category = validCat ? validCat.name : requestedCategory === post.category ? post.category : null;
      if (!category) return json({ error: "Chuyên mục bài viết không hợp lệ" }, 400);
      const nextStatus = body.status === "draft" ? "draft" : body.status === "published" ? "published" : post.status || "published";
      const focus_keyword = String(body.focus_keyword || "").trim().slice(0, 120);
      const seo_title = String(body.seo_title || "").trim().slice(0, 120);
      const meta_description = String(body.meta_description || "").trim().slice(0, 300);
      const cover_image_url = normalizeSafeCoverUrl(body.cover_image_url);
      const cover_image_alt = String(body.cover_image_alt || "").trim().slice(0, 180);
      if (!title) return json({ error: "Thiếu tiêu đề bài viết" }, 400);
      if (nextStatus === "published" && !stripHtmlToText(content_html)) {
        return json({ error: "Vui lòng nhập nội dung bài viết trước khi đăng công khai (hoặc bấm Lưu nháp)." }, 400);
      }
      let nextSlug = post.slug;
      const requestedSlug = String(body.slug || "").trim();
      if (requestedSlug) {
        const cleanSlug = slugifyVi(requestedSlug);
        if (cleanSlug !== post.slug) {
          if (LEGACY_POST_SLUG_SET.has(post.slug)) {
            if (user.role !== "admin") {
              return json({ error: "Không được đổi slug của bài viết cũ (/posts/*.html) để bảo vệ SEO." }, 403);
            }
            if (body.unlock_legacy_slug !== true) {
              return json({ error: "Slug bài viết cũ đang được khóa để bảo vệ SEO. Admin cần bấm Mở khóa slug trước khi đổi." }, 400);
            }
          }
          const dup = await env.DB.prepare("SELECT id FROM posts WHERE slug = ? AND id != ?").bind(cleanSlug, postId).first();
          nextSlug = dup ? cleanSlug + "-" + Date.now().toString(36) : cleanSlug;
        }
      }
      const seoEval = analyzePostSeo({
        title,
        slug: nextSlug,
        permalink: postPublicPath(nextSlug),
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
      const post = await env.DB.prepare(
        `SELECT author_id, slug, status, title, content_html, focus_keyword, seo_title, meta_description, cover_image_url, cover_image_alt
         FROM posts WHERE id = ?`
      )
        .bind(postId)
        .first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.author_id !== user.id) return json({ error: "Khong co quyen" }, 403);
      const safeContent = sanitizeHtml(post.content_html || "");
      if (!stripHtmlToText(safeContent)) {
        return json({ error: "Bài viết chưa có nội dung. Hãy bấm Sửa và thêm nội dung trước khi xuất bản." }, 400);
      }
      const seoEval = analyzePostSeo({
        title: post.title,
        slug: post.slug,
        permalink: postPublicPath(post.slug),
        seo_title: post.seo_title,
        meta_description: post.meta_description,
        focus_keyword: post.focus_keyword,
        content_html: safeContent,
        cover_image_url: post.cover_image_url,
        cover_image_alt: post.cover_image_alt,
      });
      await env.DB.prepare(
        "UPDATE posts SET status = 'published', seo_score = ?, readability_status = ?, updated_at = datetime('now') WHERE id = ?"
      )
        .bind(seoEval.seo_score, seoEval.readability_status, postId)
        .run();
      return json({
        ok: true,
        id: postId,
        slug: post.slug,
        status: "published",
        seo_score: seoEval.seo_score,
        readability_status: seoEval.readability_status,
      });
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

    // ---- API: Per-user Google Gemini API key (AES-GCM encrypted in D1) ----
    if (path === "/api/me/gemini-key" && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const row = await env.DB.prepare(
        "SELECT gemini_api_key_enc, gemini_key_mask, gemini_model, gemini_key_updated_at FROM users WHERE id = ?"
      ).bind(user.id).first();
      const hasKey = Boolean(row && row.gemini_api_key_enc);
      const savedModel = String((row && row.gemini_model) || "").trim();
      const effectiveModel = savedModel || String(env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
      return json({
        ok: true,
        has_key: hasKey,
        key_mask: hasKey ? String(row.gemini_key_mask || "***") : "",
        model: savedModel,
        effective_model: effectiveModel,
        updated_at: hasKey ? (row.gemini_key_updated_at || "") : "",
        secret_configured: Boolean(String(env.USER_KEY_SECRET || "").trim()),
        server_gemini_ready: Boolean(String(env.GEMINI_API_KEY || "").trim()),
        allowed_models: GEMINI_MODEL_OPTIONS,
      });
    }

    if (path === "/api/me/gemini-key" && req.method === "PUT") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const rawKey = typeof body.api_key === "string" ? body.api_key.trim() : "";
      const rawModel = typeof body.model === "string" ? body.model.trim() : "";
      const model = rawModel || String(env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
      if (!isValidGeminiModelId(model)) {
        return json({ error: "Tên model Gemini không hợp lệ." }, 400);
      }
      const existing = await env.DB.prepare(
        "SELECT gemini_api_key_enc, gemini_key_mask FROM users WHERE id = ?"
      ).bind(user.id).first();
      if (rawKey) {
        if (rawKey.length < 10 || rawKey.length > 256 || /\s/.test(rawKey)) {
          return json({ error: "Google API Key không hợp lệ (10–256 ký tự, không chứa khoảng trắng)." }, 400);
        }
        const secret = String(env.USER_KEY_SECRET || "").trim();
        if (!secret) {
          return json({ error: "Server chưa cấu hình khóa mã hóa USER_KEY_SECRET. Hãy nhờ Admin đặt Worker Secret trước khi lưu key." }, 500);
        }
        const enc = await encryptSecretValue(rawKey, secret);
        const mask = maskApiKey(rawKey);
        await env.DB.prepare(
          "UPDATE users SET gemini_api_key_enc = ?, gemini_key_mask = ?, gemini_model = ?, gemini_key_updated_at = datetime('now') WHERE id = ?"
        ).bind(enc, mask, model, user.id).run();
        return json({ ok: true, has_key: true, key_mask: mask, model, effective_model: model });
      }
      if (!existing || !existing.gemini_api_key_enc) {
        return json({ error: "Vui lòng nhập Google Gemini API Key (bắt đầu bằng AIza...) để lưu." }, 400);
      }
      await env.DB.prepare("UPDATE users SET gemini_model = ? WHERE id = ?").bind(model, user.id).run();
      return json({
        ok: true,
        has_key: true,
        key_mask: String(existing.gemini_key_mask || "***"),
        model,
        effective_model: model,
      });
    }

    if (path === "/api/me/gemini-key" && req.method === "DELETE") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      await env.DB.prepare(
        "UPDATE users SET gemini_api_key_enc = NULL, gemini_key_mask = '', gemini_model = '', gemini_key_updated_at = NULL WHERE id = ?"
      ).bind(user.id).run();
      return json({ ok: true });
    }

    async function resolveGeminiKeyForTest(env, user, rawInputKey) {
      if (rawInputKey && (rawInputKey.length < 10 || rawInputKey.length > 256 || /\s/.test(rawInputKey))) {
        return { error: "Google API Key không hợp lệ (10–256 ký tự, không chứa khoảng trắng).", status: 400 };
      }
      const row = await env.DB.prepare(
        "SELECT gemini_api_key_enc, gemini_model FROM users WHERE id = ?"
      ).bind(user.id).first();
      if (rawInputKey) return { key: rawInputKey, source: "input", row };
      if (row && row.gemini_api_key_enc) {
        const secret = String(env.USER_KEY_SECRET || "").trim();
        if (!secret) {
          return { error: "Server chưa cấu hình khóa mã hóa USER_KEY_SECRET.", status: 500 };
        }
        try {
          return { key: await decryptSecretValue(row.gemini_api_key_enc, secret), source: "user", row };
        } catch (_) {
          return { error: "Không giải mã được API Key đã lưu. Vui lòng nhập lại và lưu key mới.", status: 400 };
        }
      }
      if (String(env.GEMINI_API_KEY || "").trim()) {
        return { key: String(env.GEMINI_API_KEY).trim(), source: "server", row };
      }
      return { error: "Chưa có Google API Key để kiểm tra. Hãy dán key vào ô trên trước.", status: 400 };
    }

    if (path === "/api/me/gemini-key/test" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const rawInputKey = typeof body.api_key === "string" ? body.api_key.trim() : "";
      const resolved = await resolveGeminiKeyForTest(env, user, rawInputKey);
      if (resolved.error) return json({ ok: false, error: resolved.error }, resolved.status || 400);
      const requestedModel = typeof body.model === "string" && body.model.trim()
        ? body.model.trim()
        : String((resolved.row && resolved.row.gemini_model) || env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
      try {
        const result = await testGeminiKeyAndModel(resolved.key, requestedModel);
        return json({ ...result, key_source: resolved.source });
      } catch (err) {
        return json({
          ok: false,
          valid: false,
          model: requestedModel,
          key_source: resolved.source,
          status: (err && err.status) || 400,
          model_specs: (err && err.model_specs) || null,
          available_models: (err && Array.isArray(err.available_models)) ? err.available_models : [],
          error: err && err.message ? err.message : "Kiểm tra Google API Key thất bại.",
        }, 400);
      }
    }

    if (path === "/api/me/gemini-key/test-models" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const rawInputKey = typeof body.api_key === "string" ? body.api_key.trim() : "";
      const resolved = await resolveGeminiKeyForTest(env, user, rawInputKey);
      if (resolved.error) return json({ ok: false, error: resolved.error }, resolved.status || 400);
      const modelsParam = Array.isArray(body.models) && body.models.length ? body.models : null;
      try {
        const report = await benchmarkGeminiModels(resolved.key, { models: modelsParam, maxModels: 6 });
        let autoApplied = false;
        if (body.auto_apply && resolved.source === "user" && report.best_model && report.best_model.id) {
          await env.DB.prepare("UPDATE users SET gemini_model = ? WHERE id = ?")
            .bind(report.best_model.id, user.id)
            .run();
          autoApplied = true;
        }
        return json({ ...report, key_source: resolved.source, auto_applied: autoApplied });
      } catch (err) {
        return json({
          ok: false,
          error: err && err.message ? err.message : "Không thể kiểm tra danh sách model Gemini.",
          status: (err && err.status) || 400,
        }, 400);
      }
    }

    // ---- API: Media upload (R2 first, D1 fallback) ----
    if (path === "/api/ai/status" && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const dayKey = new Date().toISOString().slice(0, 10);
      const rl = await checkRateLimit(env, `ai:gen:${user.id}:${dayKey}`, AI_DAILY_GEN_LIMIT);
      const used = Number(rl.count || 0);
      const uRow = await env.DB.prepare(
        "SELECT gemini_api_key_enc, gemini_key_mask, gemini_model FROM users WHERE id = ?"
      ).bind(user.id).first();
      const userHasKey = Boolean(uRow && uRow.gemini_api_key_enc);
      const serverReady = Boolean(String(env.GEMINI_API_KEY || "").trim());
      const effectiveModel = String((uRow && uRow.gemini_model) || env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
      return json({
        gemini_ready: Boolean(userHasKey || serverReady),
        gemini_source: userHasKey ? "user" : (serverReady ? "server" : "none"),
        user_gemini_ready: userHasKey,
        user_gemini_mask: userHasKey ? String(uRow.gemini_key_mask || "***") : "",
        server_gemini_ready: serverReady,
        gemini_model: effectiveModel,
        pexels_ready: Boolean(String(env.PEXELS_API_KEY || "").trim()),
        daily_limit: AI_DAILY_GEN_LIMIT,
        daily_used: used,
        daily_remaining: Math.max(0, AI_DAILY_GEN_LIMIT - used),
      });
    }

    if (path === "/api/ai/extract-url" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body || !body.url) return json({ error: "Vui lòng nhập URL tham khảo" }, 400);
      try {
        const extracted = await fetchAndExtractUrl(String(body.url).trim());
        return json({ ok: true, ...extracted });
      } catch (err) {
        return json({ error: err && err.message ? err.message : "Không đọc được nội dung từ URL" }, 400);
      }
    }

    if (path === "/api/ai/match-links" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const queryText = String(body.query || "").trim().slice(0, 400);
      const category = String(body.category || "").trim().slice(0, 80);
      const matched = await matchInternalLinksFromDb(env, {
        queryText,
        category,
        legacyPostSlugSet: LEGACY_POST_SLUG_SET,
        maxProducts: 4,
        maxPosts: 3,
      });
      return json({ ok: true, ...matched });
    }

    if (path === "/api/ai/build-prompt" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const sourceText = String(body.source_text || "").trim().slice(0, 12000);
      if (!sourceText) return json({ error: "Chưa có nội dung nguồn (hãy đọc URL hoặc dán nội dung thủ công)." }, 400);
      const prompt = buildAiPrompt({
        sourceTitle: String(body.source_title || "").trim().slice(0, 200),
        sourceText,
        category: String(body.category || "Tin tức").trim().slice(0, 80),
        focusKeyword: String(body.focus_keyword || "").trim().slice(0, 120),
        lengthPreset: String(body.length_preset || "standard"),
        links: Array.isArray(body.selected_links) ? body.selected_links.slice(0, 8) : [],
        includeInlineLinks: body.include_inline_links !== false,
        includeRelatedBlock: body.include_related_block !== false,
      });
      return json({ ok: true, prompt });
    }

    if (path === "/api/ai/parse-json" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      try {
        const selectedLinks = Array.isArray(body.selected_links) ? body.selected_links.slice(0, 8) : [];
        const parsed = parseAndSanitizeAiJson(String(body.raw_json || ""), {
          allowedLinks: selectedLinks,
          includeRelatedBlock: body.include_related_block !== false,
        });
        const seoEval = analyzePostSeo({
          title: parsed.title,
          slug: parsed.slug,
          permalink: postPublicPath(parsed.slug),
          seo_title: parsed.seo_title,
          meta_description: parsed.meta_description,
          focus_keyword: parsed.focus_keyword,
          content_html: parsed.content_html,
          cover_image_alt: parsed.cover_image_alt,
        });
        return json({ ok: true, post: parsed, seo_score: seoEval.seo_score, seo_status: seoEval.seo_status });
      } catch (err) {
        return json({ error: err && err.message ? err.message : "JSON không hợp lệ" }, 400);
      }
    }

    if (path === "/api/ai/generate" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const uRow = await env.DB.prepare(
        "SELECT gemini_api_key_enc, gemini_model FROM users WHERE id = ?"
      ).bind(user.id).first();
      let apiKeyToUse = "";
      let usingUserKey = false;
      if (uRow && uRow.gemini_api_key_enc) {
        const secret = String(env.USER_KEY_SECRET || "").trim();
        if (!secret) {
          return json({ error: "Server chưa cấu hình khóa mã hóa USER_KEY_SECRET. Hãy nhờ Admin kiểm tra." }, 500);
        }
        try {
          apiKeyToUse = await decryptSecretValue(uRow.gemini_api_key_enc, secret);
          usingUserKey = true;
        } catch (_) {
          return json({ error: "Không giải mã được Google API Key đã lưu. Hãy vào tab Tài khoản & API Key lưu lại." }, 400);
        }
      } else if (String(env.GEMINI_API_KEY || "").trim()) {
        apiKeyToUse = String(env.GEMINI_API_KEY).trim();
      }
      if (!apiKeyToUse) {
        return json({ error: "Bạn chưa gắn Google API Key. Hãy vào tab Tài khoản & API Key để thêm key của bạn hoặc dùng Prompt Cầu Nối (0 key)." }, 400);
      }
      const modelToUse = String((uRow && uRow.gemini_model) || env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
      const sourceText = String(body.source_text || "").trim().slice(0, 12000);
      if (!sourceText) return json({ error: "Chưa có nội dung nguồn (hãy đọc URL hoặc dán nội dung thủ công)." }, 400);

      const dayKey = new Date().toISOString().slice(0, 10);
      const rlKey = `ai:gen:${user.id}:${dayKey}`;
      let rl = { allowed: true, count: 0 };
      if (!usingUserKey) {
        rl = await checkRateLimit(env, rlKey, AI_DAILY_GEN_LIMIT);
        if (!rl.allowed) {
          return json({ error: `Bạn đã dùng hết ${AI_DAILY_GEN_LIMIT} lượt sinh bài hôm nay. Hãy gắn Google API Key riêng ở tab Tài khoản & API Key hoặc dùng Prompt Cầu Nối (0 key).` }, 429);
        }
      }

      const selectedLinks = Array.isArray(body.selected_links) ? body.selected_links.slice(0, 8) : [];
      const prompt = buildAiPrompt({
        sourceTitle: String(body.source_title || "").trim().slice(0, 200),
        sourceText,
        category: String(body.category || "Tin tức").trim().slice(0, 80),
        focusKeyword: String(body.focus_keyword || "").trim().slice(0, 120),
        lengthPreset: String(body.length_preset || "standard"),
        links: selectedLinks,
        includeInlineLinks: body.include_inline_links !== false,
        includeRelatedBlock: body.include_related_block !== false,
      });

      try {
        const gen = await generatePostWithGemini(env, prompt, apiKeyToUse, modelToUse);
        if (!usingUserKey) await recordRateLimitHit(env, rlKey, 86400);
        const parsed = parseAndSanitizeAiJson(gen.text, {
          allowedLinks: selectedLinks,
          includeRelatedBlock: body.include_related_block !== false,
        });
        const seoEval = analyzePostSeo({
          title: parsed.title,
          slug: parsed.slug,
          permalink: postPublicPath(parsed.slug),
          seo_title: parsed.seo_title,
          meta_description: parsed.meta_description,
          focus_keyword: parsed.focus_keyword,
          content_html: parsed.content_html,
          cover_image_alt: parsed.cover_image_alt,
        });
        const used = usingUserKey ? Number(rl.count || 0) : Number(rl.count || 0) + 1;
        return json({
          ok: true,
          used_user_key: usingUserKey,
          model: gen.model,
          post: parsed,
          seo_score: seoEval.seo_score,
          seo_status: seoEval.seo_status,
          daily_limit: AI_DAILY_GEN_LIMIT,
          daily_used: used,
          daily_remaining: Math.max(0, AI_DAILY_GEN_LIMIT - used),
        });
      } catch (err) {
        return json({ error: err && err.message ? err.message : "Không thể sinh bài viết bằng Gemini API" }, 400);
      }
    }

    if (path === "/api/ai/search-images" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      try {
        const res = await searchPexelsImages(env, String(body.query || "cute dog cat pet care"), 6);
        return json({ ok: true, ...res });
      } catch (err) {
        return json({ error: err && err.message ? err.message : "Lỗi tìm ảnh miễn phí" }, 400);
      }
    }

    if (path === "/api/ai/import-image" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body || !body.url) return json({ error: "Thiếu URL ảnh" }, 400);
      const rawUrl = String(body.url).trim();
      if (!isAllowedPexelsImageUrl(rawUrl)) {
        return json({ error: "Chỉ cho phép tải ảnh tự động từ nguồn ảnh miễn phí đã duyệt (Pexels / Openverse / Wikimedia / Flickr / Unsplash / Pixabay)." }, 400);
      }
      try {
        const { resp } = await fetchWithSsrfGuard(rawUrl, { maxRedirects: 1, timeoutMs: 10000 });
        if (!resp.ok) return json({ error: `Không tải được ảnh (HTTP ${resp.status})` }, 400);
        const buf = await resp.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const detected = detectImageType(bytes);
        if (!detected) return json({ error: "File tải về không phải ảnh hợp lệ" }, 400);
        const maxBytes = env.MEDIA ? 5 * 1024 * 1024 : 1500 * 1024;
        if (bytes.byteLength > maxBytes) {
          return json({ error: `Ảnh Pexels quá lớn (tối đa ${env.MEDIA ? "5MB" : "1.5MB"})` }, 400);
        }
        const ym = new Date().toISOString().slice(0, 7);
        const key = `posts/${ym}/${randomToken(8)}.${detected.ext}`;
        if (env.MEDIA) {
          await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: detected.contentType } });
          return json({ ok: true, url: `/media/${key}`, storage: "r2" });
        }
        const b64 = bytesToBase64(bytes);
        await env.DB.prepare(
          "INSERT INTO media (key, content_type, data, size_bytes, author_id) VALUES (?, ?, ?, ?, ?)"
        )
          .bind(key, detected.contentType, b64, bytes.byteLength, user.id)
          .run();
        return json({ ok: true, url: `/media/${key}`, storage: "d1" });
      } catch (err) {
        return json({ error: err && err.message ? err.message : "Không thể lưu ảnh vào máy chủ" }, 400);
      }
    }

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
      if (bytes.byteLength > maxBytes) {
        return json({ error: `Anh qua lon (toi da ${env.MEDIA ? "5MB" : "1.5MB"})` }, 400);
      }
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

    if (path === "/api/media" && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const items = [];
      if (env.MEDIA && typeof env.MEDIA.list === "function") {
        try {
          const listed = await env.MEDIA.list({ limit: 40 });
          for (const obj of listed.objects || []) {
            items.push({
              key: obj.key,
              url: `/media/${obj.key}`,
              size_bytes: obj.size || 0,
              created_at: obj.uploaded ? new Date(obj.uploaded).toISOString().slice(0, 10) : "",
              storage: "r2",
              can_delete: user.role === "admin",
            });
          }
        } catch (_) {}
      }
      try {
        const res = await env.DB.prepare(
          "SELECT key, content_type, size_bytes, author_id, created_at FROM media ORDER BY created_at DESC LIMIT 40"
        ).all();
        for (const r of res.results || []) {
          if (!items.some((x) => x.key === r.key)) {
            items.push({
              key: r.key,
              url: `/media/${r.key}`,
              content_type: r.content_type || "image/webp",
              size_bytes: r.size_bytes || 0,
              author_id: r.author_id || null,
              created_at: String(r.created_at || "").slice(0, 10),
              storage: "d1",
              can_delete: user.role === "admin" || (r.author_id != null && r.author_id === user.id),
            });
          }
        }
      } catch (_) {}
      return json(items);
    }

    if (path.startsWith("/api/media/") && req.method === "DELETE") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      let key = "";
      try {
        key = decodeURIComponent(path.slice("/api/media/".length));
      } catch (_) {
        return json({ error: "Mã ảnh không hợp lệ" }, 400);
      }
      if (!key || key.includes("..") || !/^[a-zA-Z0-9._\-\/]+$/.test(key)) {
        return json({ error: "Mã ảnh không hợp lệ" }, 400);
      }
      const row = await env.DB.prepare("SELECT key, author_id FROM media WHERE key = ?").bind(key).first();
      const r2Exists = !row && env.MEDIA && typeof env.MEDIA.head === "function" ? Boolean(await env.MEDIA.head(key)) : false;
      if (!row && !r2Exists) {
        return json({ error: "Không tìm thấy ảnh này trên máy chủ" }, 404);
      }
      if (user.role !== "admin") {
        if (!row || row.author_id !== user.id) {
          return json({ error: "Bạn chỉ xóa được ảnh do chính mình tải lên (hoặc nhờ Admin xóa)." }, 403);
        }
      }
      const mediaUrl = `/media/${key}`;
      const likePat = `%${mediaUrl}%`;
      try {
        const usedPost = await env.DB.prepare(
          "SELECT title FROM posts WHERE cover_image_url = ? OR content_html LIKE ? LIMIT 1"
        )
          .bind(mediaUrl, likePat)
          .first();
        if (usedPost) {
          return json({ error: `Không thể xóa vì ảnh đang dùng trong bài viết "${usedPost.title}".` }, 409);
        }
      } catch (_) {}
      try {
        const usedProd = await env.DB.prepare(
          "SELECT title FROM products WHERE image_url = ? OR description_html LIKE ? LIMIT 1"
        )
          .bind(mediaUrl, likePat)
          .first();
        if (usedProd) {
          return json({ error: `Không thể xóa vì ảnh đang dùng trong sản phẩm "${usedProd.title}".` }, 409);
        }
      } catch (_) {}
      if (env.MEDIA && typeof env.MEDIA.delete === "function") {
        try { await env.MEDIA.delete(key); } catch (_) {}
      }
      if (row) {
        await env.DB.prepare("DELETE FROM media WHERE key = ?").bind(key).run();
      }
      return json({ ok: true, key });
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

    // ---- API: Categories CRUD (product & post) ----
    if (path === "/api/categories" && req.method === "GET") {
      const qType = url.searchParams.get("type");
      const type = qType === "product" || qType === "post" ? qType : null;
      const wantHidden = url.searchParams.get("include_hidden") === "1";
      const authedUser = wantHidden ? await getSessionUser(req, env) : null;
      const includeHidden = Boolean(authedUser);
      const rows = await loadCategoriesFromDb(env, type, includeHidden);
      if (authedUser) {
        let prodCounts = {};
        let postCounts = {};
        try {
          const pc = await env.DB.prepare("SELECT category, COUNT(*) as cnt FROM products GROUP BY category").all();
          for (const r of pc.results || []) prodCounts[r.category] = r.cnt;
        } catch (_) {}
        try {
          const bc = await env.DB.prepare("SELECT category, COUNT(*) as cnt FROM posts GROUP BY category").all();
          for (const r of bc.results || []) postCounts[r.category] = r.cnt;
        } catch (_) {}
        for (const r of rows) {
          r.item_count = r.type === "product" ? (prodCounts[r.slug] || 0) : (postCounts[r.name] || 0);
        }
      }
      return json(rows);
    }

    if (path === "/api/categories" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const type = body.type === "product" || body.type === "post" ? body.type : null;
      if (!type) return json({ error: "Loai chuyen muc khong hop le" }, 400);
      const name = String(body.name || "").trim().slice(0, 80);
      if (!name) return json({ error: "Thieu ten chuyen muc" }, 400);
      const slug = slugifyVi(body.slug || name);
      if (!slug) return json({ error: "Slug khong hop le" }, 400);
      const icon = String(body.icon || "").trim().slice(0, 12);
      const sortOrder = Math.round(Number(body.sort_order) || 0);
      const status = user.role === "admin" && body.status === "hidden" ? "hidden" : "active";

      const dupSlug = await env.DB.prepare("SELECT id FROM categories WHERE type = ? AND slug = ?")
        .bind(type, slug)
        .first();
      if (dupSlug) return json({ error: "Slug chuyen muc da ton tai" }, 409);
      if (type === "post") {
        const dupName = await env.DB.prepare("SELECT id FROM categories WHERE type = 'post' AND lower(name) = lower(?)")
          .bind(name)
          .first();
        if (dupName) return json({ error: "Ten chuyen muc bai viet da ton tai" }, 409);
      }
      const res = await env.DB.prepare(
        "INSERT INTO categories (type, slug, name, icon, sort_order, status) VALUES (?, ?, ?, ?, ?, ?)"
      )
        .bind(type, slug, name, icon, sortOrder, status)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id || null, type, slug, name, icon, sort_order: sortOrder, status });
    }

    const catIdMatch = path.match(/^\/api\/categories\/(\d+)$/);
    if (catIdMatch && req.method === "PUT") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Chi admin moi duoc sua chuyen muc" }, 403);
      const catId = Number(catIdMatch[1]);
      const existing = await env.DB.prepare("SELECT * FROM categories WHERE id = ?").bind(catId).first();
      if (!existing) return json({ error: "Khong tim thay chuyen muc" }, 404);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const name = body.name !== undefined ? String(body.name).trim().slice(0, 80) : existing.name;
      if (!name) return json({ error: "Thieu ten chuyen muc" }, 400);
      const slug = body.slug !== undefined ? slugifyVi(body.slug) : existing.slug;
      if (!slug) return json({ error: "Slug khong hop le" }, 400);
      const icon = body.icon !== undefined ? String(body.icon).trim().slice(0, 12) : existing.icon;
      const sortOrder = body.sort_order !== undefined ? Math.round(Number(body.sort_order) || 0) : existing.sort_order;
      const status = body.status !== undefined ? (body.status === "hidden" ? "hidden" : "active") : existing.status;

      if (slug !== existing.slug) {
        const dupSlug = await env.DB.prepare("SELECT id FROM categories WHERE type = ? AND slug = ? AND id != ?")
          .bind(existing.type, slug, catId)
          .first();
        if (dupSlug) return json({ error: "Slug chuyen muc da ton tai" }, 409);
      }
      if (existing.type === "post" && name.toLowerCase() !== existing.name.toLowerCase()) {
        const dupName = await env.DB.prepare("SELECT id FROM categories WHERE type = 'post' AND lower(name) = lower(?) AND id != ?")
          .bind(name, catId)
          .first();
        if (dupName) return json({ error: "Ten chuyen muc bai viet da ton tai" }, 409);
      }
      const oldSlug = existing.slug;
      const oldName = existing.name;
      await env.DB.prepare(
        "UPDATE categories SET slug = ?, name = ?, icon = ?, sort_order = ?, status = ?, updated_at = datetime('now') WHERE id = ?"
      )
        .bind(slug, name, icon, sortOrder, status, catId)
        .run();
      if (existing.type === "product" && slug !== oldSlug) {
        await env.DB.prepare("UPDATE products SET category = ? WHERE category = ?")
          .bind(slug, oldSlug)
          .run();
      }
      if (existing.type === "post" && name !== oldName) {
        await env.DB.prepare("UPDATE posts SET category = ? WHERE category = ?")
          .bind(name, oldName)
          .run();
      }
      return json({ ok: true, id: catId, type: existing.type, slug, name, icon, sort_order: sortOrder, status });
    }

    if (catIdMatch && req.method === "DELETE") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Chi admin moi duoc xoa chuyen muc" }, 403);
      const catId = Number(catIdMatch[1]);
      const existing = await env.DB.prepare("SELECT * FROM categories WHERE id = ?").bind(catId).first();
      if (!existing) return json({ error: "Khong tim thay chuyen muc" }, 404);
      const cntRow = existing.type === "product"
        ? await env.DB.prepare("SELECT COUNT(*) as cnt FROM products WHERE category = ?").bind(existing.slug).first()
        : await env.DB.prepare("SELECT COUNT(*) as cnt FROM posts WHERE category = ?").bind(existing.name).first();
      const cnt = Number(cntRow?.cnt || 0);
      if (cnt > 0) {
        const unit = existing.type === "product" ? "sản phẩm" : "bài viết";
        return json({ error: `Không thể xóa vì đang có ${cnt} ${unit} thuộc chuyên mục này. Hãy ẩn hoặc chuyển sang chuyên mục khác trước.` }, 409);
      }
      await env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(catId).run();
      return json({ ok: true });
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
      const prodCatMap = await getProductCatMap(env);
      const category = prodCatMap[body.category] ? body.category : "phu-kien";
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
      const prodCatMap = await getProductCatMap(env);
      const category = body.category !== undefined && prodCatMap[body.category] ? body.category : existing.category;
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
      const prodCatMap = await getProductCatMap(env);
      return new Response(productPage(product, related.results || [], url.origin, isHidden, prodCatMap), {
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
      const catHubMap = await getPostCatHubMap(env);
      return new Response(postPage(post, url.origin, isDraft, catHubMap), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          ...(isDraft ? { "Cache-Control": "no-store" } : {}),
        },
      });
    }

    const postSlugMatch = path.match(/^\/bai-viet\/([a-z0-9-]+)(\/?)$/);
    if (postSlugMatch) {
      const slug = postSlugMatch[1];
      if (postSlugMatch[2] === "/") {
        return Response.redirect(`${url.origin}/bai-viet/${slug}${url.search}`, 301);
      }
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
      const catHubMap = await getPostCatHubMap(env);
      return new Response(postPage(post, url.origin, isDraft, catHubMap), {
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
      const rows = await env.DB.prepare(
        "SELECT id, username, display_name, role, active, CASE WHEN gemini_api_key_enc IS NOT NULL AND gemini_api_key_enc != '' THEN 1 ELSE 0 END AS has_gemini_key, gemini_key_mask, gemini_model FROM users ORDER BY id"
      ).all();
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

    const editUserMatch = path.match(/^\/api\/users\/(\d+)$/);
    if (editUserMatch && req.method === "PUT") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Khong co quyen" }, 403);
      const targetId = Number(editUserMatch[1]);
      const target = await env.DB.prepare("SELECT id, role FROM users WHERE id = ?").bind(targetId).first();
      if (!target || (target.role === "admin" && target.id !== user.id)) return json({ error: "Khong hop le" }, 400);
      const body = await readJsonBody(req);
      if (!body) return json({ error: "Du lieu khong hop le" }, 400);
      const username = String(body.username || "").trim();
      const display_name = String(body.display_name || "").trim();
      const password = String(body.password || "");
      if (!username || !display_name) return json({ error: "Thieu thong tin" }, 400);
      const dup = await env.DB.prepare("SELECT id FROM users WHERE username = ? AND id != ?")
        .bind(username, targetId)
        .first();
      if (dup) return json({ error: "Ten dang nhap da ton tai" }, 409);
      if (password) {
        if (password.length < 8) return json({ error: "Mat khau phai co it nhat 8 ky tu" }, 400);
        const hash = await hashPassword(password);
        await env.DB.prepare("UPDATE users SET username = ?, display_name = ?, password_hash = ? WHERE id = ?")
          .bind(username, display_name, hash, targetId)
          .run();
        // Password changed: revoke other sessions (keep current if self-edit)
        if (targetId === user.id) {
          const currentToken = getCookie(req, "mc_session") || "";
          await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?")
            .bind(targetId, currentToken)
            .run();
        } else {
          await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();
        }
      } else {
        await env.DB.prepare("UPDATE users SET username = ?, display_name = ? WHERE id = ?")
          .bind(username, display_name, targetId)
          .run();
      }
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
