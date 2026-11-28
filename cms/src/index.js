// MasterCare For Pet - CMS Worker
// Routes:
//   GET  /quan-tri                -> trang dang nhap / dashboard (static-ish, served inline)
//   POST /api/login               -> { username, password } -> set cookie session
//   POST /api/logout
//   POST /api/change-password      (auth) -> doi mat khau cua chinh mình
//   GET  /api/me                  -> thong tin user dang nhap
//   GET  /api/users                (admin) -> danh sach nhan vien
//   POST /api/users                (admin) -> tao tai khoan nhan vien
//   POST /api/users/:id/toggle     (admin) -> khoa/mo khoa
//   GET  /api/posts                -> danh sach bai (cho tin-tuc.html fetch)
//   POST /api/posts                (auth) -> tao bai moi, dang ngay
//   DELETE /api/posts/:id          (auth: admin hoac chinh tac gia)
//   GET  /bai-viet/:slug          -> render trang bai viet dong (dung chung layout flatsome)
//   /* khac                       -> fallback ve static ASSETS (site tinh cu)

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function slugify(str) {
  str = str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  str = str.replace(/đ/g, "d").replace(/Đ/g, "D");
  str = str.toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return str || "bai-viet";
}

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => b.toString(16).padStart(2, "0")).join("");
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
  ).bind(token).first();
  if (!row || !row.active) return null;
  return row;
}

function sessionCookie(token) {
  const maxAge = 60 * 60 * 24 * 14; // 14 ngay
  return `mc_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

const LOGIN_PAGE = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"><title>Dang nhap - MasterCare For Pet</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font-family:Arial,Helvetica,sans-serif;background:#f3f4f6;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}
.box{background:#fff;padding:32px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08);width:320px;}
h1{font-size:18px;margin:0 0 20px;color:#111827;}
label{display:block;font-size:12px;font-weight:bold;color:#374151;margin:12px 0 4px;}
input{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;}
button{width:100%;margin-top:18px;padding:10px;background:#111827;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:bold;cursor:pointer;}
.err{color:#b91c1c;font-size:12px;margin-top:10px;display:none;}
</style></head>
<body>
<div class="box">
<h1>MasterCare For Pet &mdash; Dang nhap quan tri</h1>
<form id="f">
<label>Tai khoan</label><input name="username" required>
<label>Mat khau</label><input name="password" type="password" required>
<button type="submit">Dang nhap</button>
<div class="err" id="err">Sai tai khoan hoac mat khau</div>
</form>
</div>
<script>
document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({
    username: fd.get('username'), password: fd.get('password')
  }), headers: {'Content-Type':'application/json'} });
  if (r.ok) { location.href = '/quan-tri'; }
  else { document.getElementById('err').style.display = 'block'; }
});
</script>
</body></html>`;

function dashboardPage(user) {
  const isAdmin = user.role === "admin";
  const pwTabIndex = isAdmin ? 3 : 2;
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"><title>Quan tri - MasterCare For Pet</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font-family:Arial,Helvetica,sans-serif;background:#f3f4f6;color:#111827;margin:0;}
header{background:#111827;color:#fff;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;}
header b{font-size:14px;}
header button{background:transparent;border:1px solid #4b5563;color:#fff;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:12px;}
.wrap{max-width:860px;margin:20px auto;padding:0 16px;}
.tabs{display:flex;gap:8px;margin-bottom:16px;}
.tab-btn{background:#fff;border:1px solid #d1d5db;border-radius:8px;padding:8px 14px;font-size:13px;cursor:pointer;}
.tab-btn.active{background:#111827;color:#fff;border-color:#111827;}
.panel{display:none;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:20px;}
.panel.active{display:block;}
label{display:block;font-size:12px;font-weight:bold;margin:12px 0 4px;color:#374151;}
input,select{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;}
.toolbar{display:flex;gap:4px;border:1px solid #d1d5db;border-bottom:none;border-radius:6px 6px 0 0;padding:6px;background:#f9fafb;flex-wrap:wrap;}
.toolbar button{width:30px;height:26px;background:#fff;border:1px solid #e5e7eb;border-radius:4px;font-size:12px;font-weight:bold;cursor:pointer;}
.editor{border:1px solid #d1d5db;border-radius:0 0 6px 6px;min-height:220px;padding:12px;font-size:13px;overflow-y:auto;}
.editor img{max-width:300px;display:block;margin:6px 0;border-radius:6px;}
.btn{display:inline-block;margin-top:16px;padding:9px 18px;border-radius:6px;border:none;font-size:13px;font-weight:bold;cursor:pointer;}
.btn-primary{background:#111827;color:#fff;}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px;}
th,td{text-align:left;padding:8px;border-bottom:1px solid #e5e7eb;}
.badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:bold;}
.badge-admin{background:#111827;color:#fff;}
.badge-staff{background:#e5e7eb;color:#111827;}
.msg{font-size:12px;margin-top:8px;color:#15803d;}
a.del{color:#b91c1c;font-size:12px;cursor:pointer;}
</style></head>
<body>
<header><b>MasterCare For Pet &mdash; Quan tri (${user.display_name} &middot; ${user.role})</b>
<button onclick="logout()">Dang xuat</button></header>
<div class="wrap">
  <div class="tabs">
    <button class="tab-btn active" onclick="showTab(0)">Viet bai moi</button>
    <button class="tab-btn" onclick="showTab(1)">Bai da dang</button>
    ${isAdmin ? '<button class="tab-btn" onclick="showTab(2)">Quan ly nhan vien</button>' : ""}
    <button class="tab-btn" onclick="showTab(${pwTabIndex})">Doi mat khau</button>
  </div>

  <div class="panel active" id="p0">
    <label>Tieu de bai viet</label><input id="title">
    <label>Chuyen muc</label>
    <select id="category"><option>Cam nang</option><option>Tin tuc</option><option>Kien thuc ve thu cung</option></select>
    <label>Noi dung</label>
    <div class="toolbar">
      <button type="button" onclick="fmt('bold')"><b>B</b></button>
      <button type="button" onclick="fmt('italic')"><i>I</i></button>
      <button type="button" onclick="fmt('formatBlock','H2')">H2</button>
      <button type="button" onclick="fmt('formatBlock','H3')">H3</button>
      <button type="button" onclick="fmt('insertUnorderedList')">&bull; List</button>
      <button type="button" onclick="fmt('insertOrderedList')">1. List</button>
      <button type="button" onclick="insertImg()">Anh (URL)</button>
      <button type="button" onclick="fmt('createLink', prompt('Link URL:'))">Link</button>
    </div>
    <div class="editor" id="editor" contenteditable="true"><p>Noi dung bai viet...</p></div>
    <button class="btn btn-primary" onclick="submitPost()">Dang bai ngay</button>
    <div class="msg" id="postMsg"></div>
  </div>

  <div class="panel" id="p1">
    <table id="postsTable"><tr><th>Tieu de</th><th>Tac gia</th><th>Ngay</th><th></th></tr></table>
  </div>

  ${isAdmin ? `<div class="panel" id="p2">
    <label>Ten dang nhap</label><input id="newUsername">
    <label>Mat khau</label><input id="newPassword" type="password">
    <label>Ho ten hien thi</label><input id="newDisplay">
    <button class="btn btn-primary" onclick="createUser()">+ Tao tai khoan</button>
    <div class="msg" id="userMsg"></div>
    <table id="usersTable"><tr><th>Tai khoan</th><th>Ho ten</th><th>Vai tro</th><th></th></tr></table>
  </div>` : ""}

  <div class="panel" id="p${pwTabIndex}">
    <label>Mat khau hien tai</label><input id="curPassword" type="password">
    <label>Mat khau moi</label><input id="newPasswordSelf" type="password">
    <label>Nhap lai mat khau moi</label><input id="newPasswordSelf2" type="password">
    <button class="btn btn-primary" onclick="changePassword()">Doi mat khau</button>
    <div class="msg" id="pwMsg"></div>
  </div>
</div>
<script>
function showTab(i){
  document.querySelectorAll('.panel').forEach((p,idx)=>p.classList.toggle('active', idx===i));
  document.querySelectorAll('.tab-btn').forEach((b,idx)=>b.classList.toggle('active', idx===i));
  if(i===1) loadPosts();
  if(i===2) loadUsers();
}
function fmt(cmd, val){ document.getElementById('editor').focus(); document.execCommand(cmd, false, val); }
function insertImg(){ const url = prompt('Dan URL anh:'); if(url) fmt('insertImage', url); }
async function logout(){ await fetch('/api/logout', {method:'POST'}); location.href='/quan-tri'; }

async function submitPost(){
  const title = document.getElementById('title').value.trim();
  const category = document.getElementById('category').value;
  const content_html = document.getElementById('editor').innerHTML;
  if(!title){ alert('Nhap tieu de'); return; }
  const r = await fetch('/api/posts', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ title, category, content_html }) });
  const d = await r.json();
  if(r.ok){
    document.getElementById('postMsg').textContent = 'Da dang bai: ' + d.slug;
    document.getElementById('title').value=''; document.getElementById('editor').innerHTML='<p></p>';
  } else {
    document.getElementById('postMsg').style.color='#b91c1c';
    document.getElementById('postMsg').textContent = d.error || 'Loi';
  }
}
async function loadPosts(){
  const r = await fetch('/api/posts');
  const items = await r.json();
  const tbl = document.getElementById('postsTable');
  tbl.innerHTML = '<tr><th>Tieu de</th><th>Tac gia</th><th>Ngay</th><th></th></tr>';
  items.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td><a href="/bai-viet/'+p.slug+'" target="_blank">'+p.title+'</a></td><td>'+p.author_name+'</td><td>'+p.created_at+'</td><td><a class="del" onclick="delPost('+p.id+')">Xoa</a></td>';
    tbl.appendChild(tr);
  });
}
async function delPost(id){
  if(!confirm('Xoa bai nay?')) return;
  await fetch('/api/posts/'+id, {method:'DELETE'});
  loadPosts();
}
async function createUser(){
  const username = document.getElementById('newUsername').value.trim();
  const password = document.getElementById('newPassword').value;
  const display_name = document.getElementById('newDisplay').value.trim();
  const r = await fetch('/api/users', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username, password, display_name }) });
  const d = await r.json();
  const el = document.getElementById('userMsg');
  if(r.ok){ el.style.color='#15803d'; el.textContent='Da tao tai khoan '+username; loadUsers(); }
  else { el.style.color='#b91c1c'; el.textContent = d.error || 'Loi'; }
}
async function loadUsers(){
  const r = await fetch('/api/users');
  const items = await r.json();
  const tbl = document.getElementById('usersTable');
  tbl.innerHTML = '<tr><th>Tai khoan</th><th>Ho ten</th><th>Vai tro</th><th></th></tr>';
  items.forEach(u => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td>'+u.username+'</td><td>'+u.display_name+'</td><td><span class="badge badge-'+u.role+'">'+u.role+'</span></td>'
      + '<td>'+(u.role!=='admin' ? '<a class="del" onclick="toggleUser('+u.id+')">'+(u.active? 'Khoa':'Mo khoa')+'</a>' : '')+'</td>';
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
  if(!current_password || !new_password){ el.style.color='#b91c1c'; el.textContent='Nhap day du mat khau'; return; }
  if(new_password !== new_password2){ el.style.color='#b91c1c'; el.textContent='Mat khau moi nhap lai khong khop'; return; }
  const r = await fetch('/api/change-password', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ current_password, new_password }) });
  const d = await r.json();
  if(r.ok){
    el.style.color='#15803d'; el.textContent='Da doi mat khau thanh cong';
    document.getElementById('curPassword').value=''; document.getElementById('newPasswordSelf').value=''; document.getElementById('newPasswordSelf2').value='';
  } else {
    el.style.color='#b91c1c'; el.textContent = d.error || 'Loi';
  }
}
</script>
</body></html>`;
}

function postPage(post) {
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8">
<title>${post.title} - MasterCare For Pet</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/css/flatsome.css">
<link rel="stylesheet" href="/assets/css/style.css">
<style>body{font-family:"Skinlax Book",sans-serif;color:#222;max-width:800px;margin:40px auto;padding:0 20px;}
h1{color:#141414;} .meta{color:#6b7280;font-size:13px;margin-bottom:20px;}
img{max-width:100%;border-radius:6px;}
a.back{display:inline-block;margin-bottom:20px;color:#000;}
</style></head>
<body>
<a class="back" href="/tin-tuc.html">&larr; Quay lai Tin tuc</a>
<h1>${post.title}</h1>
<div class="meta">Dang boi ${post.author_name} &middot; ${post.created_at} &middot; ${post.category}</div>
<div class="content">${post.content_html}</div>
</body></html>`;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    // ---- Login ----
    if (path === "/api/login" && req.method === "POST") {
      const { username, password } = await req.json();
      const user = await env.DB.prepare("SELECT * FROM users WHERE username = ? AND active = 1")
        .bind(username).first();
      if (!user) return json({ error: "Sai tai khoan hoac mat khau" }, 401);
      const hash = await sha256(password);
      if (hash !== user.password_hash) return json({ error: "Sai tai khoan hoac mat khau" }, 401);
      const token = randomToken();
      const expires = new Date(Date.now() + 14 * 86400000).toISOString();
      await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
        .bind(token, user.id, expires).run();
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

    // ---- Dashboard / login page ----
    if (path === "/quan-tri") {
      const user = await getSessionUser(req, env);
      if (!user) return new Response(LOGIN_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      return new Response(dashboardPage(user), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    // ---- API: posts ----
    if (path === "/api/posts" && req.method === "GET") {
      const rows = await env.DB.prepare(
        `SELECT p.id, p.slug, p.title, p.category, p.cover_image_url, p.created_at, u.display_name as author_name
         FROM posts p JOIN users u ON u.id = p.author_id
         ORDER BY p.created_at DESC LIMIT 50`
      ).all();
      return json(rows.results);
    }

    if (path === "/api/posts" && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const body = await req.json();
      const title = (body.title || "").trim();
      const content_html = body.content_html || "";
      const category = body.category || "Tin tức";
      if (!title) return json({ error: "Thieu tieu de" }, 400);
      let slug = slugify(title);
      const exists = await env.DB.prepare("SELECT id FROM posts WHERE slug = ?").bind(slug).first();
      if (exists) slug = slug + "-" + Date.now().toString(36);
      await env.DB.prepare(
        `INSERT INTO posts (slug, title, category, content_html, cover_image_url, author_id)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(slug, title, category, content_html, body.cover_image_url || null, user.id).run();
      return json({ ok: true, slug });
    }

    const delMatch = path.match(/^\/api\/posts\/(\d+)$/);
    if (delMatch && req.method === "DELETE") {
      const user = await getSessionUser(req, env);
      if (!user) return json({ error: "Chua dang nhap" }, 401);
      const postId = Number(delMatch[1]);
      const post = await env.DB.prepare("SELECT author_id FROM posts WHERE id = ?").bind(postId).first();
      if (!post) return json({ error: "Khong tim thay" }, 404);
      if (user.role !== "admin" && post.author_id !== user.id) return json({ error: "Khong co quyen" }, 403);
      await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(postId).run();
      return json({ ok: true });
    }

    // ---- render bai viet dong ----
    const postSlugMatch = path.match(/^\/bai-viet\/([a-z0-9-]+)$/);
    if (postSlugMatch) {
      const slug = postSlugMatch[1];
      const post = await env.DB.prepare(
        `SELECT p.*, u.display_name as author_name FROM posts p JOIN users u ON u.id = p.author_id WHERE slug = ?`
      ).bind(slug).first();
      if (!post) return new Response("Khong tim thay bai viet", { status: 404 });
      return new Response(postPage(post), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    // ---- API: users (admin only) ----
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
      await env.DB.prepare(
        "INSERT INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, 'staff')"
      ).bind(username, hash, display_name).run();
      return json({ ok: true });
    }

    const toggleMatch = path.match(/^\/api\/users\/(\d+)\/toggle$/);
    if (toggleMatch && req.method === "POST") {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== "admin") return json({ error: "Khong co quyen" }, 403);
      const targetId = Number(toggleMatch[1]);
      const target = await env.DB.prepare("SELECT active, role FROM users WHERE id = ?").bind(targetId).first();
      if (!target || target.role === "admin") return json({ error: "Khong hop le" }, 400);
      await env.DB.prepare("UPDATE users SET active = ? WHERE id = ?").bind(target.active ? 0 : 1, targetId).run();
      return json({ ok: true });
    }

    if (path === "/api/me") {
      const user = await getSessionUser(req, env);
      return json(user || null);
    }

    // ---- API: tu doi mat khau (ca admin va staff) ----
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

    // ---- fallback: static site tinh cu ----
    return env.ASSETS.fetch(req);
  },
};
