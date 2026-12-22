// MasterCare For Pet - Security Helpers (Zero-dependency Cloudflare Workers)
// Provides: PBKDF2-SHA256 password hashing (with legacy SHA-256 upgrade),
// Same-Origin CSRF validation, D1 rate limiting, image magic-byte verification,
// and standard HTTP security headers.

const PBKDF2_ITERATIONS = 100000;

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function timingSafeEqualStr(a, b) {
  const s1 = String(a ?? "");
  const s2 = String(b ?? "");
  const len = Math.max(s1.length, s2.length);
  let diff = s1.length ^ s2.length;
  for (let i = 0; i < len; i++) {
    diff |= (s1.charCodeAt(i) || 0) ^ (s2.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text ?? ""));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(hash));
}

async function derivePbkdf2Hex(password, saltBytes, iterations) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password ?? "")),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derivedHex = await derivePbkdf2Hex(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${derivedHex}`;
}

export async function verifyPassword(password, storedHash) {
  const stored = String(storedHash ?? "");
  if (stored.startsWith("pbkdf2$")) {
    const parts = stored.split("$");
    if (parts.length !== 4) return { valid: false, needsUpgrade: false };
    const iterations = parseInt(parts[1], 10);
    const salt = hexToBytes(parts[2]);
    const expectedHex = parts[3];
    if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000 || !salt) {
      return { valid: false, needsUpgrade: false };
    }
    const actualHex = await derivePbkdf2Hex(password, salt, iterations);
    return {
      valid: timingSafeEqualStr(actualHex, expectedHex),
      needsUpgrade: iterations < PBKDF2_ITERATIONS,
    };
  }
  // Legacy unsalted SHA-256 fallback (auto-upgraded to PBKDF2 on successful login)
  if (/^[0-9a-f]{64}$/i.test(stored)) {
    const legacyHex = await sha256Hex(password);
    const valid = timingSafeEqualStr(legacyHex, stored.toLowerCase());
    return { valid, needsUpgrade: valid };
  }
  return { valid: false, needsUpgrade: false };
}

async function deriveAesGcmKey(secret) {
  const s = String(secret || "").trim();
  if (!s) {
    throw new Error("Server chưa cấu hình khóa mã hóa USER_KEY_SECRET.");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptSecretValue(plaintext, secret) {
  const value = String(plaintext || "");
  if (!value) throw new Error("Giá trị cần mã hóa đang trống.");
  const key = await deriveAesGcmKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(value)
  );
  return `v1$${bytesToHex(iv)}$${bytesToHex(new Uint8Array(cipher))}`;
}

export async function decryptSecretValue(encoded, secret) {
  const raw = String(encoded || "");
  const parts = raw.split("$");
  if (parts.length !== 3 || parts[0] !== "v1") {
    throw new Error("Định dạng khóa mã hóa không hợp lệ.");
  }
  const iv = hexToBytes(parts[1]);
  const cipher = hexToBytes(parts[2]);
  if (!iv || iv.byteLength !== 12 || !cipher || cipher.byteLength < 16) {
    throw new Error("Dữ liệu khóa mã hóa bị hỏng.");
  }
  const key = await deriveAesGcmKey(secret);
  const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
  return new TextDecoder("utf-8").decode(plainBuf);
}

export function maskApiKey(rawKey) {
  const k = String(rawKey || "").trim();
  if (!k) return "";
  if (k.length <= 10) return `${k.slice(0, 2)}***${k.slice(-2)}`;
  return `${k.slice(0, 4)}...${k.slice(-4)}`;
}

export function getClientIp(req) {
  const cfIp = req.headers.get("CF-Connecting-IP");
  if (cfIp) return cfIp.trim().slice(0, 64);
  const xff = req.headers.get("X-Forwarded-For");
  if (xff) return xff.split(",")[0].trim().slice(0, 64);
  return "unknown";
}

/**
 * Enforce strict Same-Origin for state-changing requests.
 * Crucial because root domain mastercareforpet.com (legacy WP) is same-site
 * with main.mastercareforpet.com, so SameSite=Lax cookies alone do NOT stop
 * cross-origin form POSTs from a compromised sibling/parent domain.
 */
export function isSameOriginRequest(req, url) {
  const expected = url.origin.toLowerCase();
  const origin = req.headers.get("Origin");
  if (origin) {
    return origin.trim().toLowerCase() === expected;
  }
  const referer = req.headers.get("Referer");
  if (referer) {
    try {
      return new URL(referer).origin.toLowerCase() === expected;
    } catch (_) {
      return false;
    }
  }
  // Reject state-changing requests with neither Origin nor Referer
  return false;
}

export function isJsonContentType(req) {
  const ct = (req.headers.get("Content-Type") || "").toLowerCase();
  return ct.includes("application/json");
}

/**
 * Inspect binary magic bytes to verify uploaded media is truly WebP/JPEG/PNG/GIF.
 */
export function detectImageType(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 12) return null;
  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { contentType: "image/webp", ext: "webp" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { contentType: "image/png", ext: "png" };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { contentType: "image/jpeg", ext: "jpg" };
  }
  // GIF: "GIF87a" or "GIF89a"
  if (
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
  ) {
    return { contentType: "image/gif", ext: "gif" };
  }
  return null;
}

export async function checkRateLimit(env, key, maxHits) {
  if (!env?.DB) return { allowed: true, count: 0 };
  try {
    const row = await env.DB.prepare(
      "SELECT count, reset_at FROM rate_limits WHERE key = ? AND reset_at > datetime('now')"
    )
      .bind(key)
      .first();
    if (!row) return { allowed: true, count: 0 };
    return { allowed: row.count < maxHits, count: row.count, resetAt: row.reset_at };
  } catch (_) {
    return { allowed: true, count: 0 };
  }
}

export async function recordRateLimitHit(env, key, windowSeconds) {
  if (!env?.DB) return;
  try {
    const resetAt = new Date(Date.now() + windowSeconds * 1000).toISOString().replace("T", " ").slice(0, 19);
    const existing = await env.DB.prepare(
      "SELECT count FROM rate_limits WHERE key = ? AND reset_at > datetime('now')"
    )
      .bind(key)
      .first();
    if (existing) {
      await env.DB.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?")
        .bind(key)
        .run();
    } else {
      await env.DB.prepare(
        "INSERT OR REPLACE INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)"
      )
        .bind(key, resetAt)
        .run();
    }
  } catch (_) {}
}

export async function clearRateLimit(env, key) {
  if (!env?.DB) return;
  try {
    await env.DB.prepare("DELETE FROM rate_limits WHERE key = ?").bind(key).run();
  } catch (_) {}
}

export function withSecurityHeaders(resp, { isAdmin = false, isMedia = false, isApi = false } = {}) {
  const headers = new Headers(resp.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (isAdmin) {
    headers.set("X-Frame-Options", "DENY");
    headers.set("Cache-Control", "no-store, private");
    headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    );
  } else if (isMedia) {
    headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  } else if (isApi) {
    headers.set("X-Frame-Options", "DENY");
    if (!headers.has("Cache-Control")) {
      headers.set("Cache-Control", "no-store");
    }
  } else if (!headers.has("X-Frame-Options")) {
    headers.set("X-Frame-Options", "SAMEORIGIN");
  }

  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers,
  });
}
