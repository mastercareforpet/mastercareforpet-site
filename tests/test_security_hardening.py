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
