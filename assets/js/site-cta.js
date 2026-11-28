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
    // BEGIN_SHOPEE_SEARCH_ITEMS
    {"title": "Cần Câu Mèo Dây Thép - Cây Vờn Mèo Lông Vũ Đồ Chơi Cho Mèo Có Chuông Chất Liệu Thép Dẻo", "url": "https://shopee.vn/C%E1%BA%A7n-C%C3%A2u-M%C3%A8o-D%C3%A2y-Th%C3%A9p-C%C3%A2y-V%E1%BB%9Dn-M%C3%A8o-L%C3%B4ng-V%C5%A9-%C4%90%E1%BB%93-Ch%C6%A1i-Cho-M%C3%A8o-C%C3%B3-Chu%C3%B4ng-Ch%E1%BA%A5t-Li%E1%BB%87u-Th%C3%A9p-D%E1%BA%BBo-i.366273305.29111935476", "type": "Sản phẩm", "price": "22.000₫"},
    {"title": "Khăn Tắm MASTERCARE Dành Cho Chó Mèo Thấm Hút Nhanh Siêu Tiện Dụng Sạch Nước Trên Người Bé 40x30cm (màu ngẫu nhiên)", "url": "https://shopee.vn/Kh%C4%83n-T%E1%BA%AFm-MASTERCARE-D%C3%A0nh-Cho-Ch%C3%B3-M%C3%A8o-Th%E1%BA%A5m-H%C3%BAt-Nhanh-Si%C3%AAu-Ti%E1%BB%87n-D%E1%BB%A5ng-S%E1%BA%A1ch-N%C6%B0%E1%BB%9Bc-Tr%C3%AAn-Ng%C6%B0%E1%BB%9Di-B%C3%A9-40x30cm-(m%C3%A0u-ng%E1%BA%ABu-nhi%C3%AAn)-i.366273305.4172880272", "type": "Sản phẩm", "price": "69.000₫"},
    {"title": "Nhỏ Mắt Chó Mèo Chống Chảy Nước Mắt Ố Lông Mắt Chảy Ghèn Cân Bằng Điều Tiết Tuyến Lệ MASTERCARE", "url": "https://shopee.vn/Nh%E1%BB%8F-M%E1%BA%AFt-Ch%C3%B3-M%C3%A8o-Ch%E1%BB%91ng-Ch%E1%BA%A3y-N%C6%B0%E1%BB%9Bc-M%E1%BA%AFt-%E1%BB%90-L%C3%B4ng-M%E1%BA%AFt-Ch%E1%BA%A3y-Gh%C3%A8n-C%C3%A2n-B%E1%BA%B1ng-%C4%90i%E1%BB%81u-Ti%E1%BA%BFt-Tuy%E1%BA%BFn-L%E1%BB%87-MASTERCARE-i.366273305.19295451209", "type": "Sản phẩm", "price": "139.000₫"},
    {"title": "Sữa Tắm Chó Poodle MASTERCARE For Pet Các Loại Bé Lông Màu Khử Mùi Ngừa Ve Rận Lưu Hương", "url": "https://shopee.vn/S%E1%BB%AFa-T%E1%BA%AFm-Ch%C3%B3-Poodle-MASTERCARE-For-Pet-C%C3%A1c-Lo%E1%BA%A1i-B%C3%A9-L%C3%B4ng-M%C3%A0u-Kh%E1%BB%AD-M%C3%B9i-Ng%E1%BB%ABa-Ve-R%E1%BA%ADn-L%C6%B0u-H%C6%B0%C6%A1ng-i.366273305.6491767296", "type": "Sản phẩm", "price": "390.000₫"},
    {"title": "Hạt Cho Chó MASTERCARE Full Topping Ngon Miệng Dễ Ăn Đầy Đủ Chât Dinh Dưỡng Hết Kén Ăn 500gr", "url": "https://shopee.vn/H%E1%BA%A1t-Cho-Ch%C3%B3-MASTERCARE-Full-Topping-Ngon-Mi%E1%BB%87ng-D%E1%BB%85-%C4%82n-%C4%90%E1%BA%A7y-%C4%90%E1%BB%A7-Ch%C3%A2t-Dinh-D%C6%B0%E1%BB%A1ng-H%E1%BA%BFt-K%C3%A9n-%C4%82n-500gr-i.366273305.19984291889", "type": "Sản phẩm", "price": "345.000₫"},
    {"title": "Nước Rửa Tai Cho Chó Mèo - Làm Sạch Tai Ngừa Vi Khuẩn Ve Rận Viêm Tai Khử Mùi Hôi MASTERCARE 100 ML", "url": "https://shopee.vn/N%C6%B0%E1%BB%9Bc-R%E1%BB%ADa-Tai-Cho-Ch%C3%B3-M%C3%A8o-L%C3%A0m-S%E1%BA%A1ch-Tai-Ng%E1%BB%ABa-Vi-Khu%E1%BA%A9n-Ve-R%E1%BA%ADn-Vi%C3%AAm-Tai-Kh%E1%BB%AD-M%C3%B9i-H%C3%B4i-MASTERCARE-100-ML-i.366273305.20385732556", "type": "Sản phẩm", "price": "139.000₫"},
    {"title": "Lược Chải Ve rận cho Chó Mèo MASTERCARE Tiện Dụng, Giải Pháp Hiệu Quả Cho Bộ Lông Sạch Khỏe", "url": "https://shopee.vn/L%C6%B0%E1%BB%A3c-Ch%E1%BA%A3i-Ve-r%E1%BA%ADn-cho-Ch%C3%B3-M%C3%A8o-MASTERCARE-Ti%E1%BB%87n-D%E1%BB%A5ng-Gi%E1%BA%A3i-Ph%C3%A1p-Hi%E1%BB%87u-Qu%E1%BA%A3-Cho-B%E1%BB%99-L%C3%B4ng-S%E1%BA%A1ch-Kh%E1%BB%8Fe-i.366273305.43020576844", "type": "Sản phẩm", "price": "19.000₫"},
    {"title": "Lược chải ve rận cho chó mèo, lược chải lông có nút bấm", "url": "https://shopee.vn/L%C6%B0%E1%BB%A3c-ch%E1%BA%A3i-ve-r%E1%BA%ADn-cho-ch%C3%B3-m%C3%A8o-l%C6%B0%E1%BB%A3c-ch%E1%BA%A3i-l%C3%B4ng-c%C3%B3-n%C3%BAt-b%E1%BA%A5m-i.366273305.57801490524", "type": "Sản phẩm", "price": "19.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Cho Chó Mèo – Ngừa Ghẻ Nấm Da – An Toàn Từ 2 Tháng Tuổi MasterCare Premium", "url": "https://shopee.vn/X%E1%BB%8Bt-Ve-R%E1%BA%ADn-C%E1%BA%A5p-T%E1%BB%91c-Cho-Ch%C3%B3-M%C3%A8o-%E2%80%93-Ng%E1%BB%ABa-Gh%E1%BA%BB-N%E1%BA%A5m-Da-%E2%80%93-An-To%C3%A0n-T%E1%BB%AB-2-Th%C3%A1ng-Tu%E1%BB%95i-MasterCare-Premium-i.366273305.25240674743", "type": "Sản phẩm", "price": "151.000₫"},
    {"title": "Găng Tay Tắm Chó Mèo Silicon Cao Cấp MASTERCARE FOR PET – Tạo Bọt Nhanh, Dễ Vệ Sinh", "url": "https://shopee.vn/G%C4%83ng-Tay-T%E1%BA%AFm-Ch%C3%B3-M%C3%A8o-Silicon-Cao-C%E1%BA%A5p-MASTERCARE-FOR-PET-%E2%80%93-T%E1%BA%A1o-B%E1%BB%8Dt-Nhanh-D%E1%BB%85-V%E1%BB%87-Sinh-i.366273305.53454295254", "type": "Sản phẩm", "price": "49.000₫"},
    {"title": "Kềm Cắt Móng Chó Mèo MasterCare Tặng Kèm Dũa Siêu Bền Sắc Bén Được Dùng Trong Spa Thú Cưng", "url": "https://shopee.vn/K%E1%BB%81m-C%E1%BA%AFt-M%C3%B3ng-Ch%C3%B3-M%C3%A8o-MasterCare-T%E1%BA%B7ng-K%C3%A8m-D%C5%A9a-Si%C3%AAu-B%E1%BB%81n-S%E1%BA%AFc-B%C3%A9n-%C4%90%C6%B0%E1%BB%A3c-D%C3%B9ng-Trong-Spa-Th%C3%BA-C%C6%B0ng-i.366273305.43360968111", "type": "Sản phẩm", "price": "55.000₫"},
    {"title": "Snack Xương Gặm Sạch Răng Chó Mèo - Bổ Sung Dinh Dưỡng", "url": "https://shopee.vn/Snack-X%C6%B0%C6%A1ng-G%E1%BA%B7m-S%E1%BA%A1ch-R%C4%83ng-Ch%C3%B3-M%C3%A8o-B%E1%BB%95-Sung-Dinh-D%C6%B0%E1%BB%A1ng-i.366273305.22555752790", "type": "Sản phẩm", "price": "55.000₫"},
    {"title": "Gan Bò Sấy Khô Chó Mèo Chống Kén Ăn Đẹp Da Giảm Rụng Lông Sáng Mắt Tốt Tim Mạch MASTERCARE 90g", "url": "https://shopee.vn/Gan-B%C3%B2-S%E1%BA%A5y-Kh%C3%B4-Ch%C3%B3-M%C3%A8o-Ch%E1%BB%91ng-K%C3%A9n-%C4%82n-%C4%90%E1%BA%B9p-Da-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-S%C3%A1ng-M%E1%BA%AFt-T%E1%BB%91t-Tim-M%E1%BA%A1ch-MASTERCARE-90g-i.366273305.18578916018", "type": "Sản phẩm", "price": "110.000₫"},
    {"title": "Hạt Cho Chó Tập Ăn Full Topping Ngon Miệng Dễ Ăn Đầy Đủ Chất Dinh Dưỡng 500g Master Care For Pet", "url": "https://shopee.vn/H%E1%BA%A1t-Cho-Ch%C3%B3-T%E1%BA%ADp-%C4%82n-Full-Topping-Ngon-Mi%E1%BB%87ng-D%E1%BB%85-%C4%82n-%C4%90%E1%BA%A7y-%C4%90%E1%BB%A7-Ch%E1%BA%A5t-Dinh-D%C6%B0%E1%BB%A1ng-500g-Master-Care-For-Pet-i.366273305.29378282492", "type": "Sản phẩm", "price": "90.000₫"},
    {"title": "Hạt cho chó Poodle 500g Mix nhiều loại thịt - Hạt Cao Cấp Bổ Sung Chất Dinh Dưỡng đầy đủ cho Chó", "url": "https://shopee.vn/H%E1%BA%A1t-cho-ch%C3%B3-Poodle-500g-Mix-nhi%E1%BB%81u-lo%E1%BA%A1i-th%E1%BB%8Bt-H%E1%BA%A1t-Cao-C%E1%BA%A5p-B%E1%BB%95-Sung-Ch%E1%BA%A5t-Dinh-D%C6%B0%E1%BB%A1ng-%C4%91%E1%BA%A7y-%C4%91%E1%BB%A7-cho-Ch%C3%B3-i.366273305.25429151238", "type": "Sản phẩm", "price": "135.000₫"},
    {"title": "[Tặng Dầu Cá 100ml] Hạt cho Chó 2.7kg Thức Ăn Mix nhiều loại topping, giàu dinh dưỡng - MASTERCARE", "url": "https://shopee.vn/-T%E1%BA%B7ng-D%E1%BA%A7u-C%C3%A1-100ml-H%E1%BA%A1t-cho-Ch%C3%B3-2.7kg-Th%E1%BB%A9c-%C4%82n-Mix-nhi%E1%BB%81u-lo%E1%BA%A1i-topping-gi%C3%A0u-dinh-d%C6%B0%E1%BB%A1ng-MASTERCARE-i.366273305.29664268650", "type": "Sản phẩm", "price": "280.000₫"},
    {"title": "Sữa Tắm Cho Chó Ngăn Ngừa Ve Ghẻ Nấm Khử Mùi Hôi Và Làm Mượt Lông Lưu Hương 7 Ngày MASTERCARE 250 ML", "url": "https://shopee.vn/S%E1%BB%AFa-T%E1%BA%AFm-Cho-Ch%C3%B3-Ng%C4%83n-Ng%E1%BB%ABa-Ve-Gh%E1%BA%BB-N%E1%BA%A5m-Kh%E1%BB%AD-M%C3%B9i-H%C3%B4i-V%C3%A0-L%C3%A0m-M%C6%B0%E1%BB%A3t-L%C3%B4ng-L%C6%B0u-H%C6%B0%C6%A1ng-7-Ng%C3%A0y-MASTERCARE-250-ML-i.366273305.10711296696", "type": "Sản phẩm", "price": "130.000₫"},
    {"title": "Dầu Cá Hồi Chó Mèo Giảm Rụng Lông Đẹp Da Ăn Ngon Bổ Não Bổ Sung Canxi Chắc Xương MasterCare 50ML", "url": "https://shopee.vn/D%E1%BA%A7u-C%C3%A1-H%E1%BB%93i-Ch%C3%B3-M%C3%A8o-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-%C4%90%E1%BA%B9p-Da-%C4%82n-Ngon-B%E1%BB%95-N%C3%A3o-B%E1%BB%95-Sung-Canxi-Ch%E1%BA%AFc-X%C6%B0%C6%A1ng-MasterCare-50ML-i.366273305.15533910089", "type": "Sản phẩm", "price": "109.000₫"},
    {"title": "Nước Hoa Cho Chó Mèo Cao Cấp Thơm Lâu Khử Mùi Tốt Không Gây Dị Ứng MASTERCARE 20ml", "url": "https://shopee.vn/N%C6%B0%E1%BB%9Bc-Hoa-Cho-Ch%C3%B3-M%C3%A8o-Cao-C%E1%BA%A5p-Th%C6%A1m-L%C3%A2u-Kh%E1%BB%AD-M%C3%B9i-T%E1%BB%91t-Kh%C3%B4ng-G%C3%A2y-D%E1%BB%8B-%E1%BB%A8ng-MASTERCARE-20ml-i.366273305.23967996783", "type": "Sản phẩm", "price": "178.000₫"},
    {"title": "Serum Dưỡng Lông Chó Mèo MASTERCARE Khử Mùi Tốt Giúp Phục Hồi Lông Bị Hư Tổn Thơm Lâu Mềm Mượt", "url": "https://shopee.vn/Serum-D%C6%B0%C6%A1%CC%83ng-L%C3%B4ng-Ch%C3%B3-M%C3%A8o-MASTERCARE-Kh%E1%BB%AD-M%C3%B9i-T%E1%BB%91t-Gi%C3%BAp-Ph%E1%BB%A5c-H%E1%BB%93i-L%C3%B4ng-B%E1%BB%8B-H%C6%B0-T%E1%BB%95n-Th%C6%A1m-L%C3%A2u-M%E1%BB%81m-M%C6%B0%E1%BB%A3t-i.366273305.13483845122", "type": "Sản phẩm", "price": "165.000₫"},
    {"title": "Xịt Khử Mùi Diệt Khuẩn (100ml) Vệ Sinh Mùi Hôi, Chỗ Ở Của Thú Cưng MASTERCARE FOR PET", "url": "https://shopee.vn/X%E1%BB%8Bt-Kh%E1%BB%AD-M%C3%B9i-Di%E1%BB%87t-Khu%E1%BA%A9n-(100ml)-V%E1%BB%87-Sinh-M%C3%B9i-H%C3%B4i-Ch%E1%BB%97-%E1%BB%9E-C%E1%BB%A7a-Th%C3%BA-C%C6%B0ng-MASTERCARE-FOR-PET-i.366273305.23471675847", "type": "Sản phẩm", "price": "83.000₫"},
    {"title": "Xịt Thơm Miệng Khử Mùi Hôi Giúp Răng Miệng Chó Mèo Luôn Thơm Mát Thoải Mái MASTERCARE For Pet 50 ML", "url": "https://shopee.vn/X%E1%BB%8Bt-Th%C6%A1m-Mi%E1%BB%87ng-Kh%E1%BB%AD-M%C3%B9i-H%C3%B4i-Gi%C3%BAp-R%C4%83ng-Mi%E1%BB%87ng-Ch%C3%B3-M%C3%A8o-Lu%C3%B4n-Th%C6%A1m-M%C3%A1t-Tho%E1%BA%A3i-M%C3%A1i-MASTERCARE-For-Pet-50-ML-i.366273305.16597906759", "type": "Sản phẩm", "price": "98.000₫"},
    {"title": "Lòng Đỏ Trứng Sấy Khô Cho Mèo Chó MASTERCARE Hỗ Trợ Dinh Dưỡng Cho Thú Cưng Ăn Vặt 90G", "url": "https://shopee.vn/L%C3%B2ng-%C4%90%E1%BB%8F-Tr%E1%BB%A9ng-S%E1%BA%A5y-Kh%C3%B4-Cho-M%C3%A8o-Ch%C3%B3-MASTERCARE-H%E1%BB%97-Tr%E1%BB%A3-Dinh-D%C6%B0%E1%BB%A1ng-Cho-Th%C3%BA-C%C6%B0ng-%C4%82n-V%E1%BA%B7t-90G-i.366273305.22939916192", "type": "Sản phẩm", "price": "98.000₫"},
    {"title": "Gan Gà Viên Sấy Khô Chó Mèo Chống Kén Ăn Đẹp Da Giảm Rụng Lông Sáng Mắt Tốt Tim Mạch MASTERCARE 90g", "url": "https://shopee.vn/Gan-G%C3%A0-Vi%C3%AAn-S%E1%BA%A5y-Kh%C3%B4-Ch%C3%B3-M%C3%A8o-Ch%E1%BB%91ng-K%C3%A9n-%C4%82n-%C4%90%E1%BA%B9p-Da-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-S%C3%A1ng-M%E1%BA%AFt-T%E1%BB%91t-Tim-M%E1%BA%A1ch-MASTERCARE-90g-i.366273305.21978888798", "type": "Sản phẩm", "price": "109.000₫"},
    {"title": "Gan Vịt Sấy Khô Cho Mèo Chó MASTERCARE Thực Phẩm Tiện Lợi Hỗ Trợ Dinh Dưỡng Cho Thú Cưng 90G", "url": "https://shopee.vn/Gan-V%E1%BB%8Bt-S%E1%BA%A5y-Kh%C3%B4-Cho-M%C3%A8o-Ch%C3%B3-MASTERCARE-Th%E1%BB%B1c-Ph%E1%BA%A9m-Ti%E1%BB%87n-L%E1%BB%A3i-H%E1%BB%97-Tr%E1%BB%A3-Dinh-D%C6%B0%E1%BB%A1ng-Cho-Th%C3%BA-C%C6%B0ng-90G-i.366273305.21378889741", "type": "Sản phẩm", "price": "110.000₫"},
    {"title": "Hạt Cho Mèo Con Dễ Tiêu Hóa Tăng Cường Miễn Dịch Giàu Canxi Phát Triển Toàn Diện MasterCare 500g", "url": "https://shopee.vn/H%E1%BA%A1t-Cho-M%C3%A8o-Con-D%E1%BB%85-Ti%C3%AAu-H%C3%B3a-T%C4%83ng-C%C6%B0%E1%BB%9Dng-Mi%E1%BB%85n-D%E1%BB%8Bch-Gi%C3%A0u-Canxi-Ph%C3%A1t-Tri%E1%BB%83n-To%C3%A0n-Di%E1%BB%87n-MasterCare-500g-i.366273305.24687153109", "type": "Sản phẩm", "price": "99.000₫"},
    {"title": "Gà Sấy Khô Cho Mèo MASTERCARE Hỗ Trợ Dinh Dưỡng, Giàu Đạm, Dễ Tiêu Hoá Cho Thú Cưng 90G", "url": "https://shopee.vn/G%C3%A0-S%E1%BA%A5y-Kh%C3%B4-Cho-M%C3%A8o-MASTERCARE-H%E1%BB%97-Tr%E1%BB%A3-Dinh-D%C6%B0%E1%BB%A1ng-Gi%C3%A0u-%C4%90%E1%BA%A1m-D%E1%BB%85-Ti%C3%AAu-Ho%C3%A1-Cho-Th%C3%BA-C%C6%B0ng-90G-i.366273305.27378282619", "type": "Sản phẩm", "price": "109.000₫"},
    {"title": "Gà Sấy Khô Cho Chó Mèo MASTERCARE - Thực Phẩm Hỗ Trợ Dinh Dưỡng, Huấn Luyện Cho Thú Cưng 90G", "url": "https://shopee.vn/G%C3%A0-S%E1%BA%A5y-Kh%C3%B4-Cho-Ch%C3%B3-M%C3%A8o-MASTERCARE-Th%E1%BB%B1c-Ph%E1%BA%A9m-H%E1%BB%97-Tr%E1%BB%A3-Dinh-D%C6%B0%E1%BB%A1ng-Hu%E1%BA%A5n-Luy%E1%BB%87n-Cho-Th%C3%BA-C%C6%B0ng-90G-i.366273305.19678813384", "type": "Sản phẩm", "price": "551.000₫"},
    {"title": "Xịt Ve,Ghẻ,Nấm,Rận Chó Mèo MASTERCARE Giúp Bé Luôn Khỏe Mạnh Ngăn Ngừa Các Bệnh Về Da Và Nơi Ở 100ml", "url": "https://shopee.vn/X%E1%BB%8Bt-Ve-Gh%E1%BA%BB-N%E1%BA%A5m-R%E1%BA%ADn-Ch%C3%B3-M%C3%A8o-MASTERCARE-Gi%C3%BAp-B%C3%A9-Lu%C3%B4n-Kh%E1%BB%8Fe-M%E1%BA%A1nh-Ng%C4%83n-Ng%E1%BB%ABa-C%C3%A1c-B%E1%BB%87nh-V%E1%BB%81-Da-V%C3%A0-N%C6%A1i-%E1%BB%9E-100ml-i.366273305.11311302890", "type": "Sản phẩm", "price": "139.000₫"},
    {"title": "Sữa Tắm Chó Hương LEO Khử Mùi Hôi Thơm Mát Ngăn Ngừa Ve Ghẻ Nấm Lưu Hương Lâu Mềm Mượt MASTERCARE", "url": "https://shopee.vn/S%E1%BB%AFa-T%E1%BA%AFm-Ch%C3%B3-H%C6%B0%C6%A1ng-LEO-Kh%E1%BB%AD-M%C3%B9i-H%C3%B4i-Th%C6%A1m-M%C3%A1t-Ng%C4%83n-Ng%E1%BB%ABa-Ve-Gh%E1%BA%BB-N%E1%BA%A5m-L%C6%B0u-H%C6%B0%C6%A1ng-L%C3%A2u-M%E1%BB%81m-M%C6%B0%E1%BB%A3t-MASTERCARE-i.366273305.20487886089", "type": "Sản phẩm", "price": "279.000₫"},
    {"title": "Dầu Cá Hồi Chó Mèo Giảm Rụng Lông Đẹp Da Ăn Ngon Bổ Não Bổ Sung Canxi Chắc Xương MasterCare 100 ML", "url": "https://shopee.vn/D%E1%BA%A7u-C%C3%A1-H%E1%BB%93i-Ch%C3%B3-M%C3%A8o-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-%C4%90%E1%BA%B9p-Da-%C4%82n-Ngon-B%E1%BB%95-N%C3%A3o-B%E1%BB%95-Sung-Canxi-Ch%E1%BA%AFc-X%C6%B0%C6%A1ng-MasterCare-100-ML-i.366273305.14135575862", "type": "Sản phẩm", "price": "79.000₫"},
    {"title": "Dầu Cá Hồi Cho Chó Mèo Hỗ Trợ Đẹp Da Mềm Mượt Chống Rụng Lông Mùi Nồng Giảm Kén Ăn Sáng Mắt 50ML", "url": "https://shopee.vn/D%E1%BA%A7u-C%C3%A1-H%E1%BB%93i-Cho-Ch%C3%B3-M%C3%A8o-H%E1%BB%97-Tr%E1%BB%A3-%C4%90%E1%BA%B9p-Da-M%E1%BB%81m-M%C6%B0%E1%BB%A3t-Ch%E1%BB%91ng-R%E1%BB%A5ng-L%C3%B4ng-M%C3%B9i-N%E1%BB%93ng-Gi%E1%BA%A3m-K%C3%A9n-%C4%82n-S%C3%A1ng-M%E1%BA%AFt-50ML-i.366273305.23266823046", "type": "Sản phẩm", "price": "79.000₫"},
    {"title": "Dầu Cá Hồi cho Chó Mèo Giảm Rụng Lông GYMPET - bổ sung Omega-3 giúp lông mềm mượt hiệu quả nhanh", "url": "https://shopee.vn/D%E1%BA%A7u-C%C3%A1-H%E1%BB%93i-cho-Ch%C3%B3-M%C3%A8o-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-GYMPET-b%E1%BB%95-sung-Omega-3-gi%C3%BAp-l%C3%B4ng-m%E1%BB%81m-m%C6%B0%E1%BB%A3t-hi%E1%BB%87u-qu%E1%BA%A3-nhanh-i.366273305.28419448286", "type": "Sản phẩm", "price": "79.000₫"},
    {"title": "Xương Gặm Orgo MASTERCARE For Pet Sạch Răng Thơm Miệng Bổ Sung Canxi Giúp Bé Gặm Khi Nghiến Răng", "url": "https://shopee.vn/X%C6%B0%C6%A1ng-G%E1%BA%B7m-Orgo-MASTERCARE-For-Pet-S%E1%BA%A1ch-R%C4%83ng-Th%C6%A1m-Mi%E1%BB%87ng-B%E1%BB%95-Sung-Canxi-Gi%C3%BAp-B%C3%A9-G%E1%BA%B7m-Khi-Nghi%E1%BA%BFn-R%C4%83ng-i.366273305.28702390158", "type": "Sản phẩm", "price": "84.000₫"},
    {"title": "Khăn Tắm Cho Chó Lông Dài Poodle Alaska Husky Samoyed Thấm Hút Nhanh Siêu Nhanh Giảm Thời Gian Sấy (màu ngẫu nhiên)", "url": "https://shopee.vn/Kh%C4%83n-T%E1%BA%AFm-Cho-Ch%C3%B3-L%C3%B4ng-D%C3%A0i-Poodle-Alaska-Husky-Samoyed-Th%E1%BA%A5m-H%C3%BAt-Nhanh-Si%C3%AAu-Nhanh-Gi%E1%BA%A3m-Th%E1%BB%9Di-Gian-S%E1%BA%A5y-(m%C3%A0u-ng%E1%BA%ABu-nhi%C3%AAn)-i.366273305.40720568390", "type": "Sản phẩm", "price": "119.000₫"},
    {"title": "Viên Nhai Bổ Sung CANXI Cho Chó Mèo – Ngừa Còi Xương, Lên Tai, Liền Xương Nhanh - SUPPER CANXI", "url": "https://shopee.vn/Vi%C3%AAn-Nhai-B%E1%BB%95-Sung-CANXI-Cho-Ch%C3%B3-M%C3%A8o-%E2%80%93-Ng%E1%BB%ABa-C%C3%B2i-X%C6%B0%C6%A1ng-L%C3%AAn-Tai-Li%E1%BB%81n-X%C6%B0%C6%A1ng-Nhanh-SUPPER-CANXI-i.366273305.28656192289", "type": "Sản phẩm", "price": "149.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Premium– Diệt Sạch Ve Rận Bọ Chét, An Toàn Cho Thú Cưng và Chủ MasterCare For Pet", "url": "https://shopee.vn/X%E1%BB%8Bt-Ve-R%E1%BA%ADn-C%E1%BA%A5p-T%E1%BB%91c-Premium%E2%80%93-Di%E1%BB%87t-S%E1%BA%A1ch-Ve-R%E1%BA%ADn-B%E1%BB%8D-Ch%C3%A9t-An-To%C3%A0n-Cho-Th%C3%BA-C%C6%B0ng-v%C3%A0-Ch%E1%BB%A7-MasterCare-For-Pet-i.366273305.29379038787", "type": "Sản phẩm", "price": "138.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Premium MasterCare – Diệt Sạch Bọ Chét, An Toàn, Hiệu Quả Nhanh, Sạch Môi Trường", "url": "https://shopee.vn/X%E1%BB%8Bt-Ve-R%E1%BA%ADn-C%E1%BA%A5p-T%E1%BB%91c-Premium-MasterCare-%E2%80%93-Di%E1%BB%87t-S%E1%BA%A1ch-B%E1%BB%8D-Ch%C3%A9t-An-To%C3%A0n-Hi%E1%BB%87u-Qu%E1%BA%A3-Nhanh-S%E1%BA%A1ch-M%C3%B4i-Tr%C6%B0%E1%BB%9Dng-i.366273305.28922215808", "type": "Sản phẩm", "price": "138.000₫"},
    {"title": "Xịt Ve, Ghẻ, Nấm, Rận Chó Mèo MASTERCARE Ngăn Ngừa Các Bệnh Về Da Và Nơi Ở", "url": "https://shopee.vn/X%E1%BB%8Bt-Ve-Gh%E1%BA%BB-N%E1%BA%A5m-R%E1%BA%ADn-Ch%C3%B3-M%C3%A8o-MASTERCARE-Ng%C4%83n-Ng%E1%BB%ABa-C%C3%A1c-B%E1%BB%87nh-V%E1%BB%81-Da-V%C3%A0-N%C6%A1i-%E1%BB%9E-i.366273305.28128273978", "type": "Sản phẩm", "price": "139.000₫"},
    {"title": "COMBO 2 Chai Xịt Ve Rận Premium 250ml – Diệt Sạch Ve Rận Bọ Chét, An Toàn Cho Thú Cưng và Chủ", "url": "https://shopee.vn/COMBO-2-Chai-X%E1%BB%8Bt-Ve-R%E1%BA%ADn-Premium-250ml-%E2%80%93-Di%E1%BB%87t-S%E1%BA%A1ch-Ve-R%E1%BA%ADn-B%E1%BB%8D-Ch%C3%A9t-An-To%C3%A0n-Cho-Th%C3%BA-C%C6%B0ng-v%C3%A0-Ch%E1%BB%A7-i.366273305.27079033999", "type": "Sản phẩm", "price": "299.000₫"},
    {"title": "Bàn Chải Tắm Silicon MASTERCARE Cho Chó Mèo Bàn Chải Tắm Thú Cưng Cao Cấp Mềm Mại Hàng Chất Lượng", "url": "https://shopee.vn/B%C3%A0n-Ch%E1%BA%A3i-T%E1%BA%AFm-Silicon-MASTERCARE-Cho-Ch%C3%B3-M%C3%A8o-B%C3%A0n-Ch%E1%BA%A3i-T%E1%BA%AFm-Th%C3%BA-C%C6%B0ng-Cao-C%E1%BA%A5p-M%E1%BB%81m-M%E1%BA%A1i-H%C3%A0ng-Ch%E1%BA%A5t-L%C6%B0%E1%BB%A3ng-i.366273305.20532991788", "type": "Sản phẩm", "price": "49.000₫"},
    {"title": "Lược Chải Ve Chó Mèo MASTERCARE Tiện Dụng, Giải Pháp Hiệu Quả Cho Bộ Lông Sạch Khỏe", "url": "https://shopee.vn/L%C6%B0%E1%BB%A3c-Ch%E1%BA%A3i-Ve-Ch%C3%B3-M%C3%A8o-MASTERCARE-Ti%E1%BB%87n-D%E1%BB%A5ng-Gi%E1%BA%A3i-Ph%C3%A1p-Hi%E1%BB%87u-Qu%E1%BA%A3-Cho-B%E1%BB%99-L%C3%B4ng-S%E1%BA%A1ch-Kh%E1%BB%8Fe-i.366273305.26477278696", "type": "Sản phẩm", "price": "19.000₫"},
    {"title": "[Combo 50] Túi Hốt Phân Chó Mèo Cuộn Tiện Lợi Khử Mùi Thân Thiện Môi Trường Túi Đựng Phân Thú Cưng Đi Dạo Dọn Vệ Sinh", "url": "https://shopee.vn/-Combo-50-T%C3%BAi-H%E1%BB%91t-Ph%C3%A2n-Ch%C3%B3-M%C3%A8o-Cu%E1%BB%99n-Ti%E1%BB%87n-L%E1%BB%A3i-Kh%E1%BB%AD-M%C3%B9i-Th%C3%A2n-Thi%E1%BB%87n-M%C3%B4i-Tr%C6%B0%E1%BB%9Dng-T%C3%BAi-%C4%90%E1%BB%B1ng-Ph%C3%A2n-Th%C3%BA-C%C6%B0ng-%C4%90i-D%E1%BA%A1o-D%E1%BB%8Dn-V%E1%BB%87-Sinh-i.366273305.27954433964", "type": "Sản phẩm", "price": "99.000₫"},
    {"title": "Lược Chải Lông Chó Mèo MASTERCARE Có Nút Bấm Chống Rối Và Giảm Rụng Lông Gọn Gàng Sạch Sẽ", "url": "https://shopee.vn/L%C6%B0%E1%BB%A3c-Ch%E1%BA%A3i-L%C3%B4ng-Ch%C3%B3-M%C3%A8o-MASTERCARE-C%C3%B3-N%C3%BAt-B%E1%BA%A5m-Ch%E1%BB%91ng-R%E1%BB%91i-V%C3%A0-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-G%E1%BB%8Dn-G%C3%A0ng-S%E1%BA%A1ch-S%E1%BA%BD-i.366273305.17581230054", "type": "Sản phẩm", "price": "98.000₫"},
    {"title": "Hạt Tăng Cơ Bắp Cho Bully, Pug, Bull, Becgie - Siêu Dinh Dưỡng, Thơm Ngon, Dễ Tiêu Hóa MasterCare", "url": "https://shopee.vn/H%E1%BA%A1t-T%C4%83ng-C%C6%A1-B%E1%BA%AFp-Cho-Bully-Pug-Bull-Becgie-Si%C3%AAu-Dinh-D%C6%B0%E1%BB%A1ng-Th%C6%A1m-Ngon-D%E1%BB%85-Ti%C3%AAu-H%C3%B3a-MasterCare-i.366273305.29472245660", "type": "Sản phẩm", "price": "120.000₫"},
    {"title": "Tinh Dầu Dưỡng Lông Cho Chó Mèo MASTERCARE For Pet Phiên Bản PLUS Giúp Bé Thơm Lâu Cả Tuần 45ML", "url": "https://shopee.vn/Tinh-D%E1%BA%A7u-D%C6%B0%E1%BB%A1ng-L%C3%B4ng-Cho-Ch%C3%B3-M%C3%A8o-MASTERCARE-For-Pet-Phi%C3%AAn-B%E1%BA%A3n-PLUS-Gi%C3%BAp-B%C3%A9-Th%C6%A1m-L%C3%A2u-C%E1%BA%A3-Tu%E1%BA%A7n-45ML-i.366273305.29105133809", "type": "Sản phẩm", "price": "244.000₫"},
    {"title": "Khăn Tắm MASTERCARE Dành Cho Chó Mèo Thấm Hút Nhanh Siêu Tiện Dụng kích thước 65x42cm (màu ngẫu nhiên)", "url": "https://shopee.vn/Kh%C4%83n-T%E1%BA%AFm-MASTERCARE-D%C3%A0nh-Cho-Ch%C3%B3-M%C3%A8o-Th%E1%BA%A5m-H%C3%BAt-Nhanh-Si%C3%AAu-Ti%E1%BB%87n-D%E1%BB%A5ng-k%C3%ADch-th%C6%B0%E1%BB%9Bc-65x42cm-(m%C3%A0u-ng%E1%BA%ABu-nhi%C3%AAn)-i.366273305.27451538195", "type": "Sản phẩm", "price": "70.000₫"},
    {"title": "Nước Lau Sàn Phòng Ngừa Lây Nhiễm Giun Sán Sang Người Kháng Khuẩn Khử Mùi Hôi Chó Mèo 1L MasterCare", "url": "https://shopee.vn/N%C6%B0%E1%BB%9Bc-Lau-S%C3%A0n-Ph%C3%B2ng-Ng%E1%BB%ABa-L%C3%A2y-Nhi%E1%BB%85m-Giun-S%C3%A1n-Sang-Ng%C6%B0%E1%BB%9Di-Kh%C3%A1ng-Khu%E1%BA%A9n-Kh%E1%BB%AD-M%C3%B9i-H%C3%B4i-Ch%C3%B3-M%C3%A8o-1L-MasterCare-i.366273305.42557959716", "type": "Sản phẩm", "price": "135.000₫"},
    {"title": "Nhỏ Mắt Cho Mèo Chuyên Viêm Kết Mạc Đục Thủy Tinh Thể Đỏ Chảy Nước Mắt Ghèn Mắt MasterCare", "url": "https://shopee.vn/Nh%E1%BB%8F-M%E1%BA%AFt-Cho-M%C3%A8o-Chuy%C3%AAn-Vi%C3%AAm-K%E1%BA%BFt-M%E1%BA%A1c-%C4%90%E1%BB%A5c-Th%E1%BB%A7y-Tinh-Th%E1%BB%83-%C4%90%E1%BB%8F-Ch%E1%BA%A3y-N%C6%B0%E1%BB%9Bc-M%E1%BA%AFt-Gh%C3%A8n-M%E1%BA%AFt-MasterCare-i.366273305.40462747033", "type": "Sản phẩm", "price": "139.000₫"},
    {"title": "Nhỏ Gáy Diệt Ve Cho Chó Mèo MASTERCARE Cao Cấp Lọ 1cc Hiệu Quả Tức Thì Đánh Bay Ve Ghẻ Cho Thú Cưng", "url": "https://shopee.vn/Nh%E1%BB%8F-G%C3%A1y-Di%E1%BB%87t-Ve-Cho-Ch%C3%B3-M%C3%A8o-MASTERCARE-Cao-C%E1%BA%A5p-L%E1%BB%8D-1cc-Hi%E1%BB%87u-Qu%E1%BA%A3-T%E1%BB%A9c-Th%C3%AC-%C4%90%C3%A1nh-Bay-Ve-Gh%E1%BA%BB-Cho-Th%C3%BA-C%C6%B0ng-i.366273305.12154281738", "type": "Sản phẩm", "price": "139.000₫"},
    {"title": "Thức Ăn Hạt Chứa Tinh Chất Dầu Cá Giúp Bé Dễ Ăn Giảm Rụng Lông Tốt Cho Tiêu Hóa Gói Gold Mix 500G", "url": "https://shopee.vn/Th%E1%BB%A9c-%C4%82n-H%E1%BA%A1t-Ch%E1%BB%A9a-Tinh-Ch%E1%BA%A5t-D%E1%BA%A7u-C%C3%A1-Gi%C3%BAp-B%C3%A9-D%E1%BB%85-%C4%82n-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-T%E1%BB%91t-Cho-Ti%C3%AAu-H%C3%B3a-G%C3%B3i-Gold-Mix-500G-i.366273305.28102421470", "type": "Sản phẩm", "price": "125.000₫"},
    {"title": "Hạt cho Chó Mix nhiều loại Thịt Sấy Giúp Bé Dễ Ăn Giảm Rụng Lông MASTERCARE Premium 500g", "url": "https://shopee.vn/H%E1%BA%A1t-cho-Ch%C3%B3-Mix-nhi%E1%BB%81u-lo%E1%BA%A1i-Th%E1%BB%8Bt-S%E1%BA%A5y-Gi%C3%BAp-B%C3%A9-D%E1%BB%85-%C4%82n-Gi%E1%BA%A3m-R%E1%BB%A5ng-L%C3%B4ng-MASTERCARE-Premium-500g-i.366273305.29152425282", "type": "Sản phẩm", "price": "403.000₫"},
    {"title": "Bánh Thưởng Bàn Chân cho Chó Mèo 5g", "url": "https://shopee.vn/B%C3%A1nh-Th%C6%B0%E1%BB%9Fng-B%C3%A0n-Ch%C3%A2n-cho-Ch%C3%B3-M%C3%A8o-5g-i.366273305.26088164641", "type": "Sản phẩm", "price": "50.000₫"},
    // END_SHOPEE_SEARCH_ITEMS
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
      if (m.url.indexOf("http") === 0) { a.target = "_blank"; a.rel = "noopener"; }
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
    "cham-soc": ["section-cham-soc", "grid-cham-soc"],
    "dinh-duong": ["section-dinh-duong", "grid-dinh-duong"],
    "phu-kien": ["section-phu-kien", "grid-phu-kien"],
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
