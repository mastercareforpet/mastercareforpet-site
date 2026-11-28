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
import { handleSeoAndRedirects } from "./seo-routes.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHtml(html) {
  let s = String(html ?? "");
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<(iframe|object|embed|form)\b[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<(script|iframe|object|embed|link|meta|base)\b[^>]*>/gi, "");
  s = s.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi, '$1="#"');
  return s;
}

function slugify(str) {
  str = str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  str = str.replace(/đ/g, "d").replace(/Đ/g, "D");
  str = str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return str || "bai-viet";
}

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomToken(bytes = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getCookie(req, name) {
  const cookie = req.headers.get("Cookie") || "";
  const match = cookie.match(new RegExp(`${name}=([^;]+)`));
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
  const statsTabIndex = 2;
  const leadsTabIndex = 3;
  const usersTabIndex = isAdmin ? 4 : -1;
  const pwTabIndex = isAdmin ? 5 : 4;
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
.wrap{max-width:960px;margin:20px auto;padding:0 16px 32px;}
.tabs{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;}
.tab-btn{background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:600;color:#334155;cursor:pointer;transition:all .15s;}
.tab-btn.active{background:#1c3d5a;color:#fff;border-color:#1c3d5a;box-shadow:0 2px 8px rgba(28,61,90,.2);}
.panel{display:none;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px;box-shadow:0 2px 10px rgba(15,23,42,.04);}
.panel.active{display:block;}
label{display:block;font-size:12.5px;font-weight:700;margin:12px 0 5px;color:#334155;}
input,select{width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;outline:none;}
input:focus,select:focus{border-color:#1c3d5a;box-shadow:0 0 0 3px rgba(28,61,90,.08);}
.toolbar{display:flex;gap:4px;border:1px solid #cbd5e1;border-bottom:none;border-radius:8px 8px 0 0;padding:7px;background:#f8fafc;flex-wrap:wrap;align-items:center;}
.toolbar button{height:28px;padding:0 10px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;color:#1e293b;}
.toolbar button:hover{background:#f1f5f9;}
.editor{border:1px solid #cbd5e1;border-radius:0 0 8px 8px;min-height:260px;padding:14px;font-size:14px;line-height:1.6;overflow-y:auto;background:#fff;outline:none;}
.editor img{max-width:360px;display:block;margin:8px 0;border-radius:8px;}
.actions-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;}
.btn{display:inline-flex;align-items:center;justify-content:center;padding:9px 18px;border-radius:8px;border:none;font-size:13px;font-weight:700;cursor:pointer;}
.btn-primary{background:#1c3d5a;color:#fff;}
.btn-primary:hover{background:#142d44;}
.btn-secondary{background:#e2e8f0;color:#0f172a;}
.btn-outline{background:#fff;color:#1c3d5a;border:1px solid #cbd5e1;}
.table-wrap{overflow-x:auto;}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px;min-width:560px;}
th,td{text-align:left;padding:9px 8px;border-bottom:1px solid #e2e8f0;vertical-align:middle;}
th{font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:.02em;}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;}
.badge-admin{background:#1c3d5a;color:#fff;}
.badge-staff{background:#e2e8f0;color:#0f172a;}
.badge-draft{background:#fef3c7;color:#92400e;}
.badge-pub{background:#dcfce7;color:#166534;}
.msg{font-size:12.5px;margin-top:10px;color:#15803d;font-weight:600;}
a.act{color:#1d4ed8;font-size:12.5px;cursor:pointer;margin-right:10px;text-decoration:none;font-weight:600;}
a.del{color:#b91c1c;font-size:12.5px;cursor:pointer;font-weight:600;}
.kpi-row{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;}
.kpi{flex:1;min-width:150px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;}
.kpi .val{font-size:22px;font-weight:800;color:#1c3d5a;margin-top:4px;}
.kpi .lbl{font-size:12px;color:#64748b;}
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
    <button class="tab-btn" onclick="showTab(${statsTabIndex})">Thống kê Zalo / Shopee</button>
    <button class="tab-btn" onclick="showTab(${leadsTabIndex})">Khách đăng ký</button>
    ${isAdmin ? `<button class="tab-btn" onclick="showTab(${usersTabIndex})">Quản lý nhân viên</button>` : ""}
    <button class="tab-btn" onclick="showTab(${pwTabIndex})">Đổi mật khẩu</button>
  </div>

  <div class="panel active" id="p0">
    <div id="editBanner" style="display:none;background:#eff6ff;border:1px solid #bfdbfe;padding:9px 12px;border-radius:8px;font-size:12.5px;margin-bottom:10px;color:#1e40af;font-weight:600;"></div>
    <label>Tiêu đề bài viết</label><input id="title" placeholder="Nhập tiêu đề bài viết...">
    <label>Chuyên mục</label>
    <select id="category">
      <option value="Tin tức">Tin tức</option>
      <option value="Kiến thức về thú cưng">Kiến thức về thú cưng</option>
      <option value="Bí quyết chăm sóc">Bí quyết chăm sóc</option>
    </select>
    <label>Nội dung</label>
    <div class="toolbar">
      <button type="button" onclick="fmt('bold')"><b>B</b></button>
      <button type="button" onclick="fmt('italic')"><i>I</i></button>
      <button type="button" onclick="fmt('formatBlock','H2')">H2</button>
      <button type="button" onclick="fmt('formatBlock','H3')">H3</button>
      <button type="button" onclick="fmt('insertUnorderedList')">&bull; Danh sách</button>
      <button type="button" onclick="fmt('insertOrderedList')">1. Danh sách</button>
      <button type="button" onclick="triggerUpload()">Tải ảnh lên</button>
      <button type="button" onclick="insertImgUrl()">Ảnh (URL)</button>
      <button type="button" onclick="insertLink()">Chèn link</button>
      <input type="file" id="imgFileInput" accept="image/*" style="display:none">
    </div>
    <div class="editor" id="editor" contenteditable="true"><p>Nội dung bài viết...</p></div>
    <div class="actions-row">
      <button class="btn btn-primary" id="submitPostBtn" onclick="submitPost('published')">Đăng bài ngay</button>
      <button class="btn btn-secondary" id="saveDraftBtn" onclick="submitPost('draft')">Lưu nháp</button>
      <button class="btn btn-outline" type="button" onclick="previewPost()">Xem trước</button>
      <button class="btn btn-secondary" id="cancelEditBtn" style="display:none;" onclick="cancelEdit()">Hủy sửa</button>
    </div>
    <form id="previewForm" method="POST" action="/quan-tri/preview" target="_blank" style="display:none;">
      <input type="hidden" name="title" id="pvTitle">
      <input type="hidden" name="category" id="pvCat">
      <input type="hidden" name="content_html" id="pvContent">
    </form>
    <div class="msg" id="postMsg"></div>
  </div>

  <div class="panel" id="p1">
    <div class="table-wrap"><table id="postsTable"><tr><th>Tiêu đề</th><th>Chuyên mục</th><th>Trạng thái</th><th>Tác giả</th><th>Ngày</th><th></th></tr></table></div>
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
var editingId = null;
var USERS_TAB = ${usersTabIndex};
var STATS_TAB = ${statsTabIndex};
var LEADS_TAB = ${leadsTabIndex};

function showTab(i){
  document.querySelectorAll('.panel').forEach((p,idx)=>p.classList.toggle('active', idx===i));
  document.querySelectorAll('.tab-btn').forEach((b,idx)=>b.classList.toggle('active', idx===i));
  if(i===1) loadPosts();
  if(i===STATS_TAB) loadStats();
  if(i===LEADS_TAB) loadLeads();
  if(USERS_TAB>=0 && i===USERS_TAB) loadUsers();
}
function fmt(cmd, val){ document.getElementById('editor').focus(); document.execCommand(cmd, false, val); }
function insertImgUrl(){ const url = prompt('Dán URL ảnh:'); if(url) fmt('insertImage', url); }
function insertLink(){ const url = prompt('Nhập đường dẫn (URL):'); if(url) fmt('createLink', url); }
function triggerUpload(){ document.getElementById('imgFileInput').click(); }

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
      fmt('insertImage', d.url);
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
  const title = document.getElementById('title').value.trim() || '(Chưa đặt tiêu đề)';
  const category = document.getElementById('category').value;
  const content_html = document.getElementById('editor').innerHTML;
  document.getElementById('pvTitle').value = title;
  document.getElementById('pvCat').value = category;
  document.getElementById('pvContent').value = content_html;
  document.getElementById('previewForm').submit();
}

function cancelEdit(){
  editingId = null;
  document.getElementById('editBanner').style.display='none';
  document.getElementById('cancelEditBtn').style.display='none';
  document.getElementById('submitPostBtn').textContent='Đăng bài ngay';
  document.getElementById('title').value='';
  document.getElementById('editor').innerHTML='<p></p>';
}

async function editPost(id){
  const r = await fetch('/api/posts/' + id);
  if(!r.ok){ alert('Không tải được bài viết'); return; }
  const p = await r.json();
  editingId = p.id;
  document.getElementById('title').value = p.title || '';
  const sel = document.getElementById('category');
  for(let i=0;i<sel.options.length;i++){
    if(sel.options[i].value === p.category){ sel.selectedIndex = i; break; }
  }
  document.getElementById('editor').innerHTML = p.content_html || '';
  const b = document.getElementById('editBanner');
  b.textContent = 'Đang sửa ' + (p.status === 'draft' ? 'bản nháp' : 'bài viết') + ' #' + p.id + ': ' + p.title;
  b.style.display = 'block';
  document.getElementById('submitPostBtn').textContent = p.status === 'draft' ? 'Xuất bản bài này' : 'Lưu cập nhật';
  document.getElementById('cancelEditBtn').style.display = 'inline-block';
  showTab(0);
}

async function submitPost(status){
  const targetStatus = status === 'draft' ? 'draft' : 'published';
  const title = document.getElementById('title').value.trim();
  const category = document.getElementById('category').value;
  const content_html = document.getElementById('editor').innerHTML;
  const msg = document.getElementById('postMsg');
  if(!title){ alert('Vui lòng nhập tiêu đề bài viết'); return; }
  const method = editingId ? 'PUT' : 'POST';
  const endpoint = editingId ? '/api/posts/' + editingId : '/api/posts';
  const r = await fetch(endpoint, { method, headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ title, category, content_html, status: targetStatus }) });
  const d = await r.json();
  if(r.ok){
    msg.style.color='#15803d';
    msg.innerHTML = '';
    const txt = document.createTextNode((targetStatus === 'draft' ? 'Đã lưu nháp: ' : 'Đã đăng bài: ') + d.slug + ' ');
    const link = document.createElement('a');
    link.href = '/bai-viet/' + d.slug;
    link.target = '_blank';
    link.textContent = targetStatus === 'draft' ? '(Xem trước nháp)' : '(Mở bài viết)';
    msg.append(txt, link);
    if(targetStatus === 'draft'){
      editingId = d.id || editingId;
      const b = document.getElementById('editBanner');
      b.textContent = 'Đang sửa bản nháp #' + editingId + ': ' + title;
      b.style.display = 'block';
      document.getElementById('submitPostBtn').textContent = 'Xuất bản bài này';
      document.getElementById('cancelEditBtn').style.display = 'inline-block';
    } else {
      cancelEdit();
    }
  } else {
    msg.style.color='#b91c1c';
    msg.textContent = d.error || 'Có lỗi xảy ra';
  }
}

async function publishPost(id){
  const r = await fetch('/api/posts/' + id + '/publish', { method:'POST' });
  if(!r.ok){ const d = await r.json().catch(()=>({})); alert(d.error || 'Không xuất bản được'); }
  loadPosts();
}

async function loadPosts(){
  const r = await fetch('/api/posts?include_drafts=1');
  const items = await r.json();
  const tbl = document.getElementById('postsTable');
  tbl.innerHTML = '<tr><th>Tiêu đề</th><th>Chuyên mục</th><th>Trạng thái</th><th>Tác giả</th><th>Ngày</th><th></th></tr>';
  items.forEach(p => {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    const a = document.createElement('a');
    a.href = '/bai-viet/' + p.slug;
    a.target = '_blank';
    a.textContent = p.title;
    td1.appendChild(a);
    const tdCat = document.createElement('td'); tdCat.textContent = p.category || '';
    const tdSt = document.createElement('td');
    const sp = document.createElement('span');
    const isDraft = p.status === 'draft';
    sp.className = 'badge ' + (isDraft ? 'badge-draft' : 'badge-pub');
    sp.textContent = isDraft ? 'Nháp' : 'Đã đăng';
    tdSt.appendChild(sp);
    const td2 = document.createElement('td'); td2.textContent = p.author_name || '';
    const td3 = document.createElement('td'); td3.textContent = p.created_at || '';
    const td4 = document.createElement('td');
    const viewA = document.createElement('a');
    viewA.className = 'act'; viewA.href = '/bai-viet/' + p.slug; viewA.target = '_blank';
    viewA.textContent = isDraft ? 'Xem trước' : 'Xem';
    const editA = document.createElement('a');
    editA.className = 'act'; editA.textContent = 'Sửa';
    editA.onclick = function(){ editPost(p.id); };
    td4.append(viewA, editA);
    if(isDraft){
      const pubA = document.createElement('a');
      pubA.className = 'act'; pubA.style.color = '#15803d'; pubA.textContent = 'Xuất bản';
      pubA.onclick = function(){ publishPost(p.id); };
      td4.appendChild(pubA);
    }
    const delA = document.createElement('a');
    delA.className = 'del'; delA.textContent = 'Xóa';
    delA.onclick = function(){ delPost(p.id); };
    td4.appendChild(delA);
    tr.append(td1, tdCat, tdSt, td2, td3, td4);
    tbl.appendChild(tr);
  });
}

async function delPost(id){
  if(!confirm('Xóa bài viết này?')) return;
  const r = await fetch('/api/posts/'+id, {method:'DELETE'});
  if(!r.ok){ const d = await r.json().catch(()=>({})); alert(d.error || 'Không xóa được'); }
  loadPosts();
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
</script>
</body></html>`;
}

function postPage(post, origin, isPreview = false) {
  const safeTitle = escapeHtml(post.title);
  const safeAuthor = escapeHtml(post.author_name);
  const safeCat = escapeHtml(post.category);
  const safeDate = escapeHtml(post.created_at);
  const safeBody = sanitizeHtml(post.content_html);
  const canonical = escapeHtml(`${origin}/bai-viet/${post.slug}`);

  let head = POST_SHELL_PREFIX
    .replace(/\{\{TITLE\}\}/g, safeTitle)
    .replace(/\{\{CANONICAL\}\}/g, canonical);
  if (isPreview) {
    head = head.replace("</head>", '<meta name="robots" content="noindex,nofollow" />\n</head>');
  }

  const previewBanner = isPreview
    ? '<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:10px 14px;border-radius:8px;font-size:13px;font-weight:bold;margin-bottom:16px;">BẢN XEM TRƯỚC (NHÁP) &mdash; Bài viết này chưa hiển thị công khai ngoài trang Tin tức.</div>'
    : "";

  const article = `
<article class="post type-post status-publish format-standard">
  <div class="article-inner">
    ${previewBanner}
    <header class="entry-header">
      <div class="entry-header-text entry-header-text-top text-center">
        <h6 class="entry-category is-xsmall"><a href="/tin-tuc.html">${safeCat}</a></h6>
        <h1 class="entry-title">${safeTitle}</h1>
        <div class="entry-divider is-divider small"></div>
        <div class="entry-meta uppercase is-xsmall">
          <span class="posted-on">Đăng ngày ${safeDate}</span>
          <span class="byline"> bởi ${safeAuthor}</span>
        </div>
      </div>
    </header>
    <div class="entry-content single-page mc-post-body">
      <a class="mc-post-back" href="/tin-tuc.html">&larr; Quay lại Tin tức</a>
      ${safeBody}
    </div>
  </div>
</article>`;

  return head + article + POST_SHELL_SUFFIX;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    // ---- Phase 3: SEO redirects, 410 legacy WP probes, dynamic sitemap & robots ----
    const seoResp = await handleSeoAndRedirects(path, url, env);
    if (seoResp) return seoResp;

    // ---- Login / Logout ----
    if (path === "/api/login" && req.method === "POST") {
      const { username, password } = await req.json();
      const user = await env.DB.prepare("SELECT * FROM users WHERE username = ? AND active = 1")
        .bind(username)
        .first();
      if (!user) return json({ error: "Sai tai khoan hoac mat khau" }, 401);
      const hash = await sha256(password);
      if (hash !== user.password_hash) return json({ error: "Sai tai khoan hoac mat khau" }, 401);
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
        headers: { "Content-Type": "application/json", "Set-Cookie": "mc_session=; Path=/; Max-Age=0" },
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
      if (!includeDrafts) whereParts.push("p.status = 'published'");
      if (cat) {
        whereParts.push("p.category = ?");
        binds.push(cat);
      }
      const whereSql = whereParts.length ? "WHERE " + whereParts.join(" AND ") : "";
      const sql = `SELECT p.id, p.slug, p.title, p.category, p.status, p.cover_image_url, p.created_at, u.display_name as author_name
                   FROM posts p JOIN users u ON u.id = p.author_id
                   ${whereSql}
                   ORDER BY p.created_at DESC LIMIT 50`;
      const stmt = env.DB.prepare(sql);
      const rows = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
      return json(rows.results);
    }

    if (path === "/api/posts" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await req.json();
      const title = (body.title || "").trim();
      const content_html = sanitizeHtml(body.content_html || "");
      const category = (body.category || "Tin tức").trim();
      const status = body.status === "draft" ? "draft" : "published";
      if (!title) return json({ error: "Thieu tieu de" }, 400);
      let slug = slugify(title);
      const exists = await env.DB.prepare("SELECT id FROM posts WHERE slug = ?").bind(slug).first();
      if (exists) slug = slug + "-" + Date.now().toString(36);
      const res = await env.DB.prepare(
        `INSERT INTO posts (slug, title, category, content_html, cover_image_url, status, author_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(slug, title, category, content_html, body.cover_image_url || null, status, user.id)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id || null, slug, status });
    }

    const postIdMatch = path.match(/^\/api\/posts\/(\d+)$/);
    if (postIdMatch && req.method === "GET") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const postId = Number(postIdMatch[1]);
      const post = await env.DB.prepare("SELECT * FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.author_id !== user.id) return json({ error: "Khong co quyen" }, 403);
      return json(post);
    }

    if (postIdMatch && req.method === "PUT") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const postId = Number(postIdMatch[1]);
      const post = await env.DB.prepare("SELECT author_id, slug, status FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.author_id !== user.id) return json({ error: "Khong co quyen" }, 403);
      const body = await req.json();
      const title = (body.title || "").trim();
      const content_html = sanitizeHtml(body.content_html || "");
      const category = (body.category || "Tin tức").trim();
      const nextStatus = body.status === "draft" ? "draft" : body.status === "published" ? "published" : post.status || "published";
      if (!title) return json({ error: "Thieu tieu de" }, 400);
      await env.DB.prepare(
        `UPDATE posts SET title = ?, category = ?, content_html = ?, cover_image_url = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
      )
        .bind(title, category, content_html, body.cover_image_url || null, nextStatus, postId)
        .run();
      return json({ ok: true, id: postId, slug: post.slug, status: nextStatus });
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
      const postId = Number(postIdMatch[1]);
      const post = await env.DB.prepare("SELECT author_id FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.author_id !== user.id) return json({ error: "Khong co quyen" }, 403);
      await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(postId).run();
      return json({ ok: true });
    }

    // ---- API: Media upload (R2 first, D1 fallback) ----
    if (path === "/api/upload" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await req.json();
      const contentType = body.content_type || "image/webp";
      const allowed = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif" };
      const ext = allowed[contentType];
      if (!ext) return json({ error: "Chi ho tro anh webp/jpg/png/gif" }, 400);
      const b64 = body.data_base64 || "";
      if (!b64) return json({ error: "Thieu du lieu anh" }, 400);
      const bytes = base64ToBytes(b64);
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
      try {
        const body = await req.json();
        const channel = body.channel === "shopee" ? "shopee" : body.channel === "zalo" ? "zalo" : null;
        if (!channel) return json({ error: "Invalid channel" }, 400);
        const productName = String(body.product_name || "").slice(0, 180);
        const pagePath = String(body.page_path || "").slice(0, 180);
        await env.DB.prepare("INSERT INTO cta_clicks (channel, product_name, page_path) VALUES (?, ?, ?)")
          .bind(channel, productName, pagePath)
          .run();
        return json({ ok: true });
      } catch (_) {
        return json({ ok: false }, 400);
      }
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
      try {
        const body = await req.json();
        const name = String(body.name || "").trim().slice(0, 120);
        const phone = String(body.phone || "").trim().slice(0, 40);
        if (!name || !phone) return json({ error: "Vui long nhap Ho ten va So dien thoai" }, 400);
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
      } catch (_) {
        return json({ error: "Du lieu khong hop le" }, 400);
      }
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

    // ---- Render dynamic post with shared Flatsome shell ----
    const postSlugMatch = path.match(/^\/bai-viet\/([a-z0-9-]+)$/);
    if (postSlugMatch) {
      const slug = postSlugMatch[1];
      const post = await env.DB.prepare(
        `SELECT p.*, u.display_name as author_name FROM posts p JOIN users u ON u.id = p.author_id WHERE slug = ?`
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
      const body = await req.json();
      const username = (body.username || "").trim();
      const password = body.password || "";
      const display_name = (body.display_name || "").trim();
      if (!username || !password || !display_name) return json({ error: "Thieu thong tin" }, 400);
      const dup = await env.DB.prepare("SELECT id FROM users WHERE username = ?").bind(username).first();
      if (dup) return json({ error: "Ten dang nhap da ton tai" }, 409);
      const hash = await sha256(password);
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
      await env.DB.prepare("UPDATE users SET active = ? WHERE id = ?")
        .bind(target.active ? 0 : 1, targetId)
        .run();
      return json({ ok: true });
    }

    if (path === "/api/me") {
      const user = await getSessionUser(req, env);
      return json(user || null);
    }

    if (path === "/api/change-password" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await req.json();
      const current_password = body.current_password || "";
      const new_password = body.new_password || "";
      if (!current_password || !new_password) return json({ error: "Thieu thong tin" }, 400);
      if (new_password.length < 6) return json({ error: "Mat khau moi phai co it nhat 6 ky tu" }, 400);
      const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first();
      const curHash = await sha256(current_password);
      if (curHash !== row.password_hash) return json({ error: "Mat khau hien tai khong dung" }, 401);
      const newHash = await sha256(new_password);
      await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(newHash, user.id).run();
      return json({ ok: true });
    }

    // ---- fallback: static site ----
    return env.ASSETS.fetch(req);
  },
};
