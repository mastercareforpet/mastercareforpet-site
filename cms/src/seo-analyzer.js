// Shared WordPress-style SEO & Readability analyzer (Yoast SEO standard)
// All exported functions are self-contained so they can run both in Cloudflare Worker
// and directly inside the /quan-tri dashboard <script> without logic duplication.

export function slugifyVi(str) {
  let s = String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/đ/g, "d").replace(/Đ/g, "D");
  s = s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return s || "bai-viet";
}

export function stripHtmlToText(html) {
  return String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text) {
  const clean = String(text || "").trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function analyzePostSeo(input) {
  const title = String(input?.title || "").trim();
  const seoTitleRaw = String(input?.seo_title || "").trim();
  const effectiveTitle = seoTitleRaw || title;
  const slug = String(input?.slug || "").trim() || slugifyVi(title);
  const permalink = String(input?.permalink || "").trim() || `/bai-viet/${slug}`;
  const metaDesc = String(input?.meta_description || "").trim();
  const keyword = String(input?.focus_keyword || "").trim();
  const kwLower = keyword.toLowerCase();
  const kwSlug = keyword ? slugifyVi(keyword) : "";
  const html = String(input?.content_html || "");
  const coverUrl = String(input?.cover_image_url || "").trim();
  const coverAlt = String(input?.cover_image_alt || "").trim();

  const bodyText = stripHtmlToText(html);
  const bodyLower = bodyText.toLowerCase();
  const words = bodyText ? bodyText.split(/\s+/).filter(Boolean) : [];
  const totalWords = words.length;
  const first100Text = words.slice(0, 100).join(" ").toLowerCase();

  // Extract headings, paragraphs, images, links, lists
  const headingMatches = [...html.matchAll(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) =>
    stripHtmlToText(m[2])
  );
  const imgMatches = [...html.matchAll(/<img\b([^>]*)>/gi)].map((m) => {
    const attrs = m[1] || "";
    const altM = attrs.match(/alt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    return { alt: altM ? String(altM[1] ?? altM[2] ?? altM[3] ?? "").trim() : "" };
  });
  const linkMatches = [...html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi)].map((m) =>
    String(m[1] || m[2] || "").trim()
  );
  const hasList = /<(ul|ol)\b/i.test(html);
  const hasBold = /<(strong|b)\b/i.test(html);

  const pBlocks = [...html.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => stripHtmlToText(m[2]))
    .filter(Boolean);
  const paragraphs = pBlocks.length ? pBlocks : bodyText ? [bodyText] : [];

  // Count keyword occurrences safely
  let kwCount = 0;
  if (kwLower && bodyLower) {
    let pos = 0;
    while (true) {
      const idx = bodyLower.indexOf(kwLower, pos);
      if (idx === -1) break;
      kwCount++;
      pos = idx + kwLower.length;
    }
  }
  const kwWordCount = countWords(keyword);
  const density = totalWords > 0 && kwWordCount > 0 ? (kwCount * kwWordCount * 100) / totalWords : 0;

  const seoChecks = [];
  function addSeo(id, status, label, detail, weight) {
    const earned = status === "good" ? weight : status === "ok" ? Math.round(weight * 0.5) : 0;
    seoChecks.push({ id, status, label, detail, weight, earned });
  }

  // 1. Focus keyword presence & length
  if (!keyword) {
    addSeo("focus_kw", "bad", "Từ khóa chính (Focus Keyphrase)", "Chưa nhập từ khóa chính để đánh giá SEO.", 10);
  } else if (kwWordCount >= 2 && kwWordCount <= 6) {
    addSeo("focus_kw", "good", "Từ khóa chính (Focus Keyphrase)", `Độ dài từ khóa hợp lý (${kwWordCount} từ).`, 10);
  } else {
    addSeo("focus_kw", "ok", "Từ khóa chính (Focus Keyphrase)", `Từ khóa có ${kwWordCount} từ (nên từ 2–6 từ).`, 10);
  }

  // 2. Keyword in SEO title
  const effLower = effectiveTitle.toLowerCase();
  if (!keyword) {
    addSeo("kw_title", "bad", "Từ khóa trong Tiêu đề SEO", "Cần nhập từ khóa chính trước.", 12);
  } else if (effLower.includes(kwLower)) {
    const atStart = effLower.indexOf(kwLower) <= Math.max(12, Math.floor(effLower.length * 0.35));
    addSeo(
      "kw_title",
      "good",
      "Từ khóa trong Tiêu đề SEO",
      atStart ? "Tuyệt vời! Từ khóa nằm gần đầu tiêu đề." : "Từ khóa có mặt trong tiêu đề SEO.",
      12
    );
  } else {
    addSeo("kw_title", "bad", "Từ khóa trong Tiêu đề SEO", "Tiêu đề SEO chưa chứa từ khóa chính.", 12);
  }

  // 3. SEO Title length (30-60 chars)
  const titleLen = effectiveTitle.length;
  if (titleLen >= 30 && titleLen <= 60) {
    addSeo("title_len", "good", "Độ dài Tiêu đề SEO", `${titleLen}/60 ký tự — hiển thị đẹp trên Google.`, 10);
  } else if ((titleLen >= 20 && titleLen < 30) || (titleLen > 60 && titleLen <= 70)) {
    addSeo("title_len", "ok", "Độ dài Tiêu đề SEO", `${titleLen} ký tự (chuẩn đẹp là 30–60 ký tự).`, 10);
  } else {
    addSeo("title_len", "bad", "Độ dài Tiêu đề SEO", `${titleLen} ký tự — quá ${titleLen < 20 ? "ngắn" : "dài, dễ bị Google cắt"}.`, 10);
  }

  // 4. Keyword in slug
  if (!keyword) {
    addSeo("kw_slug", "bad", "Từ khóa trong Đường dẫn (Slug)", "Cần nhập từ khóa chính để kiểm tra đường dẫn.", 10);
  } else if (kwSlug && slug.includes(kwSlug)) {
    addSeo("kw_slug", "good", "Từ khóa trong Đường dẫn (Slug)", `Đường dẫn ${permalink} chứa từ khóa.`, 10);
  } else {
    addSeo("kw_slug", "bad", "Từ khóa trong Đường dẫn (Slug)", `Slug "${permalink}" chưa chứa "${kwSlug}".`, 10);
  }

  // 5. Meta description length & keyword (120-160 chars)
  const descLen = metaDesc.length;
  const descHasKw = keyword ? metaDesc.toLowerCase().includes(kwLower) : false;
  if (!metaDesc) {
    addSeo("meta_desc", "bad", "Mô tả Meta (Meta Description)", "Chưa nhập Meta Description (120–160 ký tự).", 12);
  } else if (descLen >= 120 && descLen <= 160 && descHasKw) {
    addSeo("meta_desc", "good", "Mô tả Meta (Meta Description)", `${descLen}/160 ký tự và có chứa từ khóa chính.`, 12);
  } else if (descLen >= 70 && descLen <= 170) {
    addSeo(
      "meta_desc",
      "ok",
      "Mô tả Meta (Meta Description)",
      `${descLen}/160 ký tự${descHasKw ? "" : " — nên chèn thêm từ khóa chính"}.`,
      12
    );
  } else {
    addSeo(
      "meta_desc",
      "bad",
      "Mô tả Meta (Meta Description)",
      `${descLen} ký tự — cần tối ưu về 120–160 ký tự${descHasKw ? "" : " và chứa từ khóa"}.`,
      12
    );
  }

  // 6. Keyword in first 100 words
  if (!keyword) {
    addSeo("kw_intro", "bad", "Từ khóa ở đoạn mở đầu", "Chưa có từ khóa chính.", 10);
  } else if (first100Text.includes(kwLower)) {
    addSeo("kw_intro", "good", "Từ khóa ở đoạn mở đầu", "Từ khóa xuất hiện trong 100 từ đầu tiên.", 10);
  } else {
    addSeo("kw_intro", "bad", "Từ khóa ở đoạn mở đầu", "Hãy đưa từ khóa chính vào 100 từ đầu tiên của bài.", 10);
  }

  // 7. Keyword density (Vietnamese-aware: evaluate by natural occurrence spacing + show % reference)
  const wordsPerHit = kwCount > 0 ? totalWords / kwCount : 0;
  if (!keyword || totalWords === 0) {
    addSeo("kw_density", "bad", "Mật độ từ khóa", "Chưa đủ dữ liệu kiểm tra mật độ từ khóa.", 10);
  } else if (kwCount === 0) {
    addSeo("kw_density", "bad", "Mật độ từ khóa", "Từ khóa chính chưa xuất hiện trong nội dung bài.", 10);
  } else if (totalWords < 150) {
    addSeo("kw_density", kwCount >= 1 && kwCount <= 3 ? "good" : "ok", "Mật độ từ khóa", `${kwCount} lần (${density.toFixed(1)}%) — hãy viết thêm nội dung để cân đối tự nhiên.`, 10);
  } else if (wordsPerHit >= 90 && wordsPerHit <= 320) {
    addSeo(
      "kw_density",
      "good",
      "Mật độ từ khóa",
      `${kwCount} lần (~1 lần / ${Math.round(wordsPerHit)} từ, mật độ chữ ${density.toFixed(1)}%) — phân bổ tự nhiên cho tiếng Việt.`,
      10
    );
  } else if (wordsPerHit >= 60 && wordsPerHit < 90) {
    addSeo(
      "kw_density",
      "ok",
      "Mật độ từ khóa",
      `${kwCount} lần (~1 lần / ${Math.round(wordsPerHit)} từ, ${density.toFixed(1)}%) — hơi dày, nên giãn bớt bằng từ đồng nghĩa.`,
      10
    );
  } else if (wordsPerHit < 60) {
    addSeo(
      "kw_density",
      "bad",
      "Mật độ từ khóa",
      `${kwCount} lần (~1 lần / ${Math.round(wordsPerHit)} từ, ${density.toFixed(1)}%) — lặp quá dày / nguy cơ nhồi nhét từ khóa.`,
      10
    );
  } else {
    addSeo(
      "kw_density",
      "ok",
      "Mật độ từ khóa",
      `${kwCount} lần (~1 lần / ${Math.round(wordsPerHit)} từ, ${density.toFixed(1)}%) — khá thưa, có thể nhắc thêm 1–2 lần tự nhiên.`,
      10
    );
  }

  // 8. Subheadings H2/H3 & keyword in H2/H3
  const hHasKw = keyword ? headingMatches.some((h) => h.toLowerCase().includes(kwLower)) : false;
  if (headingMatches.length === 0) {
    addSeo("headings", "bad", "Tiêu đề phụ (H2 / H3)", "Chưa có thẻ H2/H3 chia bố cục bài viết.", 10);
  } else if (hHasKw) {
    addSeo("headings", "good", "Tiêu đề phụ (H2 / H3)", `Có ${headingMatches.length} thẻ H2/H3 và có chứa từ khóa.`, 10);
  } else {
    addSeo("headings", "ok", "Tiêu đề phụ (H2 / H3)", `Có ${headingMatches.length} thẻ H2/H3 (nên chèn từ khóa vào ít nhất 1 thẻ H2).`, 10);
  }

  // 9. Images & Alt attribute
  const allAlts = [
    ...(coverUrl ? [{ alt: coverAlt }] : []),
    ...imgMatches,
  ];
  const anyAltHasKw = keyword && allAlts.some((im) => im.alt.toLowerCase().includes(kwLower));
  const allHaveAlt = allAlts.length > 0 && allAlts.every((im) => im.alt.length > 0);
  if (allAlts.length === 0) {
    addSeo("img_alt", "bad", "Ảnh minh họa & thẻ Alt", "Chưa có ảnh bìa hoặc ảnh minh họa trong bài.", 8);
  } else if (anyAltHasKw && allHaveAlt) {
    addSeo("img_alt", "good", "Ảnh minh họa & thẻ Alt", `Đủ ${allAlts.length} ảnh có Alt và chứa từ khóa chính.`, 8);
  } else if (allHaveAlt) {
    addSeo("img_alt", "ok", "Ảnh minh họa & thẻ Alt", `Có ${allAlts.length} ảnh có Alt (nên thêm từ khóa vào 1 Alt).`, 8);
  } else {
    addSeo("img_alt", "bad", "Ảnh minh họa & thẻ Alt", "Có ảnh đang thiếu thuộc tính Alt mô tả ảnh.", 8);
  }

  // 10. Word count (Yoast default >= 300 words)
  if (totalWords >= 300) {
    addSeo("word_count", "good", "Độ dài nội dung", `${totalWords} từ — đạt chuẩn tối thiểu 300 từ của Yoast SEO.`, 10);
  } else if (totalWords >= 200) {
    addSeo("word_count", "ok", "Độ dài nội dung", `${totalWords} từ — nên viết thêm để đạt tối thiểu 300 từ.`, 10);
  } else {
    addSeo("word_count", "bad", "Độ dài nội dung", `${totalWords} từ — bài quá ngắn (cần ít nhất 300 từ).`, 10);
  }

  // 11. Internal links
  const internalLinks = linkMatches.filter(
    (u) =>
      u.startsWith("/") ||
      u.startsWith("../") ||
      u.includes("mastercareforpet.com") ||
      /^(san-pham|posts|shop|tin-tuc|lien-he|dai-ly)/.test(u)
  );
  if (internalLinks.length >= 1) {
    addSeo("internal_links", "good", "Liên kết nội bộ (Internal Link)", `Có ${internalLinks.length} link dẫn tới sản phẩm / bài viết khác.`, 8);
  } else {
    addSeo("internal_links", "bad", "Liên kết nội bộ (Internal Link)", "Nên chèn ít nhất 1 link dẫn tới sản phẩm MasterCare hoặc bài liên quan.", 8);
  }

  const maxWeight = seoChecks.reduce((s, c) => s + c.weight, 0);
  const earnedWeight = seoChecks.reduce((s, c) => s + c.earned, 0);
  const seo_score = maxWeight > 0 ? Math.round((earnedWeight / maxWeight) * 100) : 0;
  const seo_status = seo_score >= 80 ? "good" : seo_score >= 50 ? "ok" : "bad";

  // Readability checks (Yoast Readability)
  const readabilityChecks = [];
  const longParas = paragraphs.filter((p) => countWords(p) > 150).length;
  readabilityChecks.push({
    id: "para_len",
    status: longParas === 0 ? "good" : longParas === 1 ? "ok" : "bad",
    label: "Độ dài đoạn văn",
    detail:
      longParas === 0
        ? "Các đoạn văn ngắn gọn (<= 150 từ), dễ đọc trên điện thoại."
        : `Có ${longParas} đoạn văn dài hơn 150 từ, nên tách nhỏ.`,
  });

  const sentences = bodyText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) >= 3);
  const longSentences = sentences.filter((s) => countWords(s) > 25).length;
  const longRatio = sentences.length > 0 ? (longSentences * 100) / sentences.length : 0;
  readabilityChecks.push({
    id: "sent_len",
    status: sentences.length === 0 ? "bad" : longRatio <= 25 ? "good" : longRatio <= 40 ? "ok" : "bad",
    label: "Độ dài câu",
    detail:
      sentences.length === 0
        ? "Chưa có câu hoàn chỉnh."
        : `${Math.round(longRatio)}% câu dài hơn 25 từ (khuyến nghị <= 25%).`,
  });

  const subheadingOk = totalWords < 250 ? headingMatches.length >= 1 : headingMatches.length >= 2;
  readabilityChecks.push({
    id: "subhead_dist",
    status: subheadingOk ? "good" : headingMatches.length >= 1 ? "ok" : "bad",
    label: "Phân bổ tiêu đề phụ",
    detail: subheadingOk
      ? `Có ${headingMatches.length} thẻ H2/H3 chia rõ các phần nội dung.`
      : "Nên chia thêm H2/H3 mỗi 250–300 từ để người đọc dễ quét ý.",
  });

  readabilityChecks.push({
    id: "scan_fmt",
    status: hasList && hasBold ? "good" : hasList || hasBold ? "ok" : "bad",
    label: "Định dạng dễ quét (Danh sách / In đậm)",
    detail:
      hasList && hasBold
        ? "Có cả danh sách gạch đầu dòng và chữ in đậm ý chính."
        : "Nên dùng thêm gạch đầu dòng (<ul>) hoặc in đậm (<b>) cho các ý quan trọng.",
  });

  const rGood = readabilityChecks.filter((c) => c.status === "good").length;
  const rBad = readabilityChecks.filter((c) => c.status === "bad").length;
  const readability_status = rGood >= 3 && rBad === 0 ? "good" : rBad >= 2 ? "bad" : "ok";

  const autoExcerpt = metaDesc || (bodyText.length > 155 ? bodyText.slice(0, 152).trim() + "..." : bodyText);

  return {
    seo_score,
    seo_status,
    readability_status,
    seo_checks: seoChecks,
    readability_checks: readabilityChecks,
    stats: {
      words: totalWords,
      headings: headingMatches.length,
      paragraphs: paragraphs.length,
      images: allAlts.length,
      internal_links: internalLinks.length,
      density: Number(density.toFixed(2)),
    },
    effective_title: effectiveTitle,
    effective_slug: slug,
    effective_excerpt: autoExcerpt,
  };
}

export function getClientSeoScript() {
  return (
    "function __name(fn){return fn;}\n" +
    [slugifyVi, stripHtmlToText, countWords, analyzePostSeo].map((fn) => fn.toString()).join("\n")
  );
}
