// MasterCare For Pet - AI Post Assistant Module (Zero-dependency Cloudflare Workers)
// Provides:
//   - SSRF-safe external URL fetcher & clean HTML-to-text article extractor
//   - D1 internal link matcher (products + published posts -> 0% broken links)
//   - Related products & posts HTML block builder
//   - SEO JSON prompt builder (for both 0-key Bridge mode & Gemini 1-click mode)
//   - Strict AI JSON parser & internal-URL allowlist filter
//   - Google Gemini API client (optional env.GEMINI_API_KEY Worker Secret)
//   - Pexels free stock photo search (optional env.PEXELS_API_KEY Worker Secret)

import { escapeHtml, sanitizeHtml, sanitizeUrl, formatVnd } from "./product-page.js";
import { slugifyVi, stripHtmlToText, countWords } from "./seo-analyzer.js";

export const AI_DAILY_GEN_LIMIT = 20;
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_MODEL_OPTIONS = [
  { id: "gemini-2.5-flash", label: "gemini-2.5-flash (Khuyên dùng · nhanh, chuẩn)" },
  { id: "gemini-2.5-pro", label: "gemini-2.5-pro (Chuyên sâu · viết kỹ hơn)" },
  { id: "gemini-2.0-flash", label: "gemini-2.0-flash (Ổn định · nhanh)" },
  { id: "gemini-1.5-flash", label: "gemini-1.5-flash (Dự phòng đời cũ)" },
];

export function isValidGeminiModelId(model) {
  const m = String(model || "").trim();
  if (!m) return false;
  return /^[a-z0-9][a-z0-9._-]{2,79}$/i.test(m);
}

function scrubSecretText(text, secret) {
  const msg = String(text || "");
  if (!secret) return msg;
  return msg.split(secret).join("***");
}

function extractModelMeta(m) {
  const id = String(m?.name || "").replace(/^models\//, "").trim();
  if (!isValidGeminiModelId(id) || !/^gemini/i.test(id)) return null;
  const supported = Array.isArray(m?.supportedGenerationMethods)
    ? m.supportedGenerationMethods.filter((x) => typeof x === "string")
    : [];
  if (!supported.includes("generateContent")) return null;
  return {
    id,
    display_name: String(m?.displayName || id).trim().slice(0, 80),
    description: String(m?.description || "").trim().slice(0, 180),
    version: String(m?.version || "").trim().slice(0, 40),
    input_token_limit: Number(m?.inputTokenLimit || 0) || 0,
    output_token_limit: Number(m?.outputTokenLimit || 0) || 0,
    temperature: typeof m?.temperature === "number" ? m.temperature : null,
    thinking: Boolean(m?.thinking),
    supported_methods: supported,
  };
}

export function isArticleWritingGeminiModel(modelId) {
  const id = String(modelId || "").toLowerCase();
  if (!id.startsWith("gemini-")) return false;
  if (/(embedding|aqa|imagen|veo|tts|audio|live|robotics|computer-use|image-generation|image-preview|transcribe|whisper|learnlm)/i.test(id)) {
    return false;
  }
  return true;
}

function baseModelPreferenceScore(id) {
  const s = String(id || "").toLowerCase();
  let score = 100;
  if (s === "gemini-2.5-flash") score = 1000;
  else if (s === "gemini-2.5-pro") score = 940;
  else if (s === "gemini-2.5-flash-lite") score = 900;
  else if (s === "gemini-2.0-flash") score = 860;
  else if (s === "gemini-2.0-flash-lite") score = 810;
  else if (s === "gemini-1.5-flash") score = 740;
  else if (s === "gemini-1.5-pro") score = 710;
  else if (/^gemini-3/.test(s) && s.includes("flash")) score = 970;
  else if (/^gemini-3/.test(s) && s.includes("pro")) score = 930;
  else if (/^gemini-2\.5/.test(s) && s.includes("flash")) score = 880;
  else if (/^gemini-2\.5/.test(s) && s.includes("pro")) score = 850;
  else if (/^gemini-2\.0/.test(s) && s.includes("flash")) score = 790;
  else if (s.includes("flash")) score = 600;
  else if (s.includes("pro")) score = 560;
  // Slightly prefer GA models over preview/exp/tuning variants
  if (/(preview|exp|experimental|001|002|latest)/i.test(s)) score -= 25;
  if (/(lite)/i.test(s)) score -= 10;
  return score;
}

export async function listGeminiModelsDetailed(apiKey) {
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Thiếu Google Gemini API Key.");
  const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=100", {
    method: "GET",
    headers: { "x-goog-api-key": key },
    signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const rawMsg = scrubSecretText(data?.error?.message || `HTTP ${resp.status}`, key);
    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      throw Object.assign(new Error(`Google API Key không hợp lệ hoặc bị chặn: ${rawMsg}`), { status: resp.status });
    }
    if (resp.status === 429) {
      throw Object.assign(new Error("Key tạm chạm giới hạn truy vấn (HTTP 429). Hãy thử lại sau."), { status: 429 });
    }
    throw Object.assign(new Error(`Không kiểm tra được danh sách model (${rawMsg}).`), { status: resp.status });
  }
  const rawModels = Array.isArray(data.models) ? data.models : [];
  const seen = new Set();
  const detailed = [];
  for (const m of rawModels) {
    const meta = extractModelMeta(m);
    if (meta && !seen.has(meta.id)) {
      seen.add(meta.id);
      detailed.push(meta);
    }
  }
  detailed.sort((a, b) => baseModelPreferenceScore(b.id) - baseModelPreferenceScore(a.id));
  return detailed;
}

export async function listGeminiModels(apiKey) {
  const detailed = await listGeminiModelsDetailed(apiKey);
  return detailed.map((m) => m.id);
}

async function pingSingleGeminiModel(key, modelMeta, timeoutMs = 15000) {
  const model = modelMeta.id;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const started = Date.now();
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Trả lời đúng 1 từ: OK" }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 128,
        },
      }),
    });
    const latency_ms = Math.max(0, Date.now() - started);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const rawMsg = scrubSecretText(data?.error?.message || `HTTP ${resp.status}`, key);
      let friendly = `Lỗi (${rawMsg})`;
      if (resp.status === 429) friendly = "Hết hạn mức / quota tạm thời (HTTP 429)";
      else if (resp.status === 404) friendly = "Không tồn tại hoặc ngừng hỗ trợ (HTTP 404)";
      else if (resp.status === 400 || resp.status === 401 || resp.status === 403) friendly = `Bị từ chối quyền / key (HTTP ${resp.status}): ${rawMsg}`;
      else if (resp.status === 503) friendly = "Google đang quá tải (HTTP 503)";
      return {
        ...modelMeta,
        ok: false,
        status: resp.status,
        latency_ms,
        reply: "",
        error: friendly,
        score: -1,
      };
    }
    const reply = String(data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "")
      .trim()
      .slice(0, 60);
    if (!reply) {
      return {
        ...modelMeta,
        ok: false,
        status: 502,
        latency_ms,
        reply: "",
        error: "Phản hồi rỗng từ model",
        score: -1,
      };
    }
    // Score working models: base preference + speed bonus + output capacity bonus
    const speedBonus = Math.max(0, 120 - Math.round(latency_ms / 50));
    const capBonus = modelMeta.output_token_limit >= 16384 ? 20 : modelMeta.output_token_limit >= 8192 ? 10 : 0;
    return {
      ...modelMeta,
      ok: true,
      status: resp.status,
      latency_ms,
      reply,
      error: "",
      score: baseModelPreferenceScore(model) + speedBonus + capBonus,
    };
  } catch (err) {
    const latency_ms = Math.max(0, Date.now() - started);
    const errMsg = scrubSecretText((err && err.message) || "Hết thời gian chờ", key);
    return {
      ...modelMeta,
      ok: false,
      status: 0,
      latency_ms,
      reply: "",
      error: `Lỗi kết nối / timeout: ${errMsg}`,
      score: -1,
    };
  }
}

export async function testGeminiKeyAndModel(apiKey, requestedModel = "") {
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Chưa có Google Gemini API Key để kiểm tra.");
  const model = String(requestedModel || DEFAULT_GEMINI_MODEL).trim();
  if (!isValidGeminiModelId(model)) {
    throw new Error("Tên model Gemini không hợp lệ.");
  }

  let detailedModels = [];
  let listWarning = "";
  try {
    detailedModels = await listGeminiModelsDetailed(key);
  } catch (err) {
    if (err && (err.status === 400 || err.status === 401 || err.status === 403)) {
      throw err;
    }
    listWarning = err && err.message ? err.message : "";
  }
  const availableModels = detailedModels.map((m) => m.id);
  const foundMeta = detailedModels.find((m) => m.id === model) || {
    id: model,
    display_name: model,
    description: "",
    version: "",
    input_token_limit: 0,
    output_token_limit: 0,
    temperature: null,
    thinking: false,
    supported_methods: ["generateContent"],
  };

  if (availableModels.length && !availableModels.includes(model)) {
    const suggest = availableModels.slice(0, 6).join(", ");
    throw Object.assign(
      new Error(`Model "${model}" không khả dụng với API Key này. Hãy chọn model khác (vd: ${suggest}).`),
      { status: 404, available_models: availableModels, model_specs: foundMeta }
    );
  }

  const res = await pingSingleGeminiModel(key, foundMeta, 20000);
  if (!res.ok) {
    throw Object.assign(
      new Error(res.error || `Lỗi kiểm tra model "${model}".`),
      { status: res.status || 400, available_models: availableModels, model_specs: res }
    );
  }
  return {
    ok: true,
    valid: true,
    model,
    latency_ms: res.latency_ms,
    reply: res.reply,
    model_specs: res,
    available_models: availableModels,
    warning: listWarning,
  };
}

export async function benchmarkGeminiModels(apiKey, { models = null, maxModels = 6 } = {}) {
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Chưa có Google Gemini API Key để kiểm tra.");
  const detailedModels = await listGeminiModelsDetailed(key);
  const availableModels = detailedModels.map((m) => m.id);
  const byId = new Map(detailedModels.map((m) => [m.id, m]));

  const limit = Math.max(1, Math.min(8, Math.round(Number(maxModels) || 6)));
  let targets = [];
  if (Array.isArray(models) && models.length) {
    const uniq = [...new Set(models.map((x) => String(x || "").trim()).filter(isValidGeminiModelId))];
    targets = uniq.slice(0, limit).map((id) => byId.get(id) || {
      id,
      display_name: id,
      description: "",
      version: "",
      input_token_limit: 0,
      output_token_limit: 0,
      temperature: null,
      thinking: false,
      supported_methods: ["generateContent"],
    });
  } else {
    const writingCandidates = detailedModels.filter((m) => isArticleWritingGeminiModel(m.id));
    targets = (writingCandidates.length ? writingCandidates : detailedModels).slice(0, limit);
  }

  if (!targets.length) {
    return {
      ok: true,
      valid: false,
      best_model: null,
      results: [],
      total_available: detailedModels.length,
      tested_count: 0,
      ok_count: 0,
      available_models: availableModels,
    };
  }

  const results = await Promise.all(targets.map((meta) => pingSingleGeminiModel(key, meta, 12000)));
  results.sort((a, b) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    if (a.ok && b.ok) {
      if (b.score !== a.score) return b.score - a.score;
      return a.latency_ms - b.latency_ms;
    }
    // Group rate-limited (429) above permanent errors (404)
    if (a.status === 429 && b.status !== 429) return -1;
    if (b.status === 429 && a.status !== 429) return 1;
    return baseModelPreferenceScore(b.id) - baseModelPreferenceScore(a.id);
  });

  const best = results.find((r) => r.ok) || null;
  const okCount = results.filter((r) => r.ok).length;
  return {
    ok: true,
    valid: okCount > 0,
    best_model: best,
    results,
    total_available: detailedModels.length,
    tested_count: results.length,
    ok_count: okCount,
    available_models: availableModels,
  };
}

export async function generatePostWithGemini(env, promptText, overrideApiKey = "", overrideModel = "") {
  const apiKey = String(overrideApiKey || env?.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("Bạn chưa gắn Google API Key. Hãy vào tab Tài khoản & API Key để thêm key của bạn hoặc dùng Prompt Cầu Nối (0 key).");
  }
  const candidateModel = String(overrideModel || env?.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const model = isValidGeminiModelId(candidateModel) ? candidateModel : DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined,
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: "application/json",
      },
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const rawMsg = scrubSecretText(data?.error?.message || `HTTP ${resp.status}`, apiKey);
    if (resp.status === 429) {
      throw new Error(`Gemini API (${model}) tạm hết hạn mức miễn phí (HTTP 429). Hãy thử đổi model ở tab Tài khoản & API Key hoặc dùng Prompt Cầu Nối (0 key).`);
    }
    throw new Error(`Gemini API lỗi (${model}): ${rawMsg}`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) {
    throw new Error("Gemini API không trả về nội dung.");
  }
  return { text, model };
}

const BLOCKED_HOST_RE = /^(localhost|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;

function isPrivateIpv4(host) {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isSafePublicHttpUrl(rawUrl) {
  let u;
  try {
    u = new URL(String(rawUrl || "").trim());
  } catch (_) {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  if (u.username || u.password) return false;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || BLOCKED_HOST_RE.test(host)) return false;
  // Block single-number / hex / octal IP tricks (e.g. http://2130706433 or 0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return false;
  // Block IPv6 literals (loopback/private/mapped v4)
  if (host.includes(":")) return false;
  if (isPrivateIpv4(host)) return false;
  if (!host.includes(".")) return false;
  return true;
}

export async function fetchWithSsrfGuard(rawUrl, { maxRedirects = 3, timeoutMs = 8000, headers = {} } = {}) {
  let current = String(rawUrl || "").trim();
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!isSafePublicHttpUrl(current)) {
      throw new Error("URL không hợp lệ hoặc bị chặn vì lý do bảo mật (chỉ hỗ trợ URL công khai http/https).");
    }
    const resp = await fetch(current, {
      method: "GET",
      redirect: "manual",
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MasterCareCMS/1.0; +https://mastercareforpet.com)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.7",
        ...headers,
      },
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get("Location");
      if (!loc) throw new Error("Trang nguồn chuyển hướng không hợp lệ.");
      current = new URL(loc, current).toString();
      continue;
    }
    return { resp, finalUrl: current };
  }
  throw new Error("Trang nguồn chuyển hướng quá nhiều lần.");
}

async function readResponseTextLimited(resp, maxBytes = 350 * 1024) {
  if (!resp.body || typeof resp.body.getReader !== "function") {
    const txt = await resp.text();
    return txt.slice(0, maxBytes);
  }
  const reader = resp.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      const remaining = maxBytes - total;
      if (remaining <= 0) break;
      chunks.push(value.byteLength > remaining ? value.subarray(0, remaining) : value);
      total += Math.min(value.byteLength, remaining);
      if (total >= maxBytes) {
        try { await reader.cancel(); } catch (_) {}
        break;
      }
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export function extractArticleFromHtml(html, sourceUrl = "") {
  const raw = String(html || "");
  const titleMatch = raw.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitleMatch = raw.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["'][^>]*>/i)
    || raw.match(/<meta\b[^>]*content=["']([^"']*)["'][^>]*property=["']og:title["'][^>]*>/i);
  const metaDescMatch = raw.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)
    || raw.match(/<meta\b[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);
  const h1Match = raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);

  // Prefer <article> or <main> container if present and substantial
  let container = raw;
  const artMatch = raw.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (artMatch && artMatch[1].length > 500) {
    container = artMatch[1];
  } else {
    const mainMatch = raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch && mainMatch[1].length > 500) {
      container = mainMatch[1];
    }
  }

  // Strip noisy non-article blocks
  let cleaned = container
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside)\b[\s\S]*?<\/\1\s*>/gi, " ");

  const headings = [...cleaned.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi)]
    .map((m) => stripHtmlToText(m[1]))
    .filter((h) => h.length >= 3 && h.length <= 160)
    .slice(0, 12);

  // Turn block boundaries into newlines so AI keeps structure cleanly
  cleaned = cleaned.replace(/<\/?(p|div|li|br|h[1-6]|tr)\b[^>]*>/gi, "\n");
  const lines = cleaned
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length >= 25);

  const text = lines.join("\n").slice(0, 12000);
  const title = stripHtmlToText((ogTitleMatch && ogTitleMatch[1]) || (h1Match && h1Match[1]) || (titleMatch && titleMatch[1]) || "").slice(0, 200);
  const description = stripHtmlToText((metaDescMatch && metaDescMatch[1]) || "").slice(0, 300);
  const words = countWords(text);

  return {
    source_url: sourceUrl,
    title,
    description,
    headings,
    headings_count: headings.length,
    word_count: words,
    text,
  };
}

export async function fetchAndExtractUrl(rawUrl) {
  const { resp, finalUrl } = await fetchWithSsrfGuard(rawUrl);
  if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
    throw new Error(`Trang nguồn chặn truy cập tự động (HTTP ${resp.status}). Hãy chuyển sang tab "Dán nội dung thủ công".`);
  }
  if (!resp.ok) {
    throw new Error(`Không tải được trang nguồn (HTTP ${resp.status}).`);
  }
  const ct = (resp.headers.get("Content-Type") || "").toLowerCase();
  if (ct && !ct.includes("html") && !ct.includes("text/plain") && !ct.includes("xml")) {
    throw new Error("URL không phải trang bài viết HTML/văn bản.");
  }
  const html = await readResponseTextLimited(resp, 350 * 1024);
  const extracted = extractArticleFromHtml(html, finalUrl);
  if (extracted.word_count < 60) {
    throw new Error("Trang nguồn có quá ít nội dung đọc được (có thể dùng JavaScript hoặc chặn bot). Hãy dùng tab \"Dán nội dung thủ công\".");
  }
  return extracted;
}

const VI_STOPWORDS = new Set([
  "cach", "cho", "meo", "cua", "cac", "nhung", "trong", "voi", "khi", "nao",
  "duoc", "khong", "nhu", "the", "hay", "va", "la", "o", "tai", "den", "tu",
  "mot", "nhieu", "rat", "tot", "nhat", "hien", "nay", "can", "bi", "co", "de",
  "lam", "sao", "huong", "dan", "chi", "tiet", "bai", "viet", "ve", "sau", "truoc",
  "mastercare", "pet", "for", "san", "pham",
]);

function tokenizeVi(text) {
  const norm = slugifyVi(String(text || "")).replace(/-/g, " ");
  const out = new Set();
  for (const tok of norm.split(/\s+/)) {
    if (tok.length >= 2 && !VI_STOPWORDS.has(tok)) out.add(tok);
  }
  return out;
}

// High-signal domain keywords that strongly identify pet care topics
const TOPIC_TOKENS = new Set([
  "poodle", "bully", "pug", "corgi", "husky", "alaska", "samoyed", "phoc",
  "parvo", "ve", "ran", "ghe", "nam", "tai", "mat", "rung", "long", "mui",
  "hoi", "tam", "sua", "dau", "ca", "hoi", "hat", "pate", "thuc", "an",
  "canxi", "dinh", "duong", "tieu", "chay", "than", "ung", "thu", "mang",
  "thai", "triet", "san", "banh", "thuong", "xuong", "gam", "khan", "luoc",
  "kem", "cat", "mong", "xit", "khu", "khuan", "nuoc", "tieu", "chau", "cat",
  "ve", "sinh", "cap", "cuu", "con", "da", "bo", "ga", "vit", "say", "kho",
]);

function scoreItemMatch(queryText, queryTokens, itemTitle, itemSlug, extraText = "") {
  const titleNorm = slugifyVi(itemTitle).replace(/-/g, " ");
  const slugNorm = String(itemSlug || "").replace(/-/g, " ");
  const extraNorm = extraText ? slugifyVi(extraText).replace(/-/g, " ") : "";
  const fullNorm = `${titleNorm} ${slugNorm} ${extraNorm}`;
  const queryNorm = slugifyVi(queryText).replace(/-/g, " ");

  let score = 0;
  // Exact phrase bonus
  if (queryNorm.length >= 5 && fullNorm.includes(queryNorm)) score += 10;
  for (const tok of queryTokens) {
    if (titleNorm.includes(tok)) {
      score += TOPIC_TOKENS.has(tok) ? 4 : 2;
    } else if (slugNorm.includes(tok)) {
      score += TOPIC_TOKENS.has(tok) ? 3 : 1.5;
    } else if (extraNorm.includes(tok)) {
      score += 1;
    }
  }
  return score;
}

export async function matchInternalLinksFromDb(env, { queryText = "", category = "", legacyPostSlugSet = new Set(), maxProducts = 4, maxPosts = 3 } = {}) {
  const qTokens = tokenizeVi(queryText);
  let products = [];
  let posts = [];
  try {
    const pRes = await env.DB.prepare(
      "SELECT slug, title, category, price_int, image_url FROM products WHERE status = 'active' ORDER BY is_featured DESC, sort_order ASC, id ASC LIMIT 200"
    ).all();
    products = pRes.results || [];
  } catch (_) {}
  try {
    const bRes = await env.DB.prepare(
      "SELECT slug, title, category, focus_keyword FROM posts WHERE status = 'published' ORDER BY created_at DESC, id DESC LIMIT 150"
    ).all();
    posts = bRes.results || [];
  } catch (_) {}

  const scoredProducts = products
    .map((p) => ({
      type: "product",
      title: p.title,
      slug: p.slug,
      url: `/san-pham/${p.slug}.html`,
      price_int: p.price_int || 0,
      price_text: formatVnd(p.price_int || 0),
      image_url: p.image_url || "",
      score: scoreItemMatch(queryText, qTokens, p.title, p.slug, p.category),
    }))
    .sort((a, b) => b.score - a.score);

  const scoredPosts = posts
    .map((b) => {
      const catBonus = category && b.category === category ? 1.5 : 0;
      return {
        type: "post",
        title: b.title,
        slug: b.slug,
        url: legacyPostSlugSet.has(b.slug) ? `/posts/${b.slug}.html` : `/bai-viet/${b.slug}`,
        category: b.category || "",
        score: scoreItemMatch(queryText, qTokens, b.title, b.slug, b.focus_keyword || "") + catBonus,
      };
    })
    .sort((a, b) => b.score - a.score);

  // Return top matching items (fall back to top featured if query is vague)
  const pickedProducts = scoredProducts.slice(0, maxProducts).map(({ score, ...rest }) => rest);
  const pickedPosts = scoredPosts.slice(0, maxPosts).map(({ score, ...rest }) => rest);
  return {
    products: pickedProducts,
    posts: pickedPosts,
    all: pickedProducts.concat(pickedPosts),
  };
}

export function buildRelatedBlockHtml(links) {
  const list = Array.isArray(links) ? links.filter((l) => l && l.url && l.title) : [];
  if (!list.length) return "";
  const prods = list.filter((l) => l.type === "product");
  const posts = list.filter((l) => l.type === "post");
  const parts = [];
  if (prods.length) {
    parts.push("<h3>Sản phẩm MasterCare gợi ý liên quan</h3>");
    parts.push("<ul>");
    for (const p of prods) {
      const safeUrl = sanitizeUrl(p.url);
      if (!safeUrl) continue;
      const priceSuffix = p.price_text && p.price_text !== "Liên hệ" ? ` (${escapeHtml(p.price_text)})` : "";
      parts.push(`<li><a href="${escapeHtml(safeUrl)}">${escapeHtml(p.title)}</a>${priceSuffix}</li>`);
    }
    parts.push("</ul>");
  }
  if (posts.length) {
    parts.push("<h3>Bài viết liên quan nên đọc thêm</h3>");
    parts.push("<ul>");
    for (const b of posts) {
      const safeUrl = sanitizeUrl(b.url);
      if (!safeUrl) continue;
      parts.push(`<li><a href="${escapeHtml(safeUrl)}">${escapeHtml(b.title)}</a></li>`);
    }
    parts.push("</ul>");
  }
  if (!parts.length) return "";
  return `<blockquote>${parts.join("")}</blockquote>`;
}

export function buildAiPrompt({
  sourceTitle = "",
  sourceText = "",
  category = "Tin tức",
  focusKeyword = "",
  lengthPreset = "standard",
  links = [],
  includeInlineLinks = true,
  includeRelatedBlock = true,
}) {
  const lenGuide =
    lengthPreset === "short"
      ? "550–700 từ, súc tích, dễ đọc trên điện thoại"
      : lengthPreset === "deep"
        ? "1.100–1.400 từ, chuyên sâu, dễ hiểu như chuyên gia thú y"
        : "800–1.000 từ, giọng văn thân thiện, tự nhiên";

  const linkLines = (links || [])
    .slice(0, 8)
    .map((l) => `- [${l.type === "product" ? "SP" : "BÀI"}] ${l.title} -> ${l.url}`)
    .join("\n");

  const kwWords = countWords(focusKeyword);
  const kwRule = focusKeyword
    ? kwWords > 6
      ? `Từ khóa gợi ý ban đầu quá dài (${kwWords} từ): "${focusKeyword}". Hãy TỰ RÚT GỌN thành 1 từ khóa chính (focus_keyword) dài đúng 2–5 từ cốt lõi, tự nhiên.`
      : `Từ khóa chính (bắt buộc giữ nguyên): "${focusKeyword}".`
    : "Tự chọn 1 từ khóa chính tiếng Việt (focus_keyword) dài đúng 2–5 từ phù hợp nhất với chủ đề (TUYỆT ĐỐI không dùng cả tiêu đề dài).";

  const inlineRule = includeInlineLinks && linkLines
    ? "Chèn tự nhiên 2–3 thẻ <a href=\"...\"> hyperlink nội bộ ngay trong nội dung bài (CHỈ dùng đúng URL trong danh sách dưới đây, KHÔNG tự bịa URL hay dẫn link ngoài)."
    : "KHÔNG chèn link ngoài hoặc URL tự bịa.";

  const relatedRule = includeRelatedBlock && linkLines
    ? "Cuối bài hệ thống sẽ tự gắn thêm khung Sản phẩm & Bài viết liên quan (bạn không cần lặp lại danh sách đó ở cuối)."
    : "";

  return [
    `Bạn là biên tập viên SEO tiếng Việt cho thương hiệu chăm sóc thú cưng MasterCare For Pet (mastercareforpet.com).`,
    `Nhiệm vụ: dựa trên ý chính của bài tham khảo bên dưới, hãy viết lại MỚI 100% (tuyệt đối không sao chép nguyên văn câu chữ) cho chuyên mục "${category}".`,
    ``,
    `YÊU CẦU SEO (chuẩn Yoast):`,
    `- ${kwRule}`,
    `- Độ dài: ${lenGuide}.`,
    `- Tiêu đề SEO (seo_title): 40–60 ký tự, có chứa từ khóa chính gần đầu.`,
    `- Meta description (meta_description): 130–155 ký tự, hấp dẫn, có chứa từ khóa chính.`,
    `- Slug (slug): chữ thường không dấu, nối bằng dấu gạch ngang, chứa từ khóa chính.`,
    `- Nội dung HTML (content_html): CHỈ dùng các thẻ <h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <a>, <blockquote>. KHÔNG dùng <h1>, <style>, <script>, inline style.`,
    `- Đưa CHÍNH XÁC nguyên văn cụm focus_keyword vào: (1) gần đầu seo_title, (2) slug, (3) 100 từ đầu tiên, (4) ít nhất 1 thẻ <h2>, (5) meta_description, (6) cover_image_alt; rải tự nhiên mật độ ~0.8%–2.0%.`,
    `- Đoạn văn ngắn gọn (<= 4 câu), câu rõ nghĩa, có gạch đầu dòng <ul> và in đậm <strong> các ý quan trọng.`,
    `- ${inlineRule}`,
    relatedRule ? `- ${relatedRule}` : "",
    `- Đề xuất "image_query_en": 2–4 từ tiếng Anh ngắn gọn mô tả chủ đề để tìm ảnh thật trên Pexels (vd: "poodle bath grooming").`,
    `- Nếu bài nói về bệnh thú y nặng, thêm 1 lưu ý ngắn khuyên đưa bé đi khám bác sĩ thú y khi có dấu hiệu nghiêm trọng.`,
    ``,
    linkLines ? `DANH SÁCH URL NỘI BỘ HỢP LỆ (CHỈ DÙNG TRONG DANH SÁCH NÀY):\n${linkLines}` : "",
    ``,
    `BẮT BUỘC TRẢ VỀ KẾT QUẢ TRONG ĐÚNG 1 CODE BLOCK JSON (\`\`\`json ... \`\`\`) để dễ bấm Copy. Không viết lời giải thích trước/sau code block:`,
    `\`\`\`json`,
    `{`,
    `  "title": "...",`,
    `  "slug": "...",`,
    `  "focus_keyword": "...",`,
    `  "seo_title": "...",`,
    `  "meta_description": "...",`,
    `  "cover_image_alt": "...",`,
    `  "image_query_en": "...",`,
    `  "content_html": "<h2>...</h2><p>...</p>"`,
    `}`,
    `\`\`\``,
    ``,
    `--- NỘI DUNG THAM KHẢO GỐC ---`,
    sourceTitle ? `Tiêu đề gốc: ${sourceTitle}` : "",
    String(sourceText || "").slice(0, 9000),
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .trim();
}

export function stripDisallowedLinks(html, allowedUrlsSet) {
  const safeAllow = allowedUrlsSet instanceof Set ? allowedUrlsSet : new Set();
  return String(html || "").replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (full, attrs, inner) => {
    const hrefM = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawHref = hrefM ? String(hrefM[1] ?? hrefM[2] ?? hrefM[3] ?? "").trim() : "";
    const normalized = rawHref.replace(/^https?:\/\/(?:main\.)?mastercareforpet\.com/i, "");
    if (normalized && safeAllow.has(normalized)) {
      return `<a href="${escapeHtml(normalized)}">${inner}</a>`;
    }
    // Unwrap invented or external links while keeping anchor text
    return inner;
  });
}

export function parseAndSanitizeAiJson(rawText, { allowedLinks = [], includeRelatedBlock = false } = {}) {
  let s = String(rawText || "").trim();
  if (!s) throw new Error("Chưa có dữ liệu JSON từ AI.");
  // Strip markdown code fences if present
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  // Locate outermost JSON object
  const firstBrace = s.indexOf("{");
  const lastBrace = s.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("Không tìm thấy khối JSON hợp lệ ({ ... }). Hãy copy trọn vẹn câu trả lời JSON từ AI.");
  }
  let obj;
  try {
    obj = JSON.parse(s.slice(firstBrace, lastBrace + 1));
  } catch (err) {
    throw new Error("JSON bị lỗi cú pháp (thiếu dấu phẩy/ngoặc). Hãy yêu cầu AI trả lại đúng 1 JSON hợp lệ.");
  }
  if (!obj || typeof obj !== "object") {
    throw new Error("Kết quả AI không phải object JSON.");
  }

  const title = String(obj.title || "").trim().slice(0, 200);
  if (!title) throw new Error("JSON thiếu trường \"title\".");

  const focus_keyword = String(obj.focus_keyword || "").trim().slice(0, 120);
  const seo_title = String(obj.seo_title || title).trim().slice(0, 120);
  const meta_description = String(obj.meta_description || "").trim().slice(0, 300);
  const slug = slugifyVi(obj.slug || title);
  const cover_image_alt = String(obj.cover_image_alt || focus_keyword || title).trim().slice(0, 180);
  const image_query_en = String(obj.image_query_en || "cute dog cat pet care").trim().slice(0, 80);

  const allowedSet = new Set(["/", "/shop.html", "/tin-tuc.html", "/kien-thuc-ve-thu-cung.html", "/bi-quyet-cham-soc.html", "/lien-he.html"]);
  for (const l of allowedLinks || []) {
    if (l && l.url) allowedSet.add(l.url);
  }

  let content_html = sanitizeHtml(obj.content_html || "");
  content_html = stripDisallowedLinks(content_html, allowedSet);

  if (includeRelatedBlock && allowedLinks.length) {
    content_html += buildRelatedBlockHtml(allowedLinks);
  }
  if (!stripHtmlToText(content_html)) {
    throw new Error("JSON thiếu nội dung \"content_html\".");
  }

  return {
    title,
    slug,
    focus_keyword,
    seo_title,
    meta_description,
    cover_image_alt,
    image_query_en,
    content_html,
  };
}

export async function searchOpenverseImages(query, perPage = 6) {
  const q = String(query || "cute dog cat pet care").trim().slice(0, 80);
  const count = Math.max(1, Math.min(12, Math.round(Number(perPage) || 6)));
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}` +
    `&page_size=${count}&license_type=commercial&aspect_ratio=wide&extension=jpg`;
  const resp = await fetch(url, {
    method: "GET",
    headers: {
      "User-Agent": "MasterCareCMS/1.0 (+https://mastercareforpet.com)",
      Accept: "application/json",
    },
    signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
  });
  if (!resp.ok) {
    throw new Error(`Openverse API lỗi (HTTP ${resp.status}).`);
  }
  const data = await resp.json().catch(() => ({}));
  const results = Array.isArray(data.results) ? data.results : [];
  const images = results
    .map((p) => {
      const thumb = sanitizeUrl(p?.thumbnail || "");
      const full = sanitizeUrl(p?.url || "");
      // Prefer Openverse thumbnail when original file is very large so D1 stays compact
      const preferThumb = Number(p?.width || 0) > 1600 && thumb ? thumb : full;
      const dl = isAllowedStockImageUrl(preferThumb)
        ? preferThumb
        : isAllowedStockImageUrl(full)
          ? full
          : isAllowedStockImageUrl(thumb)
            ? thumb
            : "";
      return {
        id: p.id,
        alt: String(p.title || q).slice(0, 180),
        photographer: String(p.creator || p.source || "Openverse").slice(0, 80),
        source: "openverse",
        thumb_url: thumb || full,
        download_url: dl,
      };
    })
    .filter((p) => p.thumb_url && p.download_url);
  return { configured: true, source: "openverse", images };
}

export async function searchPexelsImages(env, query, perPage = 6, overrideApiKey = "") {
  const apiKey = String(overrideApiKey || env?.PEXELS_API_KEY || "").trim();
  if (!apiKey) {
    return await searchOpenverseImages(query, perPage);
  }
  const q = String(query || "dog cat pet care").trim().slice(0, 80);
  const count = Math.max(1, Math.min(12, Math.round(Number(perPage) || 6)));
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=${count}&orientation=landscape`;
  const resp = await fetch(url, {
    method: "GET",
    headers: { Authorization: apiKey },
    signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
  });
  if (!resp.ok) {
    // Graceful fallback to Openverse when Pexels fails/rate-limits
    return await searchOpenverseImages(query, perPage);
  }
  const data = await resp.json().catch(() => ({}));
  const photos = Array.isArray(data.photos) ? data.photos : [];
  const images = photos
    .map((p) => ({
      id: p.id,
      alt: String(p.alt || q).slice(0, 180),
      photographer: String(p.photographer || "Pexels").slice(0, 80),
      source: "pexels",
      thumb_url: sanitizeUrl(p?.src?.medium || p?.src?.small || ""),
      download_url: sanitizeUrl(p?.src?.large || p?.src?.medium || ""),
    }))
    .filter((p) => p.thumb_url && p.download_url);
  return { configured: true, source: "pexels", images };
}

const ALLOWED_IMAGE_HOSTS = new Set([
  "images.pexels.com",
  "upload.wikimedia.org",
  "live.staticflickr.com",
  "images.unsplash.com",
  "cdn.pixabay.com",
  "api.openverse.org",
]);

export function isAllowedStockImageUrl(rawUrl) {
  if (!isSafePublicHttpUrl(rawUrl)) return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (ALLOWED_IMAGE_HOSTS.has(host)) return true;
    if (/^farm\d+\.staticflickr\.com$/.test(host)) return true;
    return false;
  } catch (_) {
    return false;
  }
}

export function isAllowedPexelsImageUrl(rawUrl) {
  return isAllowedStockImageUrl(rawUrl);
}
