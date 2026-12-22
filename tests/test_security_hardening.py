import json
import os
import pathlib
import subprocess

ROOT = pathlib.Path(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _run_node_esm(script: str) -> dict:
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, f"Node test failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
    return json.loads(proc.stdout.strip())


def test_xss_sanitizer_blocks_bypasses_and_keeps_safe_html():
    res = _run_node_esm(
        """
import { sanitizeHtml, sanitizeUrl } from './cms/src/product-page.js';

const payloads = {
  slashOnerror: sanitizeHtml('<img/src=x/onerror=alert(1)>'),
  svgOnload: sanitizeHtml('<svg/onload=alert(1)>'),
  nestedScript: sanitizeHtml('<scr<script></script>ipt>alert(1)</script>'),
  unquotedJsHref: sanitizeHtml('<a href=javascript:alert(1)>click</a>'),
  entityJsHref: sanitizeHtml('<a href="&#106;avascript:alert(1)">click</a>'),
  tabJsHref: sanitizeHtml('<a href="java&#x09;script:alert(1)">click</a>'),
  styleTag: sanitizeHtml('<style>body{display:none}</style><p>ok</p>'),
  iframeTag: sanitizeHtml('<iframe src="https://evil.com"></iframe><p>safe</p>'),
  safeHtml: sanitizeHtml('<div class="mc-pd-desc"><h3>Chi tiết</h3><p><b>Tốt</b> <a href="/shop.html" target="_blank">Xem</a> <img src="/media/posts/a.webp" alt="SP"></p></div>'),
  urlProtoRel: sanitizeUrl('//evil.com/x.js'),
  urlData: sanitizeUrl('data:text/html,<script>alert(1)</script>'),
  urlHttps: sanitizeUrl('https://main.mastercareforpet.com/a.webp'),
  urlRel: sanitizeUrl('/assets/images/logo.png'),
};
console.log(JSON.stringify(payloads));
"""
    )
    assert "onerror" not in res["slashOnerror"].lower()
    assert "alert" not in res["slashOnerror"].lower()
    assert "<svg" not in res["svgOnload"].lower()
    assert "onload" not in res["svgOnload"].lower()
    assert "<script" not in res["nestedScript"].lower()
    assert "javascript:" not in res["unquotedJsHref"].lower()
    assert "javascript:" not in res["entityJsHref"].lower()
    assert "javascript:" not in res["tabJsHref"].lower()
    assert "<style" not in res["styleTag"].lower()
    assert "<p>ok</p>" in res["styleTag"]
    assert "<iframe" not in res["iframeTag"].lower()
    assert '<div class="mc-pd-desc">' in res["safeHtml"]
    assert 'rel="noopener noreferrer"' in res["safeHtml"]
    assert 'src="/media/posts/a.webp"' in res["safeHtml"]
    assert res["urlProtoRel"] == ""
    assert res["urlData"] == ""
    assert res["urlHttps"] == "https://main.mastercareforpet.com/a.webp"
    assert res["urlRel"] == "/assets/images/logo.png"


def test_security_module_pbkdf2_csrf_magic_bytes_headers():
    res = _run_node_esm(
        """
import {
  hashPassword,
  verifyPassword,
  sha256Hex,
  isSameOriginRequest,
  detectImageType,
  withSecurityHeaders,
} from './cms/src/security.js';

const hashed = await hashPassword('MyStrongPass123!');
const okPbkdf2 = await verifyPassword('MyStrongPass123!', hashed);
const badPbkdf2 = await verifyPassword('WrongPass', hashed);

const legacyHash = await sha256Hex('LegacyPass123');
const okLegacy = await verifyPassword('LegacyPass123', legacyHash);

const targetUrl = new URL('https://main.mastercareforpet.com/api/users');
const sameOriginReq = new Request(targetUrl, { method: 'POST', headers: { Origin: 'https://main.mastercareforpet.com' } });
const hackedParentReq = new Request(targetUrl, { method: 'POST', headers: { Origin: 'https://mastercareforpet.com' } });
const noOriginReq = new Request(targetUrl, { method: 'POST' });

const fakeHtmlBytes = new TextEncoder().encode('<html><script>alert(1)</script></html>');
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

const adminResp = withSecurityHeaders(new Response('ok'), { isAdmin: true });
const mediaResp = withSecurityHeaders(new Response('ok'), { isMedia: true });

console.log(JSON.stringify({
  hashedPrefix: hashed.startsWith('pbkdf2$100000$'),
  okPbkdf2,
  badPbkdf2,
  okLegacy,
  sameOriginOk: isSameOriginRequest(sameOriginReq, targetUrl),
  hackedParentBlocked: !isSameOriginRequest(hackedParentReq, targetUrl),
  noOriginBlocked: !isSameOriginRequest(noOriginReq, targetUrl),
  fakeHtmlRejected: detectImageType(fakeHtmlBytes) === null,
  pngDetected: detectImageType(pngBytes),
  webpDetected: detectImageType(webpBytes),
  adminXfo: adminResp.headers.get('X-Frame-Options'),
  adminCspHasFrameNone: (adminResp.headers.get('Content-Security-Policy') || '').includes("frame-ancestors 'none'"),
  adminCache: adminResp.headers.get('Cache-Control'),
  mediaNosniff: mediaResp.headers.get('X-Content-Type-Options'),
  mediaCsp: mediaResp.headers.get('Content-Security-Policy'),
}));
"""
    )
    assert res["hashedPrefix"] is True
    assert res["okPbkdf2"] == {"valid": True, "needsUpgrade": False}
    assert res["badPbkdf2"] == {"valid": False, "needsUpgrade": False}
    assert res["okLegacy"] == {"valid": True, "needsUpgrade": True}
    assert res["sameOriginOk"] is True
    assert res["hackedParentBlocked"] is True
    assert res["noOriginBlocked"] is True
    assert res["fakeHtmlRejected"] is True
    assert res["pngDetected"] == {"contentType": "image/png", "ext": "png"}
    assert res["webpDetected"] == {"contentType": "image/webp", "ext": "webp"}
    assert res["adminXfo"] == "DENY"
    assert res["adminCspHasFrameNone"] is True
    assert "no-store" in res["adminCache"]
    assert res["mediaNosniff"] == "nosniff"
    assert "sandbox" in res["mediaCsp"]


def test_no_rogue_ads_or_plaintext_temp_password():
    for f in list(ROOT.glob("*.html")) + list((ROOT / "posts").glob("*.html")) + list((ROOT / "san-pham").glob("*.html")):
        txt = f.read_text(encoding="utf-8", errors="ignore")
        assert "AW-11319178447" not in txt, f"Rogue Google Ads tag still in {f}"
        assert "analytics.tiktok.com" not in txt, f"Rogue TikTok pixel still in {f}"
        assert "ttq.load(" not in txt, f"Rogue TikTok pixel loader still in {f}"

    for doc in [ROOT / ".ai" / "STATE.md", ROOT / ".ai" / "MAP.html"]:
        if doc.exists():
            assert "***REDACTED_OLD_TEMP_PASSWORD***" not in doc.read_text(encoding="utf-8", errors="ignore"), f"Plaintext temp password found in {doc}"


def test_admin_can_edit_own_display_name_and_dashboard_js_valid():
    res = _run_node_esm(
        """
import vm from 'node:vm';
import worker from './cms/src/index.js';

const users = [
  { id: 1, username: 'admin', display_name: 'Thien Phu', role: 'admin', active: 1 },
  { id: 2, username: 'otheradmin', display_name: 'Other Admin', role: 'admin', active: 1 },
  { id: 3, username: 'staff1', display_name: 'Staff One', role: 'staff', active: 1 },
];

const mockDb = {
  prepare(sql) {
    return {
      params: [],
      bind(...args) { this.params = args; return this; },
      async first() {
        if (sql.includes('FROM sessions s')) {
          return users[0];
        }
        if (sql.includes('SELECT id, role FROM users WHERE id = ?')) {
          return users.find(u => u.id === this.params[0]) || null;
        }
        if (sql.includes('SELECT active, role FROM users WHERE id = ?')) {
          return users.find(u => u.id === this.params[0]) || null;
        }
        if (sql.includes('SELECT id FROM users WHERE username = ? AND id != ?')) {
          return users.find(u => u.username === this.params[0] && u.id !== this.params[1]) || null;
        }
        return null;
      },
      async all() {
        return { results: users };
      },
      async run() {
        if (sql.startsWith('UPDATE users SET username = ?, display_name = ? WHERE id = ?')) {
          const [username, display_name, id] = this.params;
          const u = users.find(x => x.id === id);
          if (u) { u.username = username; u.display_name = display_name; }
        }
        return { success: true };
      },
    };
  },
};

const env = { DB: mockDb, ASSETS: { fetch: async () => new Response('ok') } };
const origin = 'https://mastercareforpet.com';
const cookie = 'mc_session=valid-token';

const selfEditResp = await worker.fetch(new Request(`${origin}/api/users/1`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
  body: JSON.stringify({ username: 'admin', password: '', display_name: 'Bui Thien Phu' }),
}), env);

const otherAdminResp = await worker.fetch(new Request(`${origin}/api/users/2`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
  body: JSON.stringify({ username: 'otheradmin', password: '', display_name: 'Hacked' }),
}), env);

const toggleAdminResp = await worker.fetch(new Request(`${origin}/api/users/1/toggle`, {
  method: 'POST',
  headers: { Origin: origin, Cookie: cookie },
}), env);

const dashResp = await worker.fetch(new Request(`${origin}/quan-tri`, {
  method: 'GET',
  headers: { Cookie: cookie },
}), env);
const dashHtml = await dashResp.text();
const scriptMatch = dashHtml.match(/<script>([\\s\\S]*)<\\/script>/);
let jsSyntaxOk = false;
if (scriptMatch) {
  new vm.Script(scriptMatch[1]);
  jsSyntaxOk = true;
}

console.log(JSON.stringify({
  selfEditStatus: selfEditResp.status,
  updatedDisplay: users[0].display_name,
  otherAdminStatus: otherAdminResp.status,
  toggleAdminStatus: toggleAdminResp.status,
  dashStatus: dashResp.status,
  jsSyntaxOk,
  hasHdrDisplayName: dashHtml.includes('id="hdrDisplayName"'),
  dashUpdatedName: dashHtml.includes('Bui Thien Phu'),
}));
"""
    )
    assert res["selfEditStatus"] == 200
    assert res["updatedDisplay"] == "Bui Thien Phu"
    assert res["otherAdminStatus"] == 400
    assert res["toggleAdminStatus"] == 400
    assert res["dashStatus"] == 200
    assert res["jsSyntaxOk"] is True
    assert res["hasHdrDisplayName"] is True
    assert res["dashUpdatedName"] is True


def test_dynamic_categories_rbac_sync_and_delete_guard():
    res = _run_node_esm(
        """
import worker from './cms/src/index.js';

const users = [
  { id: 1, username: 'admin', display_name: 'Admin', role: 'admin', active: 1 },
  { id: 2, username: 'staff1', display_name: 'Staff', role: 'staff', active: 1 },
];
const sessions = {
  'tok-admin': 1,
  'tok-staff': 2,
};
let nextCatId = 3;
const categories = [
  { id: 1, type: 'product', slug: 'phu-kien', name: 'Phụ kiện', icon: '🐾', sort_order: 5, status: 'active' },
  { id: 2, type: 'post', slug: 'tin-tuc', name: 'Tin tức', icon: '', sort_order: 1, status: 'active' },
];
const products = [
  { id: 10, slug: 'ao-cho', title: 'Áo chó', category: 'phu-kien', status: 'active', price_int: 50000 },
];
const posts = [
  { id: 20, slug: 'bai-1', title: 'Bài 1', category: 'Tin tức', status: 'published' },
];

const mockDb = {
  prepare(sql) {
    return {
      params: [],
      bind(...args) { this.params = args; return this; },
      async first() {
        if (sql.includes('FROM sessions s JOIN users u')) {
          const uid = sessions[this.params[0]];
          return users.find(u => u.id === uid) || null;
        }
        if (sql === 'SELECT id FROM categories WHERE type = ? AND slug = ?') {
          const [t, s] = this.params;
          return categories.find(c => c.type === t && c.slug === s) || null;
        }
        if (sql === 'SELECT id FROM categories WHERE type = ? AND slug = ? AND id != ?') {
          const [t, s, id] = this.params;
          return categories.find(c => c.type === t && c.slug === s && c.id !== id) || null;
        }
        if (sql.includes("FROM categories WHERE type = 'post' AND lower(name) = lower(?) AND id != ?")) {
          const [n, id] = this.params;
          return categories.find(c => c.type === 'post' && c.name.toLowerCase() === n.toLowerCase() && c.id !== id) || null;
        }
        if (sql.includes("FROM categories WHERE type = 'post' AND lower(name) = lower(?)")) {
          const [n] = this.params;
          return categories.find(c => c.type === 'post' && c.name.toLowerCase() === n.toLowerCase()) || null;
        }
        if (sql === 'SELECT * FROM categories WHERE id = ?') {
          const found = categories.find(c => c.id === this.params[0]);
          return found ? { ...found } : null;
        }
        if (sql === 'SELECT COUNT(*) as cnt FROM products WHERE category = ?') {
          return { cnt: products.filter(p => p.category === this.params[0]).length };
        }
        if (sql === 'SELECT COUNT(*) as cnt FROM posts WHERE category = ?') {
          return { cnt: posts.filter(p => p.category === this.params[0]).length };
        }
        return null;
      },
      async all() {
        if (sql.includes('FROM categories')) {
          let rows = categories.slice();
          if (sql.includes('type = ?')) rows = rows.filter(c => c.type === this.params[0]);
          if (sql.includes("status = 'active'")) rows = rows.filter(c => c.status === 'active');
          return { results: rows.map(r => ({ ...r })) };
        }
        if (sql === 'SELECT category, COUNT(*) as cnt FROM products GROUP BY category') {
          const m = {};
          for (const p of products) m[p.category] = (m[p.category] || 0) + 1;
          return { results: Object.entries(m).map(([category, cnt]) => ({ category, cnt })) };
        }
        if (sql === 'SELECT category, COUNT(*) as cnt FROM posts GROUP BY category') {
          const m = {};
          for (const p of posts) m[p.category] = (m[p.category] || 0) + 1;
          return { results: Object.entries(m).map(([category, cnt]) => ({ category, cnt })) };
        }
        return { results: [] };
      },
      async run() {
        if (sql.startsWith('INSERT INTO categories')) {
          const [type, slug, name, icon, sort_order, status] = this.params;
          const id = nextCatId++;
          categories.push({ id, type, slug, name, icon, sort_order, status });
          return { meta: { last_row_id: id } };
        }
        if (sql.startsWith('UPDATE categories SET slug = ?')) {
          const [slug, name, icon, sort_order, status, id] = this.params;
          const c = categories.find(x => x.id === id);
          if (c) Object.assign(c, { slug, name, icon, sort_order, status });
          return { success: true };
        }
        if (sql === 'UPDATE products SET category = ? WHERE category = ?') {
          const [nextSlug, oldSlug] = this.params;
          for (const p of products) if (p.category === oldSlug) p.category = nextSlug;
          return { success: true };
        }
        if (sql === 'UPDATE posts SET category = ? WHERE category = ?') {
          const [nextName, oldName] = this.params;
          for (const p of posts) if (p.category === oldName) p.category = nextName;
          return { success: true };
        }
        if (sql === 'DELETE FROM categories WHERE id = ?') {
          const idx = categories.findIndex(c => c.id === this.params[0]);
          if (idx >= 0) categories.splice(idx, 1);
          return { success: true };
        }
        return { success: true };
      },
    };
  },
};

const env = { DB: mockDb, ASSETS: { fetch: async () => new Response('ok') } };
const origin = 'https://mastercareforpet.com';

// Staff can CREATE a new category (forced active)
const staffCreate = await worker.fetch(new Request(`${origin}/api/categories`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-staff' },
  body: JSON.stringify({ type: 'product', name: 'Đồ chơi thú cưng', icon: '🧸', status: 'hidden' }),
}), env);
const staffCreated = await staffCreate.json();

// Staff CANNOT edit or delete
const staffEdit = await worker.fetch(new Request(`${origin}/api/categories/${staffCreated.id}`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-staff' },
  body: JSON.stringify({ name: 'Hacked' }),
}), env);
const staffDel = await worker.fetch(new Request(`${origin}/api/categories/${staffCreated.id}`, {
  method: 'DELETE',
  headers: { Origin: origin, Cookie: 'mc_session=tok-staff' },
}), env);

// Duplicate slug blocked
const dupResp = await worker.fetch(new Request(`${origin}/api/categories`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ type: 'product', name: 'Do choi thu cung' }),
}), env);

// Admin rename product slug & post name -> syncs referencing rows
const adminEditProdCat = await worker.fetch(new Request(`${origin}/api/categories/1`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ slug: 'phu-kien-moi', name: 'Phụ kiện mới' }),
}), env);
const adminEditPostCat = await worker.fetch(new Request(`${origin}/api/categories/2`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ name: 'Tin mới' }),
}), env);

// Admin cannot delete category in use (409)
const delInUse = await worker.fetch(new Request(`${origin}/api/categories/1`, {
  method: 'DELETE',
  headers: { Origin: origin, Cookie: 'mc_session=tok-admin' },
}), env);

// Admin can delete unused category (200)
const delUnused = await worker.fetch(new Request(`${origin}/api/categories/${staffCreated.id}`, {
  method: 'DELETE',
  headers: { Origin: origin, Cookie: 'mc_session=tok-admin' },
}), env);

// Public GET returns active categories
const pubListResp = await worker.fetch(new Request(`${origin}/api/categories?type=product`), env);
const pubList = await pubListResp.json();

// Admin CSRF missing Content-Type blocked (415)
const badCt = await worker.fetch(new Request(`${origin}/api/categories`, {
  method: 'POST',
  headers: { Origin: origin, Cookie: 'mc_session=tok-admin' },
  body: 'name=abc',
}), env);

console.log(JSON.stringify({
  staffCreateStatus: staffCreate.status,
  staffCreatedSlug: staffCreated.slug,
  staffForcedActive: staffCreated.status === 'active',
  staffEditStatus: staffEdit.status,
  staffDelStatus: staffDel.status,
  dupStatus: dupResp.status,
  adminEditProdCatStatus: adminEditProdCat.status,
  productCatSynced: products[0].category,
  adminEditPostCatStatus: adminEditPostCat.status,
  postCatSynced: posts[0].category,
  delInUseStatus: delInUse.status,
  delUnusedStatus: delUnused.status,
  pubListCount: pubList.length,
  badCtStatus: badCt.status,
}));
"""
    )
    assert res["staffCreateStatus"] == 200
    assert res["staffCreatedSlug"] == "do-choi-thu-cung"
    assert res["staffForcedActive"] is True
    assert res["staffEditStatus"] == 403
    assert res["staffDelStatus"] == 403
    assert res["dupStatus"] == 409
    assert res["adminEditProdCatStatus"] == 200
    assert res["productCatSynced"] == "phu-kien-moi"
    assert res["adminEditPostCatStatus"] == 200
    assert res["postCatSynced"] == "Tin mới"
    assert res["delInUseStatus"] == 409
    assert res["delUnusedStatus"] == 200
    assert res["pubListCount"] == 1
    assert res["badCtStatus"] == 415


def test_post_creation_guards_and_editor_fixes():
    res = _run_node_esm(
        """
import vm from 'node:vm';
import worker from './cms/src/index.js';
import { sanitizeHtml } from './cms/src/product-page.js';

const users = [
  { id: 1, username: 'admin', display_name: 'Admin', role: 'admin', active: 1 },
  { id: 2, username: 'staff1', display_name: 'Staff', role: 'staff', active: 1 },
];
const sessions = { 'tok-admin': 1, 'tok-staff': 2 };
const categories = [
  { id: 1, type: 'post', slug: 'tin-tuc', name: 'Tin tức', icon: '', sort_order: 1, status: 'active' },
  { id: 2, type: 'post', slug: 'an-cu', name: 'Chuyên mục ẩn', icon: '', sort_order: 2, status: 'hidden' },
];
let nextPostId = 3;
const posts = [
  {
    id: 1,
    slug: 'benh-parvo-o-cho',
    title: 'Bệnh Parvo ở chó',
    category: 'Chuyên mục ẩn',
    content_html: '<p>Nội dung bài viết đầy đủ với từ khóa bệnh parvo ở chó.</p><img src="/media/a.webp" alt="parvo very long attr ' + 'x'.repeat(1460) + '">',
    cover_image_url: '/media/a.webp',
    cover_image_alt: 'parvo',
    focus_keyword: 'bệnh parvo ở chó',
    seo_title: '',
    meta_description: '',
    seo_score: 0,
    readability_status: 'ok',
    status: 'published',
    author_id: 1,
    created_at: '2026-12-01',
    updated_at: '2026-12-01',
  },
  {
    id: 2,
    slug: 'nhap-rong',
    title: 'Nháp rỗng',
    category: 'Tin tức',
    content_html: '<p><br></p>',
    cover_image_url: null,
    cover_image_alt: '',
    focus_keyword: '',
    seo_title: '',
    meta_description: '',
    seo_score: 0,
    readability_status: 'ok',
    status: 'draft',
    author_id: 2,
    created_at: '2026-12-02',
    updated_at: '2026-12-02',
  },
];

function makeMockDb() {
  return {
    prepare(sql) {
      return {
        params: [],
        bind(...args) { this.params = args; return this; },
        async first() {
          if (sql.includes('FROM sessions s')) {
            const uid = sessions[this.params[0]];
            return users.find(u => u.id === uid) || null;
          }
          if (sql.includes('FROM posts WHERE id = ?')) {
            return posts.find(p => p.id === this.params[0]) || null;
          }
          if (sql.includes('FROM posts WHERE slug = ? AND id != ?')) {
            return posts.find(p => p.slug === this.params[0] && p.id !== this.params[1]) || null;
          }
          if (sql.includes('FROM posts WHERE slug = ?')) {
            return posts.find(p => p.slug === this.params[0]) || null;
          }
          return null;
        },
        async all() {
          if (sql.includes('FROM categories')) {
            return { results: categories.filter(c => c.type === 'post') };
          }
          if (sql.includes('FROM posts p')) {
            return {
              results: posts.filter(p => p.status === 'published').map(p => ({
                ...p,
                content_preview: p.content_html.slice(0, 1500),
                author_name: 'Admin',
              })),
            };
          }
          return { results: [] };
        },
        async run() {
          if (sql.startsWith('INSERT INTO posts')) {
            const [slug, title, category, content_html, cover_image_url, cover_image_alt, focus_keyword, seo_title, meta_description, seo_score, readability_status, status, author_id] = this.params;
            const id = nextPostId++;
            posts.push({ id, slug, title, category, content_html, cover_image_url, cover_image_alt, focus_keyword, seo_title, meta_description, seo_score, readability_status, status, author_id });
            return { success: true, meta: { last_row_id: id } };
          }
          if (sql.startsWith('UPDATE posts SET slug = ?')) {
            const [slug, title, category, content_html, cover_image_url, cover_image_alt, focus_keyword, seo_title, meta_description, seo_score, readability_status, status, id] = this.params;
            const p = posts.find(x => x.id === id);
            if (p) Object.assign(p, { slug, title, category, content_html, cover_image_url, cover_image_alt, focus_keyword, seo_title, meta_description, seo_score, readability_status, status });
            return { success: true };
          }
          if (sql.startsWith("UPDATE posts SET status = 'published'")) {
            const [seo_score, readability_status, id] = this.params;
            const p = posts.find(x => x.id === id);
            if (p) Object.assign(p, { status: 'published', seo_score, readability_status });
            return { success: true };
          }
          return { success: true };
        },
      };
    },
  };
}

const origin = 'https://mastercareforpet.com';
const env = { DB: makeMockDb(), ASSETS: { fetch: async () => new Response('ok') } };

const h1Demoted = sanitizeHtml('<h1>Tiêu đề phụ</h1><p>abc</p>');

const emptyPub = await worker.fetch(new Request(`${origin}/api/posts`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ title: 'Bài rỗng', category: 'Tin tức', content_html: '<p><br></p>', status: 'published' }),
}), env);

const emptyDraft = await worker.fetch(new Request(`${origin}/api/posts`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ title: 'Nháp chỉ có tiêu đề', category: 'Tin tức', content_html: '', status: 'draft', cover_image_url: 'javascript:alert(1)' }),
}), env);
const createdDraft = await emptyDraft.json();
const savedDraftObj = posts.find(p => p.id === createdDraft.id);

const badCatResp = await worker.fetch(new Request(`${origin}/api/posts`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ title: 'Test', category: 'Khong ton tai', content_html: '<p>Co noi dung</p>', status: 'draft' }),
}), env);

const staffLegacySlug = await worker.fetch(new Request(`${origin}/api/posts/1`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-staff' },
  body: JSON.stringify({ title: 'Bệnh Parvo ở chó', slug: 'slug-moi', category: 'Chuyên mục ẩn', content_html: '<p>Noi dung</p>', status: 'published' }),
}), env);

const adminLegacyLocked = await worker.fetch(new Request(`${origin}/api/posts/1`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ title: 'Bệnh Parvo ở chó', slug: 'slug-moi', category: 'Chuyên mục ẩn', content_html: '<p>Noi dung</p>', status: 'published' }),
}), env);

const adminLegacyUnlocked = await worker.fetch(new Request(`${origin}/api/posts/1`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ title: 'Bệnh Parvo ở chó', slug: 'slug-moi', unlock_legacy_slug: true, category: 'Chuyên mục ẩn', content_html: '<p>Noi dung</p>', status: 'published' }),
}), env);

const pubEmptyDraft = await worker.fetch(new Request(`${origin}/api/posts/2/publish`, {
  method: 'POST',
  headers: { Origin: origin, Cookie: 'mc_session=tok-staff' },
}), env);

const pubList = await (await worker.fetch(new Request(`${origin}/api/posts`), env)).json();

const trailSlash = await worker.fetch(new Request(`${origin}/bai-viet/slug-moi/`, { redirect: 'manual' }), env);

// Oversized upload error message reflects R2 (5MB) vs D1 (1.5MB)
const bigBytes = new Uint8Array(1550 * 1024);
bigBytes[0] = 0x89; bigBytes[1] = 0x50; bigBytes[2] = 0x4e; bigBytes[3] = 0x47;
bigBytes[4] = 0x0d; bigBytes[5] = 0x0a; bigBytes[6] = 0x1a; bigBytes[7] = 0x0a;
const bigB64 = Buffer.from(bigBytes).toString('base64');
const bigD1 = await (await worker.fetch(new Request(`${origin}/api/upload`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok-admin' },
  body: JSON.stringify({ filename: 'big.png', data_base64: bigB64 }),
}), env)).json();

const dashResp = await worker.fetch(new Request(`${origin}/quan-tri`, { headers: { Cookie: 'mc_session=tok-admin' } }), env);
const dashHtml = await dashResp.text();
const scriptMatch = dashHtml.match(/<script>([\\s\\S]*)<\\/script>/);
let jsSyntaxOk = false;
if (scriptMatch) {
  new vm.Script(scriptMatch[1]);
  jsSyntaxOk = true;
}

console.log(JSON.stringify({
  h1Demoted,
  emptyPubStatus: emptyPub.status,
  emptyDraftStatus: emptyDraft.status,
  draftCoverCleared: savedDraftObj?.cover_image_url === null,
  badCatStatus: badCatResp.status,
  staffLegacySlugStatus: staffLegacySlug.status,
  adminLegacyLockedStatus: adminLegacyLocked.status,
  adminLegacyUnlockedStatus: adminLegacyUnlocked.status,
  pubEmptyDraftStatus: pubEmptyDraft.status,
  previewNoHtml: !String(pubList[0]?.content_preview || '').includes('<img'),
  trailSlashStatus: trailSlash.status,
  trailSlashLoc: trailSlash.headers.get('Location'),
  bigD1Error: bigD1.error,
  jsSyntaxOk,
  hasPasteUpload: dashHtml.includes('convertInlineDataImagesInEditor'),
  hasUnlockSlug: dashHtml.includes('unlockLegacySlug'),
  hasLiveDomain: dashHtml.includes('https://mastercareforpet.com/bai-viet/bai-viet'),
  noMainDomainHardcode: !dashHtml.includes('https://main.mastercareforpet.com/bai-viet/'),
}));
"""
    )
    assert res["h1Demoted"] == "<h2>Tiêu đề phụ</h2><p>abc</p>"
    assert res["emptyPubStatus"] == 400
    assert res["emptyDraftStatus"] == 200
    assert res["draftCoverCleared"] is True
    assert res["badCatStatus"] == 400
    assert res["staffLegacySlugStatus"] == 403
    assert res["adminLegacyLockedStatus"] == 400
    assert res["adminLegacyUnlockedStatus"] == 200
    assert res["pubEmptyDraftStatus"] == 400
    assert res["previewNoHtml"] is True
    assert res["trailSlashStatus"] == 301
    assert res["trailSlashLoc"] == "https://mastercareforpet.com/bai-viet/slug-moi"
    assert "1.5MB" in res["bigD1Error"]
    assert res["jsSyntaxOk"] is True
    assert res["hasPasteUpload"] is True
    assert res["hasUnlockSlug"] is True
    assert res["hasLiveDomain"] is True
    assert res["noMainDomainHardcode"] is True


def test_ai_writer_module_and_endpoints():
    res = _run_node_esm(
        """
import vm from 'node:vm';
import worker from './cms/src/index.js';
import {
  isSafePublicHttpUrl,
  extractArticleFromHtml,
  parseAndSanitizeAiJson,
  isAllowedPexelsImageUrl,
} from './cms/src/ai-writer.js';

const ssrfChecks = {
  blockLocalhost: !isSafePublicHttpUrl('http://localhost/secret'),
  blockLoopback: !isSafePublicHttpUrl('http://127.0.0.1/api'),
  blockMeta: !isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data'),
  blockLan: !isSafePublicHttpUrl('http://192.168.1.10/admin'),
  blockDecimalIp: !isSafePublicHttpUrl('http://2130706433/'),
  blockHexIp: !isSafePublicHttpUrl('http://0x7f000001/'),
  blockIpv6: !isSafePublicHttpUrl('http://[::1]/'),
  blockPort: !isSafePublicHttpUrl('https://example.com:8080/post'),
  allowPublic: isSafePublicHttpUrl('https://mastercareforpet.com/tin-tuc.html'),
  pexelsAllow: isAllowedPexelsImageUrl('https://images.pexels.com/photos/1/dog.jpeg'),
  flickrAllow: isAllowedPexelsImageUrl('https://live.staticflickr.com/65535/123_b.jpg'),
  wikimediaAllow: isAllowedPexelsImageUrl('https://upload.wikimedia.org/wikipedia/commons/a/ab/dog.jpg'),
  openverseAllow: isAllowedPexelsImageUrl('https://api.openverse.org/v1/images/abc/thumb/'),
  pexelsBlockEvil: !isAllowedPexelsImageUrl('https://evil.com/photos/1/dog.jpeg'),
  pexelsBlockHttp: !isAllowedPexelsImageUrl('http://images.pexels.com/photos/1/dog.jpeg'),
};

const sampleHtml = `
  <html><head><title>Title Fallback</title><meta property="og:title" content="Cách tắm cho chó Poodle đúng chuẩn"></head>
  <body>
    <nav>Menu linh tinh khong can lay</nav>
    <article>
      <h2>Chuẩn bị trước khi tắm</h2>
      <p>Chó Poodle có bộ lông xoăn đặc trưng nên cần chải gỡ rối kỹ trước khi làm ướt lông để tránh vón cục khó xử lý.</p>
      <h2>Các bước tắm sạch thơm</h2>
      <p>Dùng nước ấm và sữa tắm dịu nhẹ chuyên dụng cho da nhạy cảm của chó Poodle, xả sạch bọt rồi sấy khô hoàn toàn.</p>
    </article>
    <footer>Footer ban quyen</footer>
  </body></html>
`;
const extracted = extractArticleFromHtml(sampleHtml, 'https://example.com/poodle');

const allowedLinks = [
  { type: 'product', title: 'Sữa tắm Poodle MasterCare', url: '/san-pham/sua-tam-poodle.html', price_text: '392.000₫' },
  { type: 'post', title: 'Chăm sóc Poodle khỏe mạnh', url: '/posts/cach-cham-soc-cho-poodle-khoe-manh.html' },
];
const rawAi = '```json\\n' + JSON.stringify({
  title: 'Cách tắm cho chó Poodle tại nhà',
  slug: 'cach-tam-cho-poodle',
  focus_keyword: 'tắm cho chó poodle',
  seo_title: 'Cách tắm cho chó Poodle mềm mượt',
  meta_description: 'Hướng dẫn chi tiết cách tắm cho chó Poodle đúng chuẩn tại nhà giúp giữ lông mềm mượt và khử mùi hôi hiệu quả suốt cả tuần.',
  image_query_en: 'poodle bath grooming',
  content_html: '<h1>Tieu de trung</h1><h2>Bước 1</h2><p>Chọn <a href="/san-pham/sua-tam-poodle.html">sữa tắm Poodle</a> và tránh <a href="https://spam.evil/x">link rác</a> hoặc <a href="/san-pham/bia-dat.html">link bịa</a>.</p><script>alert(1)</script>',
}) + '\\n```';
const parsedAi = parseAndSanitizeAiJson(rawAi, { allowedLinks, includeRelatedBlock: true });

const users = [{ id: 1, username: 'staff1', display_name: 'Staff', role: 'staff', active: 1 }];
const products = [
  { slug: 'sua-tam-poodle', title: 'Sữa Tắm Chó Poodle MasterCare', category: 'sua-tam-nuoc-hoa', price_int: 392000, image_url: '/assets/images/products/poodle.jpg' },
  { slug: 'bat-an-inox', title: 'Bát ăn Inox', category: 'phu-kien', price_int: 45000, image_url: '/assets/images/products/bowl.jpg' },
];
const posts = [
  { slug: 'cach-cham-soc-cho-poodle-khoe-manh', title: 'Cách chăm sóc chó Poodle khỏe mạnh', category: 'Bí quyết chăm sóc', focus_keyword: 'chăm sóc chó poodle' },
];
const mockDb = {
  prepare(sql) {
    return {
      params: [],
      bind(...args) { this.params = args; return this; },
      async first() {
        if (sql.includes('FROM sessions s')) return users[0];
        return null;
      },
      async all() {
        if (sql.includes('FROM products')) return { results: products };
        if (sql.includes('FROM posts')) return { results: posts };
        return { results: [] };
      },
      async run() { return { success: true }; },
    };
  },
};

const origin = 'https://mastercareforpet.com';
const env = {
  DB: mockDb,
  GEMINI_API_KEY: 'AIzaSecretNeverExpose',
  PEXELS_API_KEY: 'pexelsSecretNeverExpose',
  ASSETS: { fetch: async () => new Response('ok') },
};

const unauth = await worker.fetch(new Request(`${origin}/api/ai/status`), env);
const statusText = await (await worker.fetch(new Request(`${origin}/api/ai/status`, {
  headers: { Cookie: 'mc_session=tok' },
}), env)).text();
const statusObj = JSON.parse(statusText);

const ssrfResp = await worker.fetch(new Request(`${origin}/api/ai/extract-url`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok' },
  body: JSON.stringify({ url: 'http://127.0.0.1/admin' }),
}), env);

const badImgResp = await worker.fetch(new Request(`${origin}/api/ai/import-image`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok' },
  body: JSON.stringify({ url: 'https://evil.com/a.jpg' }),
}), env);

const matchResp = await (await worker.fetch(new Request(`${origin}/api/ai/match-links`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok' },
  body: JSON.stringify({ query: 'tắm cho chó poodle', category: 'Bí quyết chăm sóc' }),
}), env)).json();

const promptResp = await (await worker.fetch(new Request(`${origin}/api/ai/build-prompt`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok' },
  body: JSON.stringify({
    source_title: extracted.title,
    source_text: extracted.text,
    category: 'Bí quyết chăm sóc',
    focus_keyword: 'hướng dẫn chi tiết cách tắm cho chó poodle tại nhà cực kỳ sạch thơm',
    selected_links: matchResp.all,
  }),
}), env)).json();

const parseResp = await (await worker.fetch(new Request(`${origin}/api/ai/parse-json`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok' },
  body: JSON.stringify({ raw_json: rawAi, selected_links: allowedLinks, include_related_block: true }),
}), env)).json();

const noKeyGenResp = await worker.fetch(new Request(`${origin}/api/ai/generate`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=tok' },
  body: JSON.stringify({ source_text: 'noi dung mau' }),
}), { ...env, GEMINI_API_KEY: '' });

const dashHtml = await (await worker.fetch(new Request(`${origin}/quan-tri`, {
  headers: { Cookie: 'mc_session=tok' },
}), env)).text();
const scriptMatch = dashHtml.match(/<script>([\\s\\S]*)<\\/script>/);
let jsSyntaxOk = false;
if (scriptMatch) {
  new vm.Script(scriptMatch[1]);
  jsSyntaxOk = true;
}

console.log(JSON.stringify({
  ssrfChecks,
  extractedTitle: extracted.title,
  extractedNoNav: !extracted.text.includes('Menu linh tinh'),
  parsedKeepsRealLink: parsedAi.content_html.includes('/san-pham/sua-tam-poodle.html'),
  parsedStripsSpamLink: !parsedAi.content_html.includes('spam.evil') && parsedAi.content_html.includes('link rác'),
  parsedStripsFakeLink: !parsedAi.content_html.includes('bia-dat.html') && parsedAi.content_html.includes('link bịa'),
  parsedNoScript: !parsedAi.content_html.includes('<script'),
  parsedNoH1: !parsedAi.content_html.includes('<h1'),
  parsedHasRelatedBlock: parsedAi.content_html.includes('Sản phẩm MasterCare gợi ý liên quan'),
  unauthStatus: unauth.status,
  statusNoKeyLeak: !statusText.includes('AIzaSecret') && !statusText.includes('pexelsSecret'),
  statusReadyFlags: statusObj.gemini_ready === true && statusObj.pexels_ready === true,
  ssrfApiStatus: ssrfResp.status,
  badImgApiStatus: badImgResp.status,
  topProductSlug: matchResp.products?.[0]?.slug,
  promptHasRealUrl: String(promptResp.prompt || '').includes('/san-pham/sua-tam-poodle.html'),
  promptRequiresCodeBlock: String(promptResp.prompt || '').includes('```json'),
  promptShrinksLongKw: String(promptResp.prompt || '').includes('TỰ RÚT GỌN'),
  parseOk: parseResp.ok === true && parseResp.seo_score > 0,
  noKeyGenStatus: noKeyGenResp.status,
  jsSyntaxOk,
  hasAiModal: dashHtml.includes('openAiModal') && dashHtml.includes('aiApplyToEditor') && dashHtml.includes('aiGenerateAuto'),
  hasStickyAndBoundedEditor: dashHtml.includes('position:sticky;top:0') && dashHtml.includes('max-height:520px') && dashHtml.includes('toggleEditorExpand'),
  hasQuickGoogleLinks: dashHtml.includes('lnkGoogleFree') && dashHtml.includes('lnkGoogleAll'),
  noLongTitleKwAutofill: !dashHtml.includes('d.title.slice(0, 50)'),
}));
"""
    )
    assert all(res["ssrfChecks"].values()), f"SSRF check failed: {res['ssrfChecks']}"
    assert res["extractedTitle"] == "Cách tắm cho chó Poodle đúng chuẩn"
    assert res["extractedNoNav"] is True
    assert res["parsedKeepsRealLink"] is True
    assert res["parsedStripsSpamLink"] is True
    assert res["parsedStripsFakeLink"] is True
    assert res["parsedNoScript"] is True
    assert res["parsedNoH1"] is True
    assert res["parsedHasRelatedBlock"] is True
    assert res["unauthStatus"] == 401
    assert res["statusNoKeyLeak"] is True
    assert res["statusReadyFlags"] is True
    assert res["ssrfApiStatus"] == 400
    assert res["badImgApiStatus"] == 400
    assert res["topProductSlug"] == "sua-tam-poodle"
    assert res["promptHasRealUrl"] is True
    assert res["promptRequiresCodeBlock"] is True
    assert res["promptShrinksLongKw"] is True
    assert res["parseOk"] is True
    assert res["noKeyGenStatus"] == 400
    assert res["jsSyntaxOk"] is True
    assert res["hasAiModal"] is True
    assert res["hasStickyAndBoundedEditor"] is True
    assert res["hasQuickGoogleLinks"] is True
    assert res["noLongTitleKwAutofill"] is True


def test_vietnamese_density_media_library_and_image_editor():
    res = _run_node_esm(
        """
import vm from 'node:vm';
import worker from './cms/src/index.js';
import { analyzePostSeo } from './cms/src/seo-analyzer.js';
import { sanitizeHtml } from './cms/src/product-page.js';

const kw = 'cát vệ sinh cho mèo';
// Build ~1153-word Vietnamese-style body with exactly 7 occurrences (~165 words/hit)
const filler = 'hạt đậu nành ít bụi vón cục tốt giữ nhà luôn sạch sẽ thông thoáng an toàn ';
const block160 = filler.repeat(10); // ~160 words
const bodyNatural = '<p>' + Array(7).fill(kw + ' ' + block160).join(' ') + '</p>';
const seoNatural = analyzePostSeo({ title: kw, focus_keyword: kw, content_html: bodyNatural });
const densityNatural = seoNatural.seo_checks.find(c => c.id === 'kw_density');

// Stuffing: ~25 occurrences in ~500 words (< 60 words/hit) -> bad
const bodyStuff = '<p>' + Array(25).fill(kw + ' tốt rẻ đẹp dễ dùng ').join(' ') + '</p>';
const seoStuff = analyzePostSeo({ title: kw, focus_keyword: kw, content_html: bodyStuff });
const densityStuff = seoStuff.seo_checks.find(c => c.id === 'kw_density');

// Sanitizer preserves figure classes, img alt, figcaption
const figHtml = sanitizeHtml('<figure class="mc-fig-md mc-align-center"><img src="/media/posts/a.webp" alt="cát mèo" title="cát mèo"><figcaption>Chú thích ảnh</figcaption></figure>');

const users = [{ id: 1, username: 'admin', display_name: 'Admin', role: 'admin', active: 1 }];
const mediaRows = [
  { key: 'posts/2026-12/abc123.webp', content_type: 'image/webp', size_bytes: 24500, created_at: '2026-12-22 10:00:00' },
];
const mockDb = {
  prepare(sql) {
    return {
      params: [],
      bind(...args) { this.params = args; return this; },
      async first() {
        if (sql.includes('FROM sessions s')) return users[0];
        return null;
      },
      async all() {
        if (sql.includes('FROM media')) return { results: mediaRows };
        return { results: [] };
      },
      async run() { return { success: true }; },
    };
  },
};

const origin = 'https://mastercareforpet.com';
const env = { DB: mockDb, ASSETS: { fetch: async () => new Response('ok') } };

const mediaUnauth = await worker.fetch(new Request(`${origin}/api/media`), env);
const mediaAuthed = await (await worker.fetch(new Request(`${origin}/api/media`, {
  headers: { Cookie: 'mc_session=tok' },
}), env)).json();

const dashHtml = await (await worker.fetch(new Request(`${origin}/quan-tri`, {
  headers: { Cookie: 'mc_session=tok' },
}), env)).text();
const scriptMatch = dashHtml.match(/<script>([\\s\\S]*)<\\/script>/);
let jsSyntaxOk = false;
if (scriptMatch) {
  new vm.Script(scriptMatch[1]);
  jsSyntaxOk = true;
}

console.log(JSON.stringify({
  naturalStatus: densityNatural?.status,
  naturalDetail: densityNatural?.detail,
  stuffStatus: densityStuff?.status,
  figKept: figHtml.includes('class="mc-fig-md mc-align-center"') && figHtml.includes('<figcaption>Chú thích ảnh</figcaption>'),
  mediaUnauthStatus: mediaUnauth.status,
  mediaCount: Array.isArray(mediaAuthed) ? mediaAuthed.length : -1,
  mediaUrl: mediaAuthed?.[0]?.url,
  jsSyntaxOk,
  hasMediaPanel: dashHtml.includes('mediaPanelCard') && dashHtml.includes('loadUploadedMediaPanel'),
  hasImgInspector: dashHtml.includes('imgInspector') && dashHtml.includes('applyImgInspector'),
  hasLinkInspector: dashHtml.includes('linkInspector') && dashHtml.includes('applyLinkInspector'),
  hasKwHighlight: dashHtml.includes('toggleKwHighlight') && dashHtml.includes('stripKwHighlightsInNode'),
  hasHtmlMode: dashHtml.includes('toggleHtmlSource'),
  hasLocalDraft: dashHtml.includes('mc_post_draft_v1') && dashHtml.includes('checkLocalDraftRestore'),
  noNativeDialogs: !/(?<![a-zA-Z0-9_])(?:alert|confirm|prompt)\\s*\\(/.test(scriptMatch ? scriptMatch[1] : ''),
  hasCustomDialogs: dashHtml.includes('id="mcToastStack"') && dashHtml.includes('id="mcConfirmModal"') && dashHtml.includes('id="imgUrlModal"'),
  hasInsertFirstEditLater: dashHtml.includes('data-mc-new-img') && dashHtml.includes('data-mc-new-link'),
}));
"""
    )
    assert res["naturalStatus"] == "good", f"Expected natural Vietnamese density good, got {res}"
    assert res["stuffStatus"] == "bad", f"Expected keyword stuffing bad, got {res}"
    assert res["figKept"] is True
    assert res["mediaUnauthStatus"] == 401
    assert res["mediaCount"] == 1
    assert res["mediaUrl"] == "/media/posts/2026-12/abc123.webp"
    assert res["jsSyntaxOk"] is True
    assert res["hasMediaPanel"] is True
    assert res["hasImgInspector"] is True
    assert res["hasLinkInspector"] is True
    assert res["hasKwHighlight"] is True
    assert res["hasHtmlMode"] is True
    assert res["hasLocalDraft"] is True
    assert res["noNativeDialogs"] is True
    assert res["hasCustomDialogs"] is True
    assert res["hasInsertFirstEditLater"] is True


def test_ai_per_user_encrypted_gemini_key_and_model_test():
    res = _run_node_esm(
        """
import vm from 'node:vm';
import worker from './cms/src/index.js';

const users = [
  { id: 1, username: 'admin', display_name: 'Admin', role: 'admin', active: 1, gemini_api_key_enc: null, gemini_key_mask: '', gemini_model: '', gemini_key_updated_at: null },
  { id: 2, username: 'staff1', display_name: 'Staff One', role: 'staff', active: 1, gemini_api_key_enc: null, gemini_key_mask: '', gemini_model: '', gemini_key_updated_at: null },
];
let rateLimitWrites = 0;

function findUserById(id) {
  return users.find(u => u.id === Number(id)) || null;
}

const mockDb = {
  prepare(sql) {
    return {
      params: [],
      bind(...args) { this.params = args; return this; },
      async first() {
        if (sql.includes('FROM sessions s')) {
          return this.params[0] === 'staff_tok' ? users[1] : users[0];
        }
        if (sql.includes('FROM users WHERE id = ?')) {
          const u = findUserById(this.params[0]);
          return u ? { ...u } : null;
        }
        return null;
      },
      async all() {
        if (sql.includes('FROM users ORDER BY id')) {
          return {
            results: users.map(u => ({
              id: u.id,
              username: u.username,
              display_name: u.display_name,
              role: u.role,
              active: u.active,
              has_gemini_key: u.gemini_api_key_enc ? 1 : 0,
              gemini_key_mask: u.gemini_key_mask,
              gemini_model: u.gemini_model,
            })),
          };
        }
        return { results: [] };
      },
      async run() {
        if (sql.includes('rate_limits')) rateLimitWrites++;
        if (sql.includes('UPDATE users SET gemini_api_key_enc = ?, gemini_key_mask = ?, gemini_model = ?')) {
          const u = findUserById(this.params[3]);
          if (u) {
            u.gemini_api_key_enc = this.params[0];
            u.gemini_key_mask = this.params[1];
            u.gemini_model = this.params[2];
            u.gemini_key_updated_at = '2026-12-22 14:00:00';
          }
        } else if (sql.includes('UPDATE users SET gemini_model = ? WHERE id = ?')) {
          const u = findUserById(this.params[1]);
          if (u) u.gemini_model = this.params[0];
        } else if (sql.includes('UPDATE users SET gemini_api_key_enc = NULL')) {
          const u = findUserById(this.params[0]);
          if (u) {
            u.gemini_api_key_enc = null;
            u.gemini_key_mask = '';
            u.gemini_model = '';
            u.gemini_key_updated_at = null;
          }
        }
        return { success: true };
      },
    };
  },
};

const captured = { geminiHeader: '', geminiUrl: '', modelsHeader: '', generateModel: '' };
const origFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes('generativelanguage.googleapis.com/v1beta/models?')) {
    captured.modelsHeader = opts.headers?.['x-goog-api-key'] || '';
    if (captured.modelsHeader === 'AIzaInvalidKeyForTest999') {
      return new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      models: [
        {
          name: 'models/gemini-2.5-flash',
          displayName: 'Gemini 2.5 Flash',
          description: 'Fast multimodal model',
          version: '2.5',
          inputTokenLimit: 1048576,
          outputTokenLimit: 65536,
          thinking: true,
          supportedGenerationMethods: ['generateContent', 'countTokens'],
        },
        {
          name: 'models/gemini-2.5-pro',
          displayName: 'Gemini 2.5 Pro',
          description: 'High quality reasoning model',
          version: '2.5',
          inputTokenLimit: 1048576,
          outputTokenLimit: 65536,
          thinking: true,
          supportedGenerationMethods: ['generateContent', 'countTokens'],
        },
        {
          name: 'models/gemini-2.0-flash',
          displayName: 'Gemini 2.0 Flash',
          description: 'Stable fast model',
          version: '2.0',
          inputTokenLimit: 1048576,
          outputTokenLimit: 8192,
          supportedGenerationMethods: ['generateContent'],
        },
        {
          name: 'models/gemini-embedding-001',
          displayName: 'Embedding',
          supportedGenerationMethods: ['generateContent'],
        },
      ],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  if (u.includes('generativelanguage.googleapis.com/v1beta/models/') && u.includes(':generateContent')) {
    captured.geminiUrl = u;
    captured.geminiHeader = opts.headers?.['x-goog-api-key'] || '';
    const m = u.match(/models\\/([^:]+):generateContent/);
    captured.generateModel = m ? decodeURIComponent(m[1]) : '';
    const bodyObj = JSON.parse(opts.body || '{}');
    if (bodyObj.generationConfig?.responseMimeType !== 'application/json' && captured.generateModel === 'gemini-2.5-flash' && globalThis.__simulateFlash429) {
      return new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429, headers: { 'Content-Type': 'application/json' } });
    }
    if (bodyObj.generationConfig?.responseMimeType === 'application/json') {
      return new Response(JSON.stringify({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                title: 'Bài test key cá nhân',
                slug: 'bai-test-key-ca-nhan',
                focus_keyword: 'chó poodle',
                seo_title: 'Chó Poodle chăm sóc chuẩn SEO tại nhà',
                meta_description: 'Hướng dẫn chăm sóc chó poodle khỏe mạnh lông mượt đúng chuẩn tại nhà với các bước đơn giản dễ làm nhất.',
                image_query_en: 'poodle care',
                content_html: '<h2>Chăm sóc chó poodle</h2><p>Chó poodle cần được tắm và chải lông đều đặn.</p>',
              }),
            }],
          },
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'OK' }] } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  return origFetch(url, opts);
};

const origin = 'https://mastercareforpet.com';
const envNoSecret = { DB: mockDb, ASSETS: { fetch: async () => new Response('ok') } };
const env = { DB: mockDb, USER_KEY_SECRET: 'test-master-secret-for-aes-gcm-32bytes!', ASSETS: { fetch: async () => new Response('ok') } };
const staffGeminiKey = 'AIzaStaffSavedKeySecretValue2345';

// 1. CSRF check
const csrfResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  method: 'PUT',
  headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ api_key: staffGeminiKey }),
}), env);

// 2. Fail closed when USER_KEY_SECRET missing
const noSecretResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ api_key: staffGeminiKey, model: 'gemini-2.5-pro' }),
}), envNoSecret);

// 3. Bad key & bad model rejected
const badKeyResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ api_key: 'bad key spaces', model: 'gemini-2.5-flash' }),
}), env);
const badModelResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ api_key: staffGeminiKey, model: '../evil' }),
}), env);

// 4. Staff saves encrypted key + preferred model
const saveResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  method: 'PUT',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ api_key: staffGeminiKey, model: 'gemini-2.5-pro' }),
}), env);
const saveText = await saveResp.text();
const storedEnc = users[1].gemini_api_key_enc || '';

// 5. GET /api/me/gemini-key & GET /api/users never expose raw key
const meKeyText = await (await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  headers: { Cookie: 'mc_session=staff_tok' },
}), env)).text();
const meKeyJson = JSON.parse(meKeyText);

const adminUsersText = await (await worker.fetch(new Request(`${origin}/api/users`, {
  headers: { Cookie: 'mc_session=admin_tok' },
}), env)).text();
const adminUsersJson = JSON.parse(adminUsersText);

// 6. Test key & model endpoint (invalid key, unsupported model, valid saved key)
const testBadKeyResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key/test`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ api_key: 'AIzaInvalidKeyForTest999', model: 'gemini-2.5-flash' }),
}), env);
const testBadModelResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key/test`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ model: 'gemini-9.9-unknown' }),
}), env);
const testBadModelJson = await testBadModelResp.json();
const testOkResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key/test`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ model: 'gemini-2.5-pro' }),
}), env);
const testOkText = await testOkResp.text();
const testOkJson = JSON.parse(testOkText);

// 7. /api/ai/status & /api/ai/generate automatically use staff saved encrypted key & model
const statusJson = await (await worker.fetch(new Request(`${origin}/api/ai/status`, {
  headers: { Cookie: 'mc_session=staff_tok' },
}), env)).json();
const genResp = await worker.fetch(new Request(`${origin}/api/ai/generate`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ source_text: 'noi dung tham khao ve cho poodle' }),
}), env);
const genText = await genResp.text();
const genJson = JSON.parse(genText);
const genModelCaptured = captured.generateModel;

// 7b. Benchmark all writing models: skip 429 flash and auto-apply best working model (gemini-2.5-pro)
globalThis.__simulateFlash429 = true;
const benchResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key/test-models`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: 'mc_session=staff_tok' },
  body: JSON.stringify({ auto_apply: true }),
}), env);
const benchText = await benchResp.text();
const benchJson = JSON.parse(benchText);
const modelAfterBench = users[1].gemini_model;
globalThis.__simulateFlash429 = false;

// 8. Delete staff key
const delResp = await worker.fetch(new Request(`${origin}/api/me/gemini-key`, {
  method: 'DELETE',
  headers: { Origin: origin, Cookie: 'mc_session=staff_tok' },
}), env);

// 9. Dashboard HTML + JS syntax + old BYOK inputs removed
const dashHtml = await (await worker.fetch(new Request(`${origin}/quan-tri`, {
  headers: { Cookie: 'mc_session=admin_tok' },
}), env)).text();
const scriptMatch = dashHtml.match(/<script>([\\s\\S]*)<\\/script>/);
let jsSyntaxOk = false;
if (scriptMatch) {
  new vm.Script(scriptMatch[1]);
  jsSyntaxOk = true;
}
const scriptCode = scriptMatch ? scriptMatch[1] : '';
globalThis.fetch = origFetch;

console.log(JSON.stringify({
  csrfStatus: csrfResp.status,
  noSecretStatus: noSecretResp.status,
  badKeyStatus: badKeyResp.status,
  badModelStatus: badModelResp.status,
  saveStatus: saveResp.status,
  encryptedNotPlaintext: storedEnc.startsWith('v1$') && !storedEnc.includes(staffGeminiKey),
  noKeyEchoSave: !saveText.includes(staffGeminiKey),
  meKeyMasked: meKeyJson.has_key === true && meKeyJson.key_mask === 'AIza...2345' && !meKeyText.includes(staffGeminiKey),
  adminSeesFlagOnly: adminUsersJson[1].has_gemini_key === 1 && adminUsersJson[1].gemini_key_mask === 'AIza...2345' && !adminUsersText.includes(staffGeminiKey) && !adminUsersText.includes('gemini_api_key_enc'),
  testBadKeyStatus: testBadKeyResp.status,
  testBadModelSuggests: testBadModelResp.status === 400 && testBadModelJson.available_models.includes('gemini-2.5-flash'),
  testOk: testOkResp.status === 200 && testOkJson.valid === true && testOkJson.key_source === 'user' && testOkJson.model === 'gemini-2.5-pro' && testOkJson.model_specs?.input_token_limit === 1048576 && !testOkText.includes(staffGeminiKey),
  benchOk: benchResp.status === 200 && benchJson.best_model?.id === 'gemini-2.5-pro' && benchJson.auto_applied === true && benchJson.ok_count === 2 && benchJson.tested_count === 3 && modelAfterBench === 'gemini-2.5-pro' && !benchText.includes(staffGeminiKey) && !benchJson.results.some(r => r.id === 'gemini-embedding-001'),
  benchSpecsPresent: benchJson.best_model?.output_token_limit === 65536 && benchJson.best_model?.display_name === 'Gemini 2.5 Pro' && benchJson.best_model?.thinking === true,
  statusUserReady: statusJson.gemini_ready === true && statusJson.gemini_source === 'user' && statusJson.gemini_model === 'gemini-2.5-pro' && statusJson.user_gemini_mask === 'AIza...2345',
  genOk: genResp.status === 200 && genJson.ok === true && genJson.used_user_key === true && genJson.model === 'gemini-2.5-pro',
  keySentViaHeader: captured.geminiHeader === staffGeminiKey && !captured.geminiUrl.includes(staffGeminiKey) && genModelCaptured === 'gemini-2.5-pro',
  noServerQuotaBurned: rateLimitWrites === 0,
  noKeyEchoGen: !genText.includes(staffGeminiKey),
  delCleared: delResp.status === 200 && users[1].gemini_api_key_enc === null,
  jsSyntaxOk,
  oldInputsRemoved: !dashHtml.includes('id="aiUserGeminiKey"') && !dashHtml.includes('id="aiUserPexelsKey"'),
  newUiPresent: dashHtml.includes('id="myGeminiKeyInput"') && dashHtml.includes('id="myGeminiModel"') && dashHtml.includes('id="myGeminiBenchTable"') && dashHtml.includes('id="myGeminiSpecsBox"') && dashHtml.includes('id="aiQuickTestBtn"') && dashHtml.includes('id="aiQuickBenchBtn"') && dashHtml.includes('<th>Google Key</th>') && dashHtml.includes('Tài khoản &amp; API Key'),
  noLocalStorageKeys: !/(?:localStorage|sessionStorage)\\.setItem\\([^)]*(?:api_?key|gemini|pexels|aiUser)/i.test(scriptCode),
}));
"""
    )
    assert res["csrfStatus"] == 403
    assert res["noSecretStatus"] == 500
    assert res["badKeyStatus"] == 400
    assert res["badModelStatus"] == 400
    assert res["saveStatus"] == 200
    assert res["encryptedNotPlaintext"] is True
    assert res["noKeyEchoSave"] is True
    assert res["meKeyMasked"] is True
    assert res["adminSeesFlagOnly"] is True
    assert res["testBadKeyStatus"] == 400
    assert res["testBadModelSuggests"] is True
    assert res["testOk"] is True
    assert res["benchOk"] is True
    assert res["benchSpecsPresent"] is True
    assert res["statusUserReady"] is True
    assert res["genOk"] is True
    assert res["keySentViaHeader"] is True
    assert res["noServerQuotaBurned"] is True
    assert res["noKeyEchoGen"] is True
    assert res["delCleared"] is True
    assert res["jsSyntaxOk"] is True
    assert res["oldInputsRemoved"] is True
    assert res["newUiPresent"] is True
    assert res["noLocalStorageKeys"] is True


def test_media_delete_rbac_and_reference_guard():
    res = _run_node_esm(
        """
import vm from 'node:vm';
import worker from './cms/src/index.js';

const users = [
  { id: 1, username: 'admin', display_name: 'Admin', role: 'admin', active: 1 },
  { id: 2, username: 'staff1', display_name: 'Staff', role: 'staff', active: 1 },
];
const sessions = { 'tok-admin': 1, 'tok-staff': 2 };
const media = [
  { key: 'posts/2026-12/used.webp', content_type: 'image/webp', size_bytes: 12000, author_id: 1, created_at: '2026-12-22 10:00:00' },
  { key: 'posts/2026-12/test-admin.webp', content_type: 'image/webp', size_bytes: 8000, author_id: 1, created_at: '2026-12-22 10:05:00' },
  { key: 'posts/2026-12/test-staff.webp', content_type: 'image/webp', size_bytes: 7000, author_id: 2, created_at: '2026-12-22 10:06:00' },
];
const posts = [
  { id: 1, title: 'Bài đang dùng ảnh', cover_image_url: '/media/posts/2026-12/used.webp', content_html: '<p>ok</p>' },
];
const mockDb = {
  prepare(sql) {
    return {
      params: [],
      bind(...args) { this.params = args; return this; },
      async first() {
        if (sql.includes('FROM sessions s')) {
          const uid = sessions[this.params[0]];
          return users.find(u => u.id === uid) || null;
        }
        if (sql.includes('FROM media WHERE key = ?')) {
          return media.find(m => m.key === this.params[0]) || null;
        }
        if (sql.includes('FROM posts WHERE cover_image_url = ?')) {
          const [url, pat] = this.params;
          const needle = pat.slice(1, -1);
          return posts.find(p => p.cover_image_url === url || p.content_html.includes(needle)) || null;
        }
        return null;
      },
      async all() {
        if (sql.includes('FROM media')) return { results: media };
        return { results: [] };
      },
      async run() {
        if (sql.startsWith('DELETE FROM media WHERE key = ?')) {
          const idx = media.findIndex(m => m.key === this.params[0]);
          if (idx !== -1) media.splice(idx, 1);
        }
        return { success: true };
      },
    };
  },
};

const origin = 'https://mastercareforpet.com';
const env = { DB: mockDb, ASSETS: { fetch: async () => new Response('ok') } };

const unauthDel = await worker.fetch(new Request(`${origin}/api/media/posts/2026-12/test-admin.webp`, {
  method: 'DELETE', headers: { Origin: origin },
}), env);
const travDel = await worker.fetch(new Request(`${origin}/api/media/posts/bad$key.webp`, {
  method: 'DELETE', headers: { Origin: origin, Cookie: 'mc_session=tok-admin' },
}), env);
const staffDelOther = await worker.fetch(new Request(`${origin}/api/media/posts/2026-12/test-admin.webp`, {
  method: 'DELETE', headers: { Origin: origin, Cookie: 'mc_session=tok-staff' },
}), env);
const delInUse = await worker.fetch(new Request(`${origin}/api/media/posts/2026-12/used.webp`, {
  method: 'DELETE', headers: { Origin: origin, Cookie: 'mc_session=tok-admin' },
}), env);
const staffDelOwn = await worker.fetch(new Request(`${origin}/api/media/posts/2026-12/test-staff.webp`, {
  method: 'DELETE', headers: { Origin: origin, Cookie: 'mc_session=tok-staff' },
}), env);
const adminDelUnused = await worker.fetch(new Request(`${origin}/api/media/posts/2026-12/test-admin.webp`, {
  method: 'DELETE', headers: { Origin: origin, Cookie: 'mc_session=tok-admin' },
}), env);

const listAfter = await (await worker.fetch(new Request(`${origin}/api/media`, {
  headers: { Cookie: 'mc_session=tok-staff' },
}), env)).json();

const dashHtml = await (await worker.fetch(new Request(`${origin}/quan-tri`, {
  headers: { Cookie: 'mc_session=tok-admin' },
}), env)).text();
const scriptMatch = dashHtml.match(/<script>([\\s\\S]*)<\\/script>/);
let jsSyntaxOk = false;
if (scriptMatch) {
  new vm.Script(scriptMatch[1]);
  jsSyntaxOk = true;
}

console.log(JSON.stringify({
  unauthDelStatus: unauthDel.status,
  travDelStatus: travDel.status,
  staffDelOtherStatus: staffDelOther.status,
  delInUseStatus: delInUse.status,
  staffDelOwnStatus: staffDelOwn.status,
  adminDelUnusedStatus: adminDelUnused.status,
  remainingCount: listAfter.length,
  staffCannotDeleteAdminLeftover: listAfter[0]?.can_delete === false,
  jsSyntaxOk,
  noNativeDialogs: !/(?<![a-zA-Z0-9_])(?:alert|confirm|prompt)\\s*\\(/.test(scriptMatch ? scriptMatch[1] : ''),
}));
"""
    )
    assert res["unauthDelStatus"] == 401
    assert res["travDelStatus"] == 400
    assert res["staffDelOtherStatus"] == 403
    assert res["delInUseStatus"] == 409
    assert res["staffDelOwnStatus"] == 200
    assert res["adminDelUnusedStatus"] == 200
    assert res["remainingCount"] == 1
    assert res["staffCannotDeleteAdminLeftover"] is True
    assert res["jsSyntaxOk"] is True
    assert res["noNativeDialogs"] is True
