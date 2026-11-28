(function () {
  var ZALO_URL = "https://zalo.me/0776552555";
  var prefix = location.pathname.indexOf("/posts/") === 0 || location.pathname.indexOf("/bai-viet/") === 0 ? "../" : "";

  function trackClick(channel, productName) {
    try {
      var payload = JSON.stringify({
        channel: channel,
        product_name: (productName || "").slice(0, 180),
        page_path: location.pathname
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
      } else {
        fetch("/api/track", { method: "POST", body: payload, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }

  function showToast(msg) {
    var old = document.getElementById("mc-toast");
    if (old) old.remove();
    var el = document.createElement("div");
    el.id = "mc-toast";
    el.textContent = msg;
    el.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;z-index:99999999;box-shadow:0 8px 24px rgba(0,0,0,0.28);max-width:90vw;text-align:center;";
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 3500);
  }

  // 1. Mua qua Zalo + Shopee tracking
  document.addEventListener("click", function (e) {
    var zaloBtn = e.target.closest(".btn-quick-order");
    if (zaloBtn) {
      e.preventDefault();
      var name = zaloBtn.getAttribute("data-name") || "Sản phẩm MasterCare";
      var price = zaloBtn.getAttribute("data-price") || "";
      var msg = "Mình muốn đặt mua: " + name + (price ? " (" + price + ")" : "");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).catch(function () {});
      }
      showToast("Đã chép tên sản phẩm — đang mở Zalo 0776552555 để đặt hàng...");
      trackClick("zalo", name);
      window.open(ZALO_URL, "_blank", "noopener");
      return;
    }

    var shopeeLink = e.target.closest('a[href*="shopee.vn"]');
    if (shopeeLink) {
      var card = shopeeLink.closest(".product-small");
      var prodTitle = "";
      if (card) {
        var btn = card.querySelector(".btn-quick-order");
        if (btn) prodTitle = btn.getAttribute("data-name") || "";
      }
      if (!prodTitle) prodTitle = (shopeeLink.getAttribute("title") || shopeeLink.textContent || "Shopee Link").trim();
      trackClick("shopee", prodTitle);
    }
  });

  // 2. Unified Site Search (works across all 43 pages + D1 posts)
  var STATIC_SEARCH_ITEMS = [
    { title: "Sữa Tắm Cho Chó MasterCare 250ml - Khử Mùi & Mượt Lông", url: "sua-tam-cho.html", type: "Sản phẩm", price: "149.000₫" },
    { title: "Xịt Ve Rận Thảo Dược MasterCare Premium 100ml", url: "xit-ve-ran.html", type: "Sản phẩm", price: "159.000₫" },
    { title: "Nước Hoa Thú Cưng MasterCare Lưu Hương 48 Giờ", url: "shop.html#section-my-pham", type: "Sản phẩm", price: "135.000₫" },
    { title: "Bột Chà Chân Làm Sạch Đệm Chân Kháng Khuẩn MasterCare", url: "shop.html#section-my-pham", type: "Sản phẩm", price: "119.000₫" },
    { title: "Pate Tươi MasterCare Vị Cá Hồi & Rau Củ Cho Mèo", url: "shop.html#section-thuc-an-tuoi", type: "Sản phẩm", price: "45.000₫" },
    { title: "Pate Tươi MasterCare Dinh Dưỡng Cao Cấp Cho Chó", url: "shop.html#section-thuc-an-tuoi", type: "Sản phẩm", price: "49.000₫" },
    { title: "Pate Tươi Bổ Sung Canxi & Dưỡng Lông Mèo MasterCare", url: "shop.html#section-thuc-an-tuoi", type: "Sản phẩm", price: "42.000₫" },
    { title: "Thịt Tươi Đông Lạnh Raw Food Dinh Dưỡng MasterCare", url: "shop.html#section-thuc-an-tuoi", type: "Sản phẩm", price: "89.000₫" },
    { title: "Hạt Dinh Dưỡng MasterCare Cho Chó Poodle & Cỡ Nhỏ", url: "shop.html#section-thuc-an-say-kho", type: "Sản phẩm", price: "185.000₫" },
    { title: "Hạt Dinh Dưỡng Cao Cấp Cho Mèo Mọi Lứa Tuổi MasterCare", url: "shop.html#section-thuc-an-say-kho", type: "Sản phẩm", price: "195.000₫" },
    { title: "Bánh Thưởng Sấy Khô Bổ Sung Vitamin & Khoáng Chất", url: "shop.html#section-thuc-an-say-kho", type: "Sản phẩm", price: "95.000₫" },
    { title: "Ức Gà Sấy Khô Thăng Hoa Freeze-Dried MasterCare", url: "shop.html#section-thuc-an-say-kho", type: "Sản phẩm", price: "125.000₫" },
    { title: "Túi Tiện Pet MasterCare", url: "tui-tien-pet.html", type: "Sản phẩm", price: "" },
    { title: "Bệnh Parvo ở chó kéo dài bao lâu? Có lây sang người không?", url: "posts/benh-parvo-o-cho.html", type: "Bài viết", price: "" },
    { title: "10 cách cấp cứu chó mèo khi gặp nguy hiểm", url: "posts/cach-cap-cuu-cho-meo.html", type: "Bài viết", price: "" },
    { title: "Hướng dẫn cách chăm sóc chó con khoẻ mạnh", url: "posts/cach-cham-soc-cho-con-khoe-manh.html", type: "Bài viết", price: "" },
    { title: "Cách chăm sóc chó poodle khỏe mạnh", url: "posts/cach-cham-soc-cho-poodle-khoe-manh.html", type: "Bài viết", price: "" },
    { title: "Cách dạy mèo đi vệ sinh đúng chỗ đơn giản", url: "posts/cach-day-meo-di-ve-sinh-dung-cho-don-gian.html", type: "Bài viết", price: "" },
    { title: "Gợi ý cách giúp chó mèo sống hoà thuận", url: "posts/cach-giup-cho-meo-song-hoa-thuan.html", type: "Bài viết", price: "" },
    { title: "Cách khử mùi hôi chó mèo trong phòng hiệu quả 99%", url: "posts/cach-khu-mui-hoi-cho-meo.html", type: "Bài viết", price: "" },
    { title: "Cách làm pate cho mèo thơm ngon, đơn giản tại nhà", url: "posts/cach-lam-pate-cho-meo.html", type: "Bài viết", price: "" },
    { title: "Hướng dẫn cách tắm cho chó luôn sạch sẽ, hết hôi triệt để", url: "posts/cach-tam-cho-cho-luon-sach-se.html", type: "Bài viết", price: "" },
    { title: "Cách trị rụng lông chó hiệu quả nhanh tại nhà", url: "posts/cach-tri-rung-long-cho-hieu-qua-nhanh.html", type: "Bài viết", price: "" },
    { title: "Cách trị ve chó đơn giản tận gốc hiệu quả tại nhà", url: "posts/cach-tri-ve-cho-don-gian-tan-goc.html", type: "Bài viết", price: "" },
    { title: "Cách chăm sóc chó sau triệt sản mà bạn cần lưu ý", url: "posts/cham-soc-cho-sau-triet-san.html", type: "Bài viết", price: "" },
    { title: "8 dấu hiệu để nhận biết chó bị ung thư và cách điều trị", url: "posts/cho-bi-ung-thu.html", type: "Bài viết", price: "" },
    { title: "Bạn Đã Cho Chó Ăn Đúng Cách Hay Chưa", url: "posts/cho-cho-an-dung-cach.html", type: "Bài viết", price: "" },
    { title: "Hướng dẫn cách chữa chó đi ngoài ra máu đơn giản, hiệu quả", url: "posts/cho-di-ngoai-ra-mau.html", type: "Bài viết", price: "" },
    { title: "3 dấu hiệu nhận biết mèo mang thai mà bạn nên biết", url: "posts/dau-hieu-nhan-biet-meo-mang-thai.html", type: "Bài viết", price: "" },
    { title: "Điểm qua top 6 loại hạt cho chó tốt nhất hiện nay", url: "posts/hat-cho-cho-tot-nhat-hien-nay.html", type: "Bài viết", price: "" },
    { title: "Hướng Dẫn Sử Dụng Pate Và Hạt MasterCare For Pet", url: "posts/huong-dan-su-dung-pate-va-hat-mastercare-for-pet.html", type: "Bài viết", price: "" },
    { title: "2 Nguyên nhân khiến mèo bị rận tai và cách điều trị hiệu quả", url: "posts/meo-bi-ran-tai.html", type: "Bài viết", price: "" },
    { title: "Cách chữa mèo bị tiêu chảy khỏi hoàn toàn tại nhà", url: "posts/meo-bi-tieu-chay.html", type: "Bài viết", price: "" },
    { title: "Gợi ý 8 loại sữa tắm cho chó tốt nhất hiện nay", url: "posts/sua-tam-cho-cho.html", type: "Bài viết", price: "" },
    { title: "13 triệu chứng suy thận ở chó và cách chữa trị", url: "posts/suy-than-o-cho.html", type: "Bài viết", price: "" },
    { title: "Tắm cho mèo bằng sữa tắm người được không?", url: "posts/tam-cho-meo-bang-sua-tam-nguoi-duoc-khong.html", type: "Bài viết", price: "" },
    { title: "Gợi ý một số thức ăn cho chó poodle nhiều chất dinh dưỡng", url: "posts/thuc-an-cho-cho-poodle.html", type: "Bài viết", price: "" },
    { title: "Nên Chọn Thức Ăn Cho Mèo Là Hạt Hay Pate?", url: "posts/thuc-an-cho-meo.html", type: "Bài viết", price: "" },
    { title: "Chính sách đại lý & Hệ thống phân phối MasterCare", url: "dai-ly.html", type: "Thông tin", price: "" },
    { title: "Giới thiệu thương hiệu chăm sóc thú cưng MasterCare For Pet", url: "gioi-thieu.html", type: "Thông tin", price: "" },
    { title: "Chương trình Khuyến mãi MasterCare For Pet", url: "khuyen-mai.html", type: "Thông tin", price: "" },
    { title: "Liên hệ MasterCare For Pet", url: "lien-he.html", type: "Thông tin", price: "" }
  ];

  var dynamicLoaded = false;
  var allItems = STATIC_SEARCH_ITEMS.slice();

  function loadDynamicPosts(cb) {
    if (dynamicLoaded) { if (cb) cb(); return; }
    dynamicLoaded = true;
    fetch("/api/posts")
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (posts) {
        if (Array.isArray(posts)) {
          posts.forEach(function (p) {
            allItems.unshift({
              title: p.title,
              url: "/bai-viet/" + p.slug,
              type: p.category || "Tin tức",
              price: ""
            });
          });
        }
        if (cb) cb();
      })
      .catch(function () { if (cb) cb(); });
  }

  function ensureSearchModal() {
    var modal = document.getElementById("mc-search-modal");
    if (modal) return modal;
    // Remove legacy #search-modal if present so there is only 1 modal
    var legacy = document.getElementById("search-modal");
    if (legacy) legacy.style.display = "none";

    modal = document.createElement("div");
    modal.id = "mc-search-modal";
    modal.style.cssText = "display:none;position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999999;align-items:flex-start;justify-content:center;padding-top:70px;box-sizing:border-box;";
    modal.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:620px;width:92%;overflow:hidden;box-shadow:0 15px 40px rgba(0,0,0,0.3);position:relative;">' +
        '<button id="mc-close-search" type="button" style="position:absolute;top:10px;right:12px;background:none;border:none;font-size:26px;cursor:pointer;color:#666;line-height:1;margin:0;padding:4px 8px;width:auto;min-width:0;">&times;</button>' +
        '<div style="padding:20px;">' +
          '<h3 style="margin:0 0 12px;font-size:17px;color:#1c3d5a;padding-right:28px;">Tìm kiếm sản phẩm &amp; bài viết</h3>' +
          '<input id="mc-search-input" type="text" placeholder="Nhập từ khóa (vd: sữa tắm, ve rận, pate, parvo...)" style="width:100%;padding:11px 14px;border:2px solid #1c3d5a;border-radius:8px;font-size:15px;box-sizing:border-box;">' +
          '<div id="mc-search-results" style="margin-top:12px;max-height:360px;overflow-y:auto;"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById("mc-close-search").addEventListener("click", function () { modal.style.display = "none"; });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.style.display = "none"; });
    var inpEl = document.getElementById("mc-search-input");
    inpEl.addEventListener("input", renderSearchResults);
    inpEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !inpEl.value.trim()) {
        e.preventDefault();
        document.getElementById("mc-search-results").innerHTML =
          '<div style="padding:12px;color:#b45309;background:#fef3c7;border-radius:6px;font-size:13px;text-align:center;">Vui lòng nhập từ khóa (vd: sữa tắm, pate, ve rận...)</div>';
      }
    });
    return modal;
  }

  function renderSearchResults() {
    var input = document.getElementById("mc-search-input");
    var box = document.getElementById("mc-search-results");
    if (!input || !box) return;
    var q = input.value.toLowerCase().trim();
    if (!q) {
      box.innerHTML = '<div style="padding:10px;color:#888;font-size:13px;text-align:center;">Gõ từ khóa để tìm kiếm nhanh (' + allItems.length + ' mục)...</div>';
      return;
    }
    var matches = allItems.filter(function (it) { return it.title.toLowerCase().indexOf(q) !== -1; });
    if (!matches.length) {
      box.innerHTML = '<div style="padding:14px;color:#888;font-size:14px;text-align:center;">Không tìm thấy kết quả phù hợp.</div>';
      return;
    }
    box.innerHTML = "";
    matches.slice(0, 20).forEach(function (m) {
      var a = document.createElement("a");
      a.href = m.url.charAt(0) === "/" || m.url.indexOf("http") === 0 ? m.url : prefix + m.url;
      a.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #f0f0f0;text-decoration:none;color:#111827;gap:8px;";
      var left = document.createElement("div");
      var badge = document.createElement("span");
      badge.textContent = m.type;
      badge.style.cssText = "font-size:11px;background:#e5e7eb;padding:2px 6px;border-radius:4px;margin-right:8px;color:#374151;";
      var titleEl = document.createElement("strong");
      titleEl.textContent = m.title;
      titleEl.style.fontSize = "14px";
      left.appendChild(badge);
      left.appendChild(titleEl);
      a.appendChild(left);
      if (m.price) {
        var pr = document.createElement("span");
        pr.textContent = m.price;
        pr.style.cssText = "color:#d32f2f;font-weight:700;font-size:13px;white-space:nowrap;";
        a.appendChild(pr);
      }
      box.appendChild(a);
    });
  }

  function openSearch(initialQuery) {
    var modal = ensureSearchModal();
    modal.style.display = "flex";
    var input = document.getElementById("mc-search-input");
    if (typeof initialQuery === "string") input.value = initialQuery;
    renderSearchResults();
    loadDynamicPosts(renderSearchResults);
    setTimeout(function () { input.focus(); }, 30);
  }

  document.addEventListener("submit", function (e) {
    var form = e.target.closest("form.searchform");
    if (form) {
      e.preventDefault();
      var inp = form.querySelector('input[type="search"], input[name="s"]');
      openSearch(inp ? inp.value : "");
    }
  });

  document.addEventListener("click", function (e) {
    var trigger = e.target.closest('a[href="#search-lightbox"], .ux-search-submit');
    if (trigger) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var form = trigger.closest("form.searchform");
      var inp = form ? form.querySelector('input[type="search"], input[name="s"]') : null;
      openSearch(inp ? inp.value : "");
    }
  }, true);

  // 3. Capture LadiPage consultation/order forms (dai-ly.html, xit-ve-ran.html) into D1 /api/leads
  function submitLadiForm(form) {
    if (!form) return;
    var nameEl = form.querySelector('input[name="name"]');
    var phoneEl = form.querySelector('input[name="phone"]');
    var addrEl = form.querySelector('input[name="address"]');
    var qtyEl = form.querySelector('input[name="quantity"]');
    var prodEl = form.querySelector('select[name="form_item23"], select');
    var name = nameEl ? nameEl.value.trim() : "";
    var phone = phoneEl ? phoneEl.value.trim() : "";
    if (!name || !phone) {
      showToast("Vui lòng nhập đầy đủ Họ tên và Số điện thoại!");
      if (!name && nameEl) nameEl.focus();
      else if (phoneEl) phoneEl.focus();
      return;
    }
    var payload = {
      name: name,
      phone: phone,
      address: addrEl ? addrEl.value.trim() : "",
      product_name: prodEl ? (prodEl.value || "") : "",
      quantity: qtyEl && qtyEl.value ? parseInt(qtyEl.value, 10) || 1 : 1,
      source_page: location.pathname
    };
    fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok) {
          showToast("Đã ghi nhận thông tin! MasterCare sẽ liên hệ lại ngay.");
          form.reset();
        } else {
          showToast((d && d.error) || "Không gửi được, vui lòng nhắn Zalo 0776552555.");
        }
      })
      .catch(function () {
        showToast("Lỗi kết nối — anh/chị nhắn trực tiếp Zalo 0776552555 giúp shop nhé.");
      });
  }

  document.addEventListener("click", function (e) {
    var ladiBtn = e.target.closest("form.ladi-form .ladi-button, form.ladi-form button[type='submit']");
    if (ladiBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      submitLadiForm(ladiBtn.closest("form.ladi-form"));
    }
  }, true);

  document.addEventListener("submit", function (e) {
    var ladiForm = e.target.closest("form.ladi-form");
    if (ladiForm) {
      e.preventDefault();
      e.stopImmediatePropagation();
      submitLadiForm(ladiForm);
    }
  }, true);

  // 4. Category filter tabs (index.html & shop.html): toggle BOTH section headings AND product grids
  var tabGroups = {
    "thuc-an-tuoi": ["section-thuc-an-tuoi", "grid-thuc-an-tuoi"],
    "thuc-an-say-kho": ["section-thuc-an-say-kho", "grid-thuc-an-say-kho"],
    "my-pham": ["section-my-pham", "grid-my-pham"],
    "tat-ca": ["section-tat-ca-san-pham", "grid-tat-ca-san-pham"]
  };
  document.addEventListener("click", function (e) {
    var tabBtn = e.target.closest(".home-tab-btn");
    if (!tabBtn) return;
    e.preventDefault();
    var target = tabBtn.getAttribute("data-target") || "all";
    document.querySelectorAll(".home-tab-btn").forEach(function (b) {
      b.style.background = "#fff";
      b.style.color = "#444";
      b.style.border = "1px solid #ddd";
      b.classList.remove("active");
    });
    tabBtn.style.background = "#1c3d5a";
    tabBtn.style.color = "#fff";
    tabBtn.style.border = "1px solid #1c3d5a";
    tabBtn.classList.add("active");

    Object.keys(tabGroups).forEach(function (key) {
      var show = target === "all" || target === key;
      tabGroups[key].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (id.indexOf("grid-") === 0) {
          el.style.display = show ? "flex" : "none";
        } else {
          el.style.display = show ? "block" : "none";
        }
      });
    });

    document.querySelectorAll(".row_xemthem").forEach(function (row) {
      if (row.querySelector(".btn_xemthem")) {
        row.style.display = target === "all" ? "" : "none";
      }
    });
  });
})();
