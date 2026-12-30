(function () {
  var ZALO_URL = "https://zalo.me/0776552555";
  var prefix =
    location.pathname.indexOf("/posts/") === 0 ||
    location.pathname.indexOf("/bai-viet/") === 0 ||
    location.pathname.indexOf("/san-pham/") === 0
      ? "../"
      : "";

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
    {"title": "Kềm Cắt Móng Chó Mèo MasterCare Tặng Kèm Dũa Siêu Bền Sắc Bén Được Dùng Trong Spa Thú Cưng", "url": "san-pham/kem-cat-mong-cho-meo-mastercare-tang-kem-dua-sieu-ben-sac-ben-duoc.html", "type": "Phụ kiện", "price": "55.000₫"},
    {"title": "Hạt Cho Chó MASTERCARE Full Topping Ngon Miệng Dễ Ăn Đầy Đủ Chât Dinh Dưỡng Hết Kén Ăn 500gr", "url": "san-pham/hat-cho-cho-mastercare-full-topping-ngon-mieng-de-an-day-du-chat.html", "type": "Hạt & Dinh dưỡng", "price": "344.000₫"},
    {"title": "Bàn Chải Tắm Silicon MASTERCARE Cho Chó Mèo Bàn Chải Tắm Thú Cưng Cao Cấp Mềm Mại Hàng Chất Lượng", "url": "san-pham/ban-chai-tam-silicon-mastercare-cho-cho-meo-ban-chai-tam-thu-cung.html", "type": "Phụ kiện", "price": "50.000₫"},
    {"title": "Sữa Tắm Chó Poodle MASTERCARE For Pet Các Loại Bé Lông Màu Khử Mùi Ngừa Ve Rận Lưu Hương", "url": "san-pham/sua-tam-cho-poodle-mastercare-for-pet-cac-loai-be-long-mau-khu-mui.html", "type": "Sữa tắm & Nước hoa", "price": "392.000₫"},
    {"title": "Lược Chải Lông Chó Mèo MASTERCARE Có Nút Bấm Chống Rối Và Giảm Rụng Lông Gọn Gàng Sạch Sẽ", "url": "san-pham/luoc-chai-long-cho-meo-mastercare-co-nut-bam-chong-roi-va-giam-rung.html", "type": "Phụ kiện", "price": "100.000₫"},
    {"title": "[Combo 50] Túi Hốt Phân Chó Mèo Cuộn Tiện Lợi Khử Mùi Thân Thiện Môi Trường Túi Đựng Phân Thú Cưng Đi Dạo Dọn Vệ Sinh", "url": "san-pham/combo-50-tui-hot-phan-cho-meo-cuon-tien-loi-khu-mui-than-thien-moi.html", "type": "Phụ kiện", "price": "99.000₫"},
    {"title": "Khăn Tắm MASTERCARE Dành Cho Chó Mèo Thấm Hút Nhanh Siêu Tiện Dụng Sạch Nước Trên Người Bé 40x30cm (màu ngẫu nhiên)", "url": "san-pham/khan-tam-mastercare-danh-cho-cho-meo-tham-hut-nhanh-sieu-tien-dung.html", "type": "Phụ kiện", "price": "69.000₫"},
    {"title": "Lược Chải Ve rận cho Chó Mèo MASTERCARE Tiện Dụng, Giải Pháp Hiệu Quả Cho Bộ Lông Sạch Khỏe", "url": "san-pham/luoc-chai-ve-ran-cho-cho-meo-mastercare-tien-dung-giai-phap-hieu.html", "type": "Phụ kiện", "price": "9.000₫"},
    {"title": "Lược chải ve rận cho chó mèo, lược chải lông có nút bấm", "url": "san-pham/luoc-chai-ve-ran-cho-cho-meo-luoc-chai-long-co-nut-bam.html", "type": "Phụ kiện", "price": "19.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Cho Chó Mèo – Ngừa Ghẻ Nấm Da – An Toàn Từ 2 Tháng Tuổi MasterCare Premium", "url": "san-pham/xit-ve-ran-cap-toc-cho-cho-meo-ngua-ghe-nam-da-an-toan-tu-2-thang.html", "type": "Ve rận & Tai Mắt", "price": "150.000₫"},
    {"title": "Găng Tay Tắm Chó Mèo Silicon Cao Cấp MASTERCARE FOR PET – Tạo Bọt Nhanh, Dễ Vệ Sinh", "url": "san-pham/gang-tay-tam-cho-meo-silicon-cao-cap-mastercare-for-pet-tao-bot.html", "type": "Phụ kiện", "price": "50.000₫"},
    {"title": "Snack Xương Gặm Sạch Răng Chó Mèo - Bổ Sung Dinh Dưỡng", "url": "san-pham/snack-xuong-gam-sach-rang-cho-meo-bo-sung-dinh-duong.html", "type": "Bánh thưởng & Sấy khô", "price": "55.000₫"},
    {"title": "Gan Bò Sấy Khô Chó Mèo Chống Kén Ăn Đẹp Da Giảm Rụng Lông Sáng Mắt Tốt Tim Mạch MASTERCARE 90g", "url": "san-pham/gan-bo-say-kho-cho-meo-chong-ken-an-dep-da-giam-rung-long-sang-mat.html", "type": "Bánh thưởng & Sấy khô", "price": "110.000₫"},
    {"title": "Hạt Cho Chó Tập Ăn Full Topping Ngon Miệng Dễ Ăn Đầy Đủ Chất Dinh Dưỡng 500g Master Care For Pet", "url": "san-pham/hat-cho-cho-tap-an-full-topping-ngon-mieng-de-an-day-du-chat-dinh.html", "type": "Hạt & Dinh dưỡng", "price": "90.000₫"},
    {"title": "Hạt cho chó Poodle 500g Mix nhiều loại thịt - Hạt Cao Cấp Bổ Sung Chất Dinh Dưỡng đầy đủ cho Chó", "url": "san-pham/hat-cho-cho-poodle-500g-mix-nhieu-loai-thit-hat-cao-cap-bo-sung.html", "type": "Hạt & Dinh dưỡng", "price": "136.000₫"},
    {"title": "[Tặng Dầu Cá 100ml] Hạt cho Chó 2.7kg Thức Ăn Mix nhiều loại topping, giàu dinh dưỡng - MASTERCARE", "url": "san-pham/tang-dau-ca-100ml-hat-cho-cho-2-7kg-thuc-an-mix-nhieu-loai-topping.html", "type": "Hạt & Dinh dưỡng", "price": "279.000₫"},
    {"title": "Sữa Tắm Cho Chó Ngăn Ngừa Ve Ghẻ Nấm Khử Mùi Hôi Và Làm Mượt Lông Lưu Hương 7 Ngày MASTERCARE 250 ML", "url": "san-pham/sua-tam-cho-cho-ngan-ngua-ve-ghe-nam-khu-mui-hoi-va-lam-muot-long.html", "type": "Sữa tắm & Nước hoa", "price": "280.000₫"},
    {"title": "Dầu Cá Hồi Chó Mèo Giảm Rụng Lông Đẹp Da Ăn Ngon Bổ Não Bổ Sung Canxi Chắc Xương MasterCare 50ML", "url": "san-pham/dau-ca-hoi-cho-meo-giam-rung-long-dep-da-an-ngon-bo-nao-bo-sung.html", "type": "Hạt & Dinh dưỡng", "price": "108.000₫"},
    {"title": "Nước Hoa Cho Chó Mèo Cao Cấp Thơm Lâu Khử Mùi Tốt Không Gây Dị Ứng MASTERCARE 20ml", "url": "san-pham/nuoc-hoa-cho-cho-meo-cao-cap-thom-lau-khu-mui-tot-khong-gay-di-ung.html", "type": "Sữa tắm & Nước hoa", "price": "180.000₫"},
    {"title": "Serum Dưỡng Lông Chó Mèo MASTERCARE Khử Mùi Tốt Giúp Phục Hồi Lông Bị Hư Tổn Thơm Lâu Mềm Mượt", "url": "san-pham/serum-duong-long-cho-meo-mastercare-khu-mui-tot-giup-phuc-hoi-long.html", "type": "Sữa tắm & Nước hoa", "price": "165.000₫"},
    {"title": "Xịt Khử Mùi Diệt Khuẩn (100ml) Vệ Sinh Mùi Hôi, Chỗ Ở Của Thú Cưng MASTERCARE FOR PET", "url": "san-pham/xit-khu-mui-diet-khuan-100ml-ve-sinh-mui-hoi-cho-o-cua-thu-cung.html", "type": "Ve rận & Tai Mắt", "price": "83.000₫"},
    {"title": "Xịt Thơm Miệng Khử Mùi Hôi Giúp Răng Miệng Chó Mèo Luôn Thơm Mát Thoải Mái MASTERCARE For Pet 50 ML", "url": "san-pham/xit-thom-mieng-khu-mui-hoi-giup-rang-mieng-cho-meo-luon-thom-mat.html", "type": "Ve rận & Tai Mắt", "price": "100.000₫"},
    {"title": "Lòng Đỏ Trứng Sấy Khô Cho Mèo Chó MASTERCARE Hỗ Trợ Dinh Dưỡng Cho Thú Cưng Ăn Vặt 90G", "url": "san-pham/long-do-trung-say-kho-cho-meo-cho-mastercare-ho-tro-dinh-duong-cho.html", "type": "Bánh thưởng & Sấy khô", "price": "98.000₫"},
    {"title": "Gan Gà Viên Sấy Khô Chó Mèo Chống Kén Ăn Đẹp Da Giảm Rụng Lông Sáng Mắt Tốt Tim Mạch MASTERCARE 90g", "url": "san-pham/gan-ga-vien-say-kho-cho-meo-chong-ken-an-dep-da-giam-rung-long-sang.html", "type": "Bánh thưởng & Sấy khô", "price": "109.000₫"},
    {"title": "Gan Vịt Sấy Khô Cho Mèo Chó MASTERCARE Thực Phẩm Tiện Lợi Hỗ Trợ Dinh Dưỡng Cho Thú Cưng 90G", "url": "san-pham/gan-vit-say-kho-cho-meo-cho-mastercare-thuc-pham-tien-loi-ho-tro.html", "type": "Bánh thưởng & Sấy khô", "price": "110.000₫"},
    {"title": "Hạt Cho Mèo Con Dễ Tiêu Hóa Tăng Cường Miễn Dịch Giàu Canxi Phát Triển Toàn Diện MasterCare 500g", "url": "san-pham/hat-cho-meo-con-de-tieu-hoa-tang-cuong-mien-dich-giau-canxi-phat.html", "type": "Hạt & Dinh dưỡng", "price": "99.000₫"},
    {"title": "Gà Sấy Khô Cho Mèo MASTERCARE Hỗ Trợ Dinh Dưỡng, Giàu Đạm, Dễ Tiêu Hoá Cho Thú Cưng 90G", "url": "san-pham/ga-say-kho-cho-meo-mastercare-ho-tro-dinh-duong-giau-dam-de-tieu.html", "type": "Bánh thưởng & Sấy khô", "price": "111.000₫"},
    {"title": "Gà Sấy Khô Cho Chó Mèo MASTERCARE - Thực Phẩm Hỗ Trợ Dinh Dưỡng, Huấn Luyện Cho Thú Cưng 90G", "url": "san-pham/ga-say-kho-cho-cho-meo-mastercare-thuc-pham-ho-tro-dinh-duong-huan.html", "type": "Bánh thưởng & Sấy khô", "price": "546.000₫"},
    {"title": "Xịt Ve,Ghẻ,Nấm,Rận Chó Mèo MASTERCARE Giúp Bé Luôn Khỏe Mạnh Ngăn Ngừa Các Bệnh Về Da Và Nơi Ở 100ml", "url": "san-pham/xit-ve-ghe-nam-ran-cho-meo-mastercare-giup-be-luon-khoe-manh-ngan.html", "type": "Ve rận & Tai Mắt", "price": "138.000₫"},
    {"title": "Sữa Tắm Chó Hương LEO Khử Mùi Hôi Thơm Mát Ngăn Ngừa Ve Ghẻ Nấm Lưu Hương Lâu Mềm Mượt MASTERCARE", "url": "san-pham/sua-tam-cho-huong-leo-khu-mui-hoi-thom-mat-ngan-ngua-ve-ghe-nam-luu.html", "type": "Sữa tắm & Nước hoa", "price": "280.000₫"},
    {"title": "Dầu Cá Hồi Chó Mèo Giảm Rụng Lông Đẹp Da Ăn Ngon Bổ Não Bổ Sung Canxi Chắc Xương MasterCare 100 ML", "url": "san-pham/dau-ca-hoi-cho-meo-giam-rung-long-dep-da-an-ngon-bo-nao-bo-sung-2.html", "type": "Hạt & Dinh dưỡng", "price": "79.000₫"},
    {"title": "Dầu Cá Hồi Cho Chó Mèo Hỗ Trợ Đẹp Da Mềm Mượt Chống Rụng Lông Mùi Nồng Giảm Kén Ăn Sáng Mắt 50ML", "url": "san-pham/dau-ca-hoi-cho-cho-meo-ho-tro-dep-da-mem-muot-chong-rung-long-mui.html", "type": "Hạt & Dinh dưỡng", "price": "79.000₫"},
    {"title": "Dầu Cá Hồi cho Chó Mèo Giảm Rụng Lông GYMPET - bổ sung Omega-3 giúp lông mềm mượt hiệu quả nhanh", "url": "san-pham/dau-ca-hoi-cho-cho-meo-giam-rung-long-gympet-bo-sung-omega-3-giup.html", "type": "Hạt & Dinh dưỡng", "price": "79.000₫"},
    {"title": "Khăn Tắm Cho Chó Lông Dài Poodle Alaska Husky Samoyed Thấm Hút Nhanh Siêu Nhanh Giảm Thời Gian Sấy (màu ngẫu nhiên)", "url": "san-pham/khan-tam-cho-cho-long-dai-poodle-alaska-husky-samoyed-tham-hut.html", "type": "Phụ kiện", "price": "119.000₫"},
    {"title": "Xương Gặm Orgo MASTERCARE For Pet Sạch Răng Thơm Miệng Bổ Sung Canxi Giúp Bé Gặm Khi Nghiến Răng", "url": "san-pham/xuong-gam-orgo-mastercare-for-pet-sach-rang-thom-mieng-bo-sung.html", "type": "Bánh thưởng & Sấy khô", "price": "86.000₫"},
    {"title": "Viên Nhai Bổ Sung CANXI Cho Chó Mèo – Ngừa Còi Xương, Lên Tai, Liền Xương Nhanh - SUPPER CANXI", "url": "san-pham/vien-nhai-bo-sung-canxi-cho-cho-meo-ngua-coi-xuong-len-tai-lien.html", "type": "Hạt & Dinh dưỡng", "price": "148.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Premium– Diệt Sạch Ve Rận Bọ Chét, An Toàn Cho Thú Cưng và Chủ MasterCare For Pet", "url": "san-pham/xit-ve-ran-cap-toc-premium-diet-sach-ve-ran-bo-chet-an-toan-cho-thu.html", "type": "Ve rận & Tai Mắt", "price": "138.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Premium MasterCare – Diệt Sạch Bọ Chét, An Toàn, Hiệu Quả Nhanh, Sạch Môi Trường", "url": "san-pham/xit-ve-ran-cap-toc-premium-mastercare-diet-sach-bo-chet-an-toan.html", "type": "Ve rận & Tai Mắt", "price": "138.000₫"},
    {"title": "Xịt Ve, Ghẻ, Nấm, Rận Chó Mèo MASTERCARE Ngăn Ngừa Các Bệnh Về Da Và Nơi Ở", "url": "san-pham/xit-ve-ghe-nam-ran-cho-meo-mastercare-ngan-ngua-cac-benh-ve-da-va.html", "type": "Ve rận & Tai Mắt", "price": "138.000₫"},
    {"title": "COMBO 2 Chai Xịt Ve Rận Premium 250ml – Diệt Sạch Ve Rận Bọ Chét, An Toàn Cho Thú Cưng và Chủ", "url": "san-pham/combo-2-chai-xit-ve-ran-premium-250ml-diet-sach-ve-ran-bo-chet-an.html", "type": "Ve rận & Tai Mắt", "price": "299.000₫"},
    {"title": "Lược Chải Ve Chó Mèo MASTERCARE Tiện Dụng, Giải Pháp Hiệu Quả Cho Bộ Lông Sạch Khỏe", "url": "san-pham/luoc-chai-ve-cho-meo-mastercare-tien-dung-giai-phap-hieu-qua-cho-bo.html", "type": "Phụ kiện", "price": "19.000₫"},
    {"title": "Nhỏ Gáy Diệt Ve Cho Chó Mèo MASTERCARE Cao Cấp Lọ 1cc Hiệu Quả Tức Thì Đánh Bay Ve Ghẻ Cho Thú Cưng", "url": "san-pham/nho-gay-diet-ve-cho-cho-meo-mastercare-cao-cap-lo-1cc-hieu-qua-tuc.html", "type": "Ve rận & Tai Mắt", "price": "140.000₫"},
    {"title": "Nước Rửa Tai Cho Chó Mèo - Làm Sạch Tai Ngừa Vi Khuẩn Ve Rận Viêm Tai Khử Mùi Hôi MASTERCARE 100 ML", "url": "san-pham/nuoc-rua-tai-cho-cho-meo-lam-sach-tai-ngua-vi-khuan-ve-ran-viem-tai.html", "type": "Ve rận & Tai Mắt", "price": "140.000₫"},
    {"title": "Nhỏ Mắt Chó Mèo Chống Chảy Nước Mắt Ố Lông Mắt Chảy Ghèn Cân Bằng Điều Tiết Tuyến Lệ MASTERCARE", "url": "san-pham/nho-mat-cho-meo-chong-chay-nuoc-mat-o-long-mat-chay-ghen-can-bang.html", "type": "Ve rận & Tai Mắt", "price": "140.000₫"},
    {"title": "Nano Canxi Cho Chó Mèo - Bổ sung Canxi, ngừa còi xương, tụt canxi, dựng tai hiệu quả - MasterCare", "url": "san-pham/nano-canxi-cho-cho-meo-bo-sung-canxi-ngua-coi-xuong-tut-canxi-dung.html", "type": "Hạt & Dinh dưỡng", "price": "142.000₫"},
    {"title": "Nước Lau Sàn Phòng Ngừa Lây Nhiễm Giun Sán Sang Người Kháng Khuẩn Khử Mùi Hôi Chó Mèo 1L MasterCare", "url": "san-pham/nuoc-lau-san-phong-ngua-lay-nhiem-giun-san-sang-nguoi-khang-khuan.html", "type": "Ve rận & Tai Mắt", "price": "134.000₫"},
    {"title": "Hạt cho Chó Mix nhiều loại Thịt Sấy Giúp Bé Dễ Ăn Giảm Rụng Lông MASTERCARE Premium 500g", "url": "san-pham/hat-cho-cho-mix-nhieu-loai-thit-say-giup-be-de-an-giam-rung-long.html", "type": "Hạt & Dinh dưỡng", "price": "407.000₫"},
    {"title": "Cần Câu Mèo Dây Thép - Cây Vờn Mèo Lông Vũ Đồ Chơi Cho Mèo Có Chuông Chất Liệu Thép Dẻo", "url": "san-pham/can-cau-meo-day-thep-cay-von-meo-long-vu-do-choi-cho-meo-co-chuong.html", "type": "Phụ kiện", "price": "22.000₫"},
    {"title": "Sữa Tắm Ngăn Ngừa Ve Ghẻ Nấm Lưu Hương Thơm Lâu Tắm Được Cho Các Dòng Chó MASTERCARE FOR PET 50ML", "url": "san-pham/sua-tam-ngan-ngua-ve-ghe-nam-luu-huong-thom-lau-tam-duoc-cho-cac.html", "type": "Sữa tắm & Nước hoa", "price": "100.000₫"},
    {"title": "Tinh Dầu Dưỡng Lông Cho Chó Mèo MASTERCARE For Pet Phiên Bản PLUS Giúp Bé Thơm Lâu Cả Tuần 45ML", "url": "san-pham/tinh-dau-duong-long-cho-cho-meo-mastercare-for-pet-phien-ban-plus.html", "type": "Sữa tắm & Nước hoa", "price": "243.000₫"},
    {"title": "Lược Chải Lông Poodle Chuyên Cho Lông Rối Dùng Trong Các Cửa Hàng Spa Thú Cưng", "url": "san-pham/luoc-chai-long-poodle-chuyen-cho-long-roi-dung-trong-cac-cua-hang.html", "type": "Phụ kiện", "price": "50.000₫"},
    {"title": "[Tặng Dầu cá 2 100ml] Combo 2 hủ Hạt Cho Chó 2.7kg MasterCare Thức Ăn Mix Thịt Gà Trứng Gan Tôm Khô", "url": "san-pham/tang-dau-ca-2-100ml-combo-2-hu-hat-cho-cho-2-7kg-mastercare-thuc-an.html", "type": "Hạt & Dinh dưỡng", "price": "915.000₫"},
    {"title": "Ức Gà Mix Cỏ Mèo Hỗ Trợ Tiêu Búi Lông Giảm Táo Bón Tốt Cho Dạ Dày Và Hệ Tiêu Hóa MasterCare", "url": "san-pham/uc-ga-mix-co-meo-ho-tro-tieu-bui-long-giam-tao-bon-tot-cho-da-day.html", "type": "Ve rận & Tai Mắt", "price": "100.000₫"},
    {"title": "Nhỏ Mắt Cho Mèo Chuyên Viêm Kết Mạc Đục Thủy Tinh Thể Đỏ Chảy Nước Mắt Ghèn Mắt MasterCare", "url": "san-pham/nho-mat-cho-meo-chuyen-viem-ket-mac-duc-thuy-tinh-the-do-chay-nuoc.html", "type": "Ve rận & Tai Mắt", "price": "140.000₫"},
    {"title": "Khăn Tắm MASTERCARE Dành Cho Chó Mèo Thấm Hút Nhanh Siêu Tiện Dụng kích thước 65x42cm (màu ngẫu nhiên)", "url": "san-pham/khan-tam-mastercare-danh-cho-cho-meo-tham-hut-nhanh-sieu-tien-dung-2.html", "type": "Phụ kiện", "price": "69.000₫"},
    {"title": "Hạt Tăng Cơ Bắp Cho Bully, Pug, Bull, Becgie - Siêu Dinh Dưỡng, Thơm Ngon, Dễ Tiêu Hóa MasterCare", "url": "san-pham/hat-tang-co-bap-cho-bully-pug-bull-becgie-sieu-dinh-duong-thom-ngon.html", "type": "Hạt & Dinh dưỡng", "price": "120.000₫"},
    {"title": "Cây Lăn Bụi Đa Năng Loại Bỏ Bụi Bẩn Dính Trên Quần Áo Chăn Ga Lông Thú Cưng Tiết Kiệm Mater Care", "url": "san-pham/cay-lan-bui-da-nang-loai-bo-bui-ban-dinh-tren-quan-ao-chan-ga-long.html", "type": "Ve rận & Tai Mắt", "price": "40.000₫"},
    {"title": "Thức Ăn Hạt Chứa Tinh Chất Dầu Cá Giúp Bé Dễ Ăn Giảm Rụng Lông Tốt Cho Tiêu Hóa Gói Gold Mix 500G", "url": "san-pham/thuc-an-hat-chua-tinh-chat-dau-ca-giup-be-de-an-giam-rung-long-tot.html", "type": "Hạt & Dinh dưỡng", "price": "125.000₫"},
    {"title": "[Tặng Dầu Cá 100ml] Hạt Mèo 2.7kg Thức Ăn Mèo Con, Trưởng Thành Mix Thịt Sấy Tôm Khô MASTERCARE", "url": "san-pham/tang-dau-ca-100ml-hat-meo-2-7kg-thuc-an-meo-con-truong-thanh-mix.html", "type": "Hạt & Dinh dưỡng", "price": "330.000₫"},
    {"title": "Xịt Khử Mùi Nước Tiểu Chó Mèo Diệt Khuẩn Khử Mùi Chậu Cát Hôi", "url": "san-pham/xit-khu-mui-nuoc-tieu-cho-meo-diet-khuan-khu-mui-chau-cat-hoi.html", "type": "Ve rận & Tai Mắt", "price": "49.000₫"},
    {"title": "Men Khử Mùi Cát Vệ Sinh Cho Mèo – Hạn Chế Ammonia, Giảm Hôi Hiệu Quả, An Toàn Cho Mèo", "url": "san-pham/men-khu-mui-cat-ve-sinh-cho-meo-han-che-ammonia-giam-hoi-hieu-qua.html", "type": "Ve rận & Tai Mắt", "price": "150.000₫"},
    {"title": "Hạt cho Chó Poodle túi zip 500g MasterCare For Pet - Hạt nhỏ, giòn, dễ ăn, mix nhiều loại thịt", "url": "san-pham/hat-cho-cho-poodle-tui-zip-500g-mastercare-for-pet-hat-nho-gion-de.html", "type": "Hạt & Dinh dưỡng", "price": "114.000₫"},
    {"title": "Snack Chó Mèo Bổ Sung Dinh Dưỡng Dùng Tốt Cho Huấn Luyện Nhai Sạch Răng MasterCare", "url": "san-pham/snack-cho-meo-bo-sung-dinh-duong-dung-tot-cho-huan-luyen-nhai-sach.html", "type": "Bánh thưởng & Sấy khô", "price": "86.000₫"},
    {"title": "Thức Ăn Hạt Chó Có Phủ Dầu Cá Giúp Bé Dễ Ăn Giảm Rụng Lông Tốt Tiêu Hóa MASTERCARE Original 500G", "url": "san-pham/thuc-an-hat-cho-co-phu-dau-ca-giup-be-de-an-giam-rung-long-tot-tieu.html", "type": "Hạt & Dinh dưỡng", "price": "96.000₫"},
    {"title": "Catnip Dán Tường Viên Cỏ Bạc Hà Dán Tường Cho Mèo Giúp Mèo Thư Giãn Làm Sạch Răng MasterCare", "url": "san-pham/catnip-dan-tuong-vien-co-bac-ha-dan-tuong-cho-meo-giup-meo-thu-gian.html", "type": "Ve rận & Tai Mắt", "price": "42.000₫"},
    {"title": "Xẻng xúc cát vệ sinh cho mèo lỗ tròn", "url": "san-pham/xeng-xuc-cat-ve-sinh-cho-meo-lo-tron.html", "type": "Ve rận & Tai Mắt", "price": "30.000₫"},
    {"title": "Bánh Thưởng Bàn Chân cho Chó Mèo 5g", "url": "san-pham/banh-thuong-ban-chan-cho-cho-meo-5g.html", "type": "Bánh thưởng & Sấy khô", "price": "50.000₫"},
    {"title": "Combo 2 Sữa Tắm Chó MASTERCARE For Pet Siêu Khử Mùi Lưu Hương Lâu Ngăn Ngừa Ve Ghẻ Nấm Cho Bé 500 ML", "url": "san-pham/combo-2-sua-tam-cho-mastercare-for-pet-sieu-khu-mui-luu-huong-lau.html", "type": "Sữa tắm & Nước hoa", "price": "199.000₫"},
    {"title": "Nước Rửa Tay Ngăn Ngừa Giun Sán Kháng Khuẩn Khử Mùi Dưỡng Da Tay Hương Thơm nhẹ MasterCare For Pet", "url": "san-pham/nuoc-rua-tay-ngan-ngua-giun-san-khang-khuan-khu-mui-duong-da-tay.html", "type": "Ve rận & Tai Mắt", "price": "99.000₫"},
    {"title": "Sữa Tắm Trắng Super White Trắng Sáng, Mềm Mượt, Thơm Lâu Tắm Được Cho Các Dòng Chó Mèo MASTERCARE FOR PET", "url": "san-pham/sua-tam-trang-super-white-trang-sang-mem-muot-thom-lau-tam-duoc-cho.html", "type": "Sữa tắm & Nước hoa", "price": "284.000₫"},
    {"title": "Sữa Tắm Virgo MasterCare Loại bỏ Mùi Hôi Ngăn Chặn Ve ghẻ Nấm Thơm Lâu Không Gây Kích Ứng Với Mùi Hương Lan tỏa", "url": "san-pham/sua-tam-virgo-mastercare-loai-bo-mui-hoi-ngan-chan-ve-ghe-nam-thom.html", "type": "Sữa tắm & Nước hoa", "price": "256.000₫"},
    {"title": "Rau Củ Sấy Khô Cho Chó Mèo MASTERCARE For Pet Cung Cấp Dinh Dưỡng Tự Nhiên Bổ Sung Chất Sơ Gói 100g", "url": "san-pham/rau-cu-say-kho-cho-cho-meo-mastercare-for-pet-cung-cap-dinh-duong.html", "type": "Bánh thưởng & Sấy khô", "price": "38.000₫"},
    {"title": "Nhỏ Mắt Cho Chó Poodle Phốc Sóc MasterCare Chống Chảy nước Mắt, Hết Ố Lông Mắt, Giảm Viêm, Sạch Gỉ", "url": "san-pham/nho-mat-cho-cho-poodle-phoc-soc-mastercare-chong-chay-nuoc-mat-het.html", "type": "Ve rận & Tai Mắt", "price": "140.000₫"},
    {"title": "Sữa tắm cho Chó Poodle MasterCare 50ml - Thơm lâu, khử mùi hôi chó, mượt lông, không cay mắt", "url": "san-pham/sua-tam-cho-cho-poodle-mastercare-50ml-thom-lau-khu-mui-hoi-cho.html", "type": "Sữa tắm & Nước hoa", "price": "78.000₫"},
    {"title": "Xịt Ve Rận Cấp Tốc Cho Chó Mèo – Ngừa Ghẻ Nấm Da – An Toàn Cho Chó Mèo Từ 2 Tháng Tuổi MasterCare Premium", "url": "san-pham/xit-ve-ran-cap-toc-cho-cho-meo-ngua-ghe-nam-da-an-toan-cho-cho-meo.html", "type": "Ve rận & Tai Mắt", "price": "139.000₫"},
    {"title": "[Tặng Dầu Cá 100ml] Hạt Tăng Cơ Bắp 2.7kg Cho Bully, Pug, Bull, Becgie Siêu Dinh Dưỡng MasterCare", "url": "san-pham/tang-dau-ca-100ml-hat-tang-co-bap-2-7kg-cho-bully-pug-bull-becgie.html", "type": "Hạt & Dinh dưỡng", "price": "381.000₫"},
    {"title": "Cây Lăn Lông Loại Bỏ Lông Rụng Bụi Bẩn Dính Trên Quần Áo Chăn Ga Tiết Kiệm Dễ Sử Dụng MaterCare", "url": "san-pham/cay-lan-long-loai-bo-long-rung-bui-ban-dinh-tren-quan-ao-chan-ga.html", "type": "Ve rận & Tai Mắt", "price": "40.000₫"},
    {"title": "Hạt Cho Mèo Mix Thịt Sấy Khô Dinh Dưỡng – Thức Ăn Hạt Thơm Ngon, Giàu Đạm, Mèo Mê Ăn MasterCare", "url": "san-pham/hat-cho-meo-mix-thit-say-kho-dinh-duong-thuc-an-hat-thom-ngon-giau.html", "type": "Bánh thưởng & Sấy khô", "price": "450.000₫"},
    {"title": "Men Khử Mùi Cát Vệ Sinh Cho Mèo – Giảm Hôi Hiệu Quả, An Toàn Cho Mèo MasterCare For Pet", "url": "san-pham/men-khu-mui-cat-ve-sinh-cho-meo-giam-hoi-hieu-qua-an-toan-cho-meo.html", "type": "Ve rận & Tai Mắt", "price": "149.000₫"},
    {"title": "Canxi ngừa còi xương, tụt canxi, dựng tai hiệu quả cho chó mèo SUPERCANXI", "url": "san-pham/canxi-ngua-coi-xuong-tut-canxi-dung-tai-hieu-qua-cho-cho-meo.html", "type": "Hạt & Dinh dưỡng", "price": "150.000₫"},
    {"title": "Sữa tắm Chó Bully, Pug, Bull Pháp Thơm lâu, khử mùi hôi, mượt lông, không cay mắt MasterCare For Pet", "url": "san-pham/sua-tam-cho-bully-pug-bull-phap-thom-lau-khu-mui-hoi-muot-long.html", "type": "Sữa tắm & Nước hoa", "price": "79.000₫"},
    {"title": "Nước Lau Sàn (1L) - Phòng Ngừa Lây Nhiễm - Khử mùi hôi chó mèo MASTER CARE", "url": "san-pham/nuoc-lau-san-1l-phong-ngua-lay-nhiem-khu-mui-hoi-cho-meo-master-care.html", "type": "Ve rận & Tai Mắt", "price": "120.000₫"},
    {"title": "Sữa tắm cho chó mèo Hương LEO MasterCare – Chăm sóc lông đẹp, thơm mượt, lưu mùi thơm 7 ngày", "url": "san-pham/sua-tam-cho-cho-meo-huong-leo-mastercare-cham-soc-long-dep-thom.html", "type": "Sữa tắm & Nước hoa", "price": "284.000₫"},
    {"title": "Khăn Tắm size nhỏ 20x30cm MASTERCARE Dành Cho Chó Mèo Thấm Hút Nhanh Siêu Tiện Dụng (màu ngẫu nhiên)", "url": "san-pham/khan-tam-size-nho-20x30cm-mastercare-danh-cho-cho-meo-tham-hut.html", "type": "Phụ kiện", "price": "119.000₫"},
    {"title": "Sữa Tắm Mastercare For Pet cho Chó Lông trắng và Sáng màu Làm sạch lông, Trắng sáng, Lưu mùi thơm lâu", "url": "san-pham/sua-tam-mastercare-for-pet-cho-cho-long-trang-va-sang-mau-lam-sach.html", "type": "Sữa tắm & Nước hoa", "price": "280.000₫"},
    {"title": "Xương Gặm Orgo MASTERCARE For Pet Sạch Răng Thơm Miệng Bổ Sung Canxi", "url": "san-pham/xuong-gam-orgo-mastercare-for-pet-sach-rang-thom-mieng-bo-sung-canxi.html", "type": "Bánh thưởng & Sấy khô", "price": "86.000₫"},
    {"title": "Xịt Khử Mùi Nước Tiểu Chó Mèo Diệt Khuẩn Khử Mùi Chậu Cát Hôi Hỗ Trợ Pet Đi Vệ Sinh Đúng Chỗ An Toàn", "url": "san-pham/xit-khu-mui-nuoc-tieu-cho-meo-diet-khuan-khu-mui-chau-cat-hoi-ho.html", "type": "Ve rận & Tai Mắt", "price": "83.000₫"},
    {"title": "Sữa Tắm Ghẻ Nấm Cho Chó Mèo Skin Rescue Master Care - Giảm Ngứa, Phục Hồi Da, Dưỡng Mượt Lông 250ml", "url": "san-pham/sua-tam-ghe-nam-cho-cho-meo-skin-rescue-master-care-giam-ngua-phuc.html", "type": "Sữa tắm & Nước hoa", "price": "255.000₫"},
    {"title": "Sữa Tắm Thú Cưng MASTERCARE Bộ 4 Virgo Leo Super White Skin Rescue Cho Chó Mèo - Can 2L Siêu Tiết Kiệm", "url": "san-pham/sua-tam-thu-cung-mastercare-bo-4-virgo-leo-super-white-skin-rescue.html", "type": "Sữa tắm & Nước hoa", "price": "1.266.000₫"},
    {"title": "Nước lau sàn MasterCare Kháng Khuẩn Ngăn Ngừa Giun Sán Khử Mùi Hôi Chó Mèo An Toàn Cho Cả Nhà", "url": "san-pham/nuoc-lau-san-mastercare-khang-khuan-ngan-ngua-giun-san-khu-mui-hoi.html", "type": "Ve rận & Tai Mắt", "price": "120.000₫"},
    {"title": "Sữa tắm cho Chó Phốc Sóc thơm lâu, khử mùi hôi, mượt lông, không cay mắt MasterCare For Pet", "url": "san-pham/sua-tam-cho-cho-phoc-soc-thom-lau-khu-mui-hoi-muot-long-khong-cay.html", "type": "Sữa tắm & Nước hoa", "price": "79.000₫"},
    {"title": "Hạt Cho Mèo MasterCare Mix Thịt Sấy Khô – Giàu Đạm, Phủ Dầu Cá, Giải Pháp Cho Mèo Kén Ăn", "url": "san-pham/hat-cho-meo-mastercare-mix-thit-say-kho-giau-dam-phu-dau-ca-giai.html", "type": "Bánh thưởng & Sấy khô", "price": "279.000₫"},
    {"title": "CANXI NANO Chó Mèo Cao Cấp Ngăn Ngừa Còi Xương Tụt Canxi Chống Hạ Bàn Chân Dựng Tai Hiệu Quả", "url": "san-pham/canxi-nano-cho-meo-cao-cap-ngan-ngua-coi-xuong-tut-canxi-chong-ha.html", "type": "Hạt & Dinh dưỡng", "price": "142.000₫"},
    {"title": "Snack Chó Mèo Ức Gà Sấy Sợi Bổ Sung Dinh Dưỡng Dùng Tốt Cho Huấn Luyện Nhai Sạch Răng MasterCare", "url": "san-pham/snack-cho-meo-uc-ga-say-soi-bo-sung-dinh-duong-dung-tot-cho-huan.html", "type": "Bánh thưởng & Sấy khô", "price": "86.000₫"},
    {"title": "Sữa Tắm Cho Chó Hương Virgo MasterCare Ngăn Ngừa Ve Ghẻ Nấm Khử Mùi Hôi Và Làm Mượt Lông Giảm Rụng Lông", "url": "san-pham/sua-tam-cho-cho-huong-virgo-mastercare-ngan-ngua-ve-ghe-nam-khu-mui.html", "type": "Sữa tắm & Nước hoa", "price": "451.000₫"},
    {"title": "Sữa tắm Chó Corgi MasterCare 50ml - Thơm lâu, khử mùi hôi, mượt lông, không cay mắt", "url": "san-pham/sua-tam-cho-corgi-mastercare-50ml-thom-lau-khu-mui-hoi-muot-long.html", "type": "Sữa tắm & Nước hoa", "price": "79.000₫"},
    {"title": "Snack Chó Mèo Que Dental Gặm Sạch Răng Bổ Sung Canxi Dinh Dưỡng Thưởng Huấn Luyện MasterCare", "url": "san-pham/snack-cho-meo-que-dental-gam-sach-rang-bo-sung-canxi-dinh-duong.html", "type": "Bánh thưởng & Sấy khô", "price": "85.000₫"},
    {"title": "Sữa Tắm Skin Rescue MasterCare Cho Chó Mèo Loại Bỏ Ghẻ Nấm Giảm Ngứa, Phục Hồi Da, Dưỡng Mượt Lông", "url": "san-pham/sua-tam-skin-rescue-mastercare-cho-cho-meo-loai-bo-ghe-nam-giam.html", "type": "Sữa tắm & Nước hoa", "price": "450.000₫"},
    {"title": "Sữa Tắm Skin Rescue Giảm Ghẻ Nấm Viêm Da Ngăn Mùi Hôi Lưu Hương Thơm 7 Ngày - MasterCare For Pet", "url": "san-pham/sua-tam-skin-rescue-giam-ghe-nam-viem-da-ngan-mui-hoi-luu-huong.html", "type": "Sữa tắm & Nước hoa", "price": "399.000₫"},
    {"title": "Sữa Tắm Leo MasterCare Loại bỏ Mùi Hôi Ngăn Chặn Ve ghẻ Nấm Thơm Lâu Không Gây Kích Ứng Với Mùi Hương Lan tỏa", "url": "san-pham/sua-tam-leo-mastercare-loai-bo-mui-hoi-ngan-chan-ve-ghe-nam-thom.html", "type": "Sữa tắm & Nước hoa", "price": "892.000₫"},
    {"title": "Sữa Tắm Dành Cho Spa Hương Leo MasterCare 50ml Chai Nhỏ Tiện Lợi, Làm Sạch Hiệu Quả, Lưu hương Lâu", "url": "san-pham/sua-tam-danh-cho-spa-huong-leo-mastercare-50ml-chai-nho-tien-loi.html", "type": "Sữa tắm & Nước hoa", "price": "84.000₫"},
    {"title": "Sữa Tắm Trắng Super White MasterCare 50ml - Làm Trắng Lông, Sạch Sâu, Thơm Lâu, Lưu Hương Đến 7 Ngày", "url": "san-pham/sua-tam-trang-super-white-mastercare-50ml-lam-trang-long-sach-sau.html", "type": "Sữa tắm & Nước hoa", "price": "84.000₫"},
    {"title": "Nước lau sàn MasterCare 1L – Giải Pháp Kháng Khuẩn, Ngăn Ngừa Giun Sán, Khử Mùi Hôi Hiệu Quả", "url": "san-pham/nuoc-lau-san-mastercare-1l-giai-phap-khang-khuan-ngan-ngua-giun-san.html", "type": "Ve rận & Tai Mắt", "price": "120.000₫"},
    {"title": "Bánh Thưởng Hình Bàn Chân Cho Chó Mèo 5g", "url": "san-pham/banh-thuong-hinh-ban-chan-cho-cho-meo-5g.html", "type": "Bánh thưởng & Sấy khô", "price": "50.000₫"},
    {"title": "Canxi chống hạ bàn, ngừa còi xương, tụt canxi, dựng tai hiệu CANXI NANO", "url": "san-pham/canxi-chong-ha-ban-ngua-coi-xuong-tut-canxi-dung-tai-hieu-canxi-nano.html", "type": "Hạt & Dinh dưỡng", "price": "297.000₫"},
    {"title": "Snack Chó Mèo Que Da Bò Xoắn Quấn Gà Bổ Sung Dinh Dưỡng Huấn Luyện Nhai Sạch Răng MasterCare", "url": "san-pham/snack-cho-meo-que-da-bo-xoan-quan-ga-bo-sung-dinh-duong-huan-luyen.html", "type": "Bánh thưởng & Sấy khô", "price": "85.000₫"},
    {"title": "Sữa Tắm Ghẻ Skin Rescue MasterCare 50ml Chai Nhỏ Tiện Lợi, Ngăn Ngừa Ghẻ Nấm Ở Chó Mèo, Lưu Hương Lâu", "url": "san-pham/sua-tam-ghe-skin-rescue-mastercare-50ml-chai-nho-tien-loi-ngan-ngua.html", "type": "Sữa tắm & Nước hoa", "price": "84.000₫"},
    {"title": "Canxi ngừa còi xương, tụt canxi, dựng tai hiệu quả cho chó mèo CANXI NANO", "url": "san-pham/canxi-ngua-coi-xuong-tut-canxi-dung-tai-hieu-qua-cho-cho-meo-canxi.html", "type": "Hạt & Dinh dưỡng", "price": "142.000₫"},
    {"title": "Sữa tắm Chó Alaska, Husky, Samoyed thơm lâu, khử mùi hôi, mượt lông, không cay mắt MasterCare", "url": "san-pham/sua-tam-cho-alaska-husky-samoyed-thom-lau-khu-mui-hoi-muot-long.html", "type": "Sữa tắm & Nước hoa", "price": "79.000₫"},
    {"title": "Sữa Tắm Virgo MasterCare 50ml Thơm Lâu, Lưu Hương 7 Ngày, Cho Chó Mèo Bộ Lông Sạch Sẽ và Suôn Mượt", "url": "san-pham/sua-tam-virgo-mastercare-50ml-thom-lau-luu-huong-7-ngay-cho-cho-meo.html", "type": "Sữa tắm & Nước hoa", "price": "84.000₫"},
    {"title": "Hỗ Trợ Tăng Cơ, Tăng Sức Đề Kháng Phục Hồi Năng Lượng, Kích Thích Thèm Ăn CREATIN", "url": "san-pham/ho-tro-tang-co-tang-suc-de-khang-phuc-hoi-nang-luong-kich-thich.html", "type": "Ve rận & Tai Mắt", "price": "196.000₫"},
    {"title": "Xương Nơ Da Bò Thưởng Huấn Luyện Cho Chó Mèo Gặm Sạch Răng MasterCare For Pet", "url": "san-pham/xuong-no-da-bo-thuong-huan-luyen-cho-cho-meo-gam-sach-rang.html", "type": "Ve rận & Tai Mắt", "price": "85.000₫"},
    {"title": "CREATIN - Hỗ Trợ Tăng Cơ, Tăng Sức Đề Kháng Phục Hồi Năng Lượng, Kích Thích Thèm Ăn MasterCare", "url": "san-pham/creatin-ho-tro-tang-co-tang-suc-de-khang-phuc-hoi-nang-luong-kich.html", "type": "Ve rận & Tai Mắt", "price": "190.000₫"},
    {"title": "CREATIN Hỗ Trợ Tăng Cơ, Phục Hồi Tăng Sức Đề Kháng, Kích Thích Thèm Ăn Cho Chó Mèo MasterCare", "url": "san-pham/creatin-ho-tro-tang-co-phuc-hoi-tang-suc-de-khang-kich-thich-them.html", "type": "Ve rận & Tai Mắt", "price": "168.000₫"},
    {"title": "Xúc xích thưởng cho chó mèo Combo x10", "url": "san-pham/xuc-xich-thuong-cho-cho-meo-combo-x10.html", "type": "Ve rận & Tai Mắt", "price": "85.000₫"},
    {"title": "Snack Chó Mèo Xương Nơ Da Bò Quấn Gà Bổ Sung Dinh Dưỡng Huấn Luyện Gặm Sạch Răng MasterCare", "url": "san-pham/snack-cho-meo-xuong-no-da-bo-quan-ga-bo-sung-dinh-duong-huan-luyen.html", "type": "Bánh thưởng & Sấy khô", "price": "85.000₫"},
    {"title": "Pate Súp Thưởng Xương Gậm Quấn Gà Cho Chó Mèo Nhiều Dinh Dưỡng Vị ngẫu nhiên(Cá Ngừ, Gà, Cá Tuyết) 1", "url": "san-pham/pate-sup-thuong-xuong-gam-quan-ga-cho-cho-meo-nhieu-dinh-duong-vi.html", "type": "Ve rận & Tai Mắt", "price": "85.000₫"},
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

  var PROD_CAT_LABELS = {
    "sua-tam-nuoc-hoa": "Sữa tắm & Nước hoa",
    "ve-ran-tai-mat": "Ve rận & Tai Mắt",
    "hat-dinh-duong": "Hạt & Dinh dưỡng",
    "banh-thuong-say-kho": "Bánh thưởng & Sấy khô",
    "phu-kien": "Phụ kiện"
  };

  function formatVndClient(priceInt) {
    var n = Math.max(0, Math.round(Number(priceInt) || 0));
    if (!n) return "Liên hệ";
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "₫";
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var dynamicLoaded = false;
  var allItems = STATIC_SEARCH_ITEMS.slice();

  var prodCatsPromise = null;
  function fetchProductCategoriesOnce() {
    if (prodCatsPromise) return prodCatsPromise;
    prodCatsPromise = fetch("/api/categories?type=product")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (Array.isArray(rows) && rows.length > 0) {
          var nextMap = {};
          rows.forEach(function (c) {
            if (c && c.slug && c.name) nextMap[c.slug] = c.name;
          });
          if (Object.keys(nextMap).length > 0) PROD_CAT_LABELS = nextMap;
          return rows;
        }
        return null;
      })
      .catch(function () { return null; });
    return prodCatsPromise;
  }

  function syncHeaderProductDropdown(cats) {
    if (!Array.isArray(cats) || !cats.length) return;
    var firstItems = document.querySelectorAll("li.menu-item-cat-1");
    firstItems.forEach(function (firstLi) {
      var ul = firstLi.parentElement;
      if (!ul) return;
      var firstLink = firstLi.querySelector("a");
      var rawHref = firstLink ? (firstLink.getAttribute("href") || "") : "shop.html?cat=";
      var qIdx = rawHref.indexOf("?");
      var shopBase = qIdx !== -1 ? rawHref.slice(0, qIdx) : "shop.html";
      var oldItems = ul.querySelectorAll('li[class*="menu-item-cat-"]');
      var insertBeforeNode = oldItems.length ? oldItems[oldItems.length - 1].nextSibling : null;
      oldItems.forEach(function (node) { node.parentNode.removeChild(node); });
      cats.forEach(function (c, idx) {
        if (!c || !c.slug || !c.name) return;
        var li = document.createElement("li");
        li.className = "menu-item menu-item-type-post_type menu-item-object-page menu-item-cat-dyn menu-item-cat-" + (idx + 1);
        var a = document.createElement("a");
        a.href = shopBase + "?cat=" + encodeURIComponent(c.slug);
        a.textContent = c.name;
        li.appendChild(a);
        if (insertBeforeNode) ul.insertBefore(li, insertBeforeNode);
        else ul.appendChild(li);
      });
    });
  }

  function loadDynamicPosts(cb) {
    if (dynamicLoaded) { if (cb) cb(); return; }
    dynamicLoaded = true;
    Promise.all([
      fetch("/api/posts").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("/api/products").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetchProductCategoriesOnce()
    ]).then(function (res) {
      var posts = res[0];
      var products = res[1];
      if (Array.isArray(products) && products.length > 0) {
        allItems = allItems.filter(function (it) {
          return it.url.indexOf("san-pham/") !== 0 && it.url.indexOf("/san-pham/") !== 0;
        });
        var liveProds = products.map(function (pr) {
          return {
            title: pr.title,
            url: "/san-pham/" + pr.slug + ".html",
            type: PROD_CAT_LABELS[pr.category] || "Sản phẩm",
            price: formatVndClient(pr.price_int)
          };
        });
        allItems = liveProds.concat(allItems);
      }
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
    });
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
    "sua-tam-nuoc-hoa": ["section-sua-tam-nuoc-hoa", "grid-sua-tam-nuoc-hoa"],
    "ve-ran-tai-mat": ["section-ve-ran-tai-mat", "grid-ve-ran-tai-mat"],
    "hat-dinh-duong": ["section-hat-dinh-duong", "grid-hat-dinh-duong"],
    "banh-thuong-say-kho": ["section-banh-thuong-say-kho", "grid-banh-thuong-say-kho"],
    "phu-kien": ["section-phu-kien", "grid-phu-kien"],
    "cham-soc": ["section-cham-soc", "grid-cham-soc"],
    "dinh-duong": ["section-dinh-duong", "grid-dinh-duong"],
    "thuc-an-tuoi": ["section-thuc-an-tuoi", "grid-thuc-an-tuoi"],
    "thuc-an-say-kho": ["section-thuc-an-say-kho", "grid-thuc-an-say-kho"],
    "my-pham": ["section-my-pham", "grid-my-pham"],
    "tat-ca": ["section-tat-ca-san-pham", "grid-tat-ca-san-pham"]
  };

  function applyCategoryTab(target, shouldScroll) {
    var btns = document.querySelectorAll(".home-tab-btn");
    if (!btns.length) return;
    var activeBtn = null;
    btns.forEach(function (b) {
      var isMatch = (b.getAttribute("data-target") || "all") === target;
      if (isMatch) activeBtn = b;
      b.style.background = isMatch ? "#1c3d5a" : "#fff";
      b.style.color = isMatch ? "#fff" : "#444";
      b.style.border = isMatch ? "1px solid #1c3d5a" : "1px solid #ddd";
      if (isMatch) b.classList.add("active");
      else b.classList.remove("active");
    });
    if (!activeBtn) target = "all";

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

    if (shouldScroll) {
      var anchor = document.getElementById("section-" + target) || document.getElementById("san-pham");
      if (anchor) anchor.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  document.addEventListener("click", function (e) {
    var tabBtn = e.target.closest(".home-tab-btn");
    if (!tabBtn) return;
    e.preventDefault();
    var target = tabBtn.getAttribute("data-target") || "all";
    applyCategoryTab(target, false);
  });

  try {
    var urlCat = new URLSearchParams(location.search).get("cat");
    if (urlCat && tabGroups[urlCat]) {
      applyCategoryTab(urlCat, true);
    }
  } catch (e) {}

  // 5. Hydrate product grids on index.html & shop.html from D1 /api/products
  function buildProductCardHtml(item) {
    var tEsc = escHtml(item.title);
    var hrefEsc = escHtml("/san-pham/" + item.slug + ".html");
    var pEsc = escHtml(formatVndClient(item.price_int));
    var rawImg = String(item.image_url || "").trim();
    var imgSrc = rawImg ? (rawImg.charAt(0) === "/" || rawImg.indexOf("http") === 0 ? rawImg : "/" + rawImg) : "/assets/images/banner-website-2.jpg";
    var imgEsc = escHtml(imgSrc);
    var imgAttr = escHtml(imgSrc.replace(/^\//, ""));
    return (
      '<div class="col large-3 medium-6 small-6 col-product" style="padding: 10px;">' +
        '<div class="col-inner">' +
          '<div class="product-small box has-hover box-normal box-text-bottom" style="background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 3px 12px rgba(0,0,0,0.08); transition:transform 0.3s ease, box-shadow 0.3s ease;">' +
            '<div class="box-image" style="position:relative; overflow:hidden;">' +
              '<a href="' + hrefEsc + '" title="' + tEsc + '" style="display:block;">' +
                '<img src="' + imgEsc + '" alt="' + tEsc + '" loading="lazy" decoding="async" style="width:100%; aspect-ratio:1/1; object-fit:cover; display:block; transition:transform 0.4s ease;" class="product-card-img" />' +
              '</a>' +
            '</div>' +
            '<div class="box-text text-center" style="padding:15px 12px;">' +
              '<div class="title-wrapper" style="min-height:44px; margin-bottom:8px;">' +
                '<a href="' + hrefEsc + '" style="color:#222; font-weight:600; font-size:14px; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; text-decoration:none;">' + tEsc + '</a>' +
              '</div>' +
              '<div class="price-wrapper" style="margin-bottom:12px;">' +
                '<span class="price" style="color:#d32f2f; font-weight:700; font-size:16px;">' + pEsc + '</span>' +
              '</div>' +
              '<div class="product-buttons" style="display:flex; gap:6px; justify-content:center;">' +
                '<a href="' + hrefEsc + '" class="button primary is-small" style="background:#1c3d5a; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; text-decoration:none; display:inline-block;">Chi tiết</a>' +
                '<button type="button" class="button secondary is-small btn-quick-order" data-name="' + tEsc + '" data-price="' + pEsc + '" data-img="' + imgAttr + '" style="background:#0068ff; border-radius:6px; font-size:12px; padding:6px 10px; flex:1; text-align:center; color:#fff; border:none; cursor:pointer;" title="Đặt mua nhanh qua Zalo 0776552555">Mua qua Zalo</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // Sync header product dropdown dynamically on every page
  fetchProductCategoriesOnce().then(function (cats) {
    if (cats) syncHeaderProductDropdown(cats);
  });

  // Sync left news sidebar counts (.mc-sb-count) dynamically from D1
  function syncSidebarCounts() {
    var sbList = document.querySelector(".mc-sb-list");
    if (!sbList) return;
    var links = Array.prototype.slice.call(sbList.querySelectorAll("a.mc-sb-link"));
    if (!links.length) return;
    fetch("/api/posts/counts")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || typeof data.total !== "number") return;
        var byCat = data.by_category || {};
        links.forEach(function (a) {
          var badge = a.querySelector(".mc-sb-count");
          if (!badge) return;
          var href = (a.getAttribute("href") || "").split("?")[0].split("#")[0];
          if (href.indexOf("tin-tuc.html") !== -1) {
            badge.textContent = String(data.total);
          } else if (href.indexOf("kien-thuc-ve-thu-cung.html") !== -1) {
            badge.textContent = String(byCat["Kiến thức về thú cưng"] || 0);
          } else if (href.indexOf("bi-quyet-cham-soc.html") !== -1) {
            badge.textContent = String(byCat["Bí quyết chăm sóc"] || 0);
          } else if (href.indexOf("shop.html") !== -1 && typeof data.products === "number") {
            badge.textContent = String(data.products);
          }
        });
      })
      .catch(function () {});
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncSidebarCounts);
  } else {
    syncSidebarCounts();
  }

  if (document.getElementById("grid-sua-tam-nuoc-hoa")) {
    Promise.all([
      fetch("/api/products").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetchProductCategoriesOnce()
    ])
      .then(function (res) {
        var products = res[0];
        var cats = res[1];
        if (!Array.isArray(products) || !products.length) return;

        var activeSlugs = {};
        if (Array.isArray(cats) && cats.length) {
          cats.forEach(function (c) {
            if (c && c.slug) activeSlugs[c.slug] = c;
          });
        } else {
          Object.keys(PROD_CAT_LABELS).forEach(function (k) {
            activeSlugs[k] = { slug: k, name: PROD_CAT_LABELS[k], icon: "" };
          });
        }

        // Ensure dynamic tabs & section/grid containers exist for newly created product categories
        var firstTabBtn = document.querySelector(".home-tab-btn");
        var tabBar = firstTabBtn ? firstTabBtn.parentElement : null;
        var existingGrids = Array.prototype.slice.call(document.querySelectorAll('div[id^="grid-"]'));
        var lastGrid = existingGrids.length ? existingGrids[existingGrids.length - 1] : null;
        Object.keys(activeSlugs).forEach(function (slug) {
          var c = activeSlugs[slug];
          if (!tabGroups[slug]) {
            tabGroups[slug] = ["section-" + slug, "grid-" + slug];
          }
          if (tabBar && !document.querySelector('.home-tab-btn[data-target="' + slug + '"]')) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "home-tab-btn";
            btn.setAttribute("data-target", slug);
            btn.style.cssText = "background:#fff; color:#444; border:1px solid #ddd; padding:10px 22px; border-radius:30px; font-weight:600; font-size:14px; cursor:pointer; transition:all 0.3s;";
            btn.textContent = (c.icon ? c.icon + " " : "") + c.name + " (0)";
            tabBar.appendChild(btn);
          }
          if (lastGrid && lastGrid.parentNode && !document.getElementById("grid-" + slug)) {
            var secDiv = document.createElement("div");
            secDiv.id = "section-" + slug;
            secDiv.style.cssText = "margin-top:28px; margin-bottom:12px;";
            var h2 = document.createElement("h2");
            h2.style.cssText = "font-size:20px; font-weight:800; color:#1c3d5a; text-transform:uppercase; text-align:center;";
            h2.textContent = c.name.toUpperCase();
            secDiv.appendChild(h2);

            var gridDiv = document.createElement("div");
            gridDiv.id = "grid-" + slug;
            gridDiv.className = "row row-small align-equal";
            gridDiv.style.cssText = "margin:0 -10px;";

            var nextSibling = lastGrid.nextSibling;
            lastGrid.parentNode.insertBefore(secDiv, nextSibling);
            lastGrid.parentNode.insertBefore(gridDiv, secDiv.nextSibling);
            lastGrid = gridDiv;
          }
        });

        var byCat = {};
        Object.keys(PROD_CAT_LABELS).forEach(function (k) { byCat[k] = []; });
        Object.keys(activeSlugs).forEach(function (k) { if (!byCat[k]) byCat[k] = []; });
        products.forEach(function (p) {
          var c = byCat[p.category] ? p.category : (Object.prototype.hasOwnProperty.call(activeSlugs, p.category) ? p.category : "phu-kien");
          if (!byCat[c]) byCat[c] = [];
          byCat[c].push(p);
        });

        Object.keys(byCat).forEach(function (cat) {
          var grid = document.getElementById("grid-" + cat);
          if (grid) {
            if (byCat[cat].length) {
              grid.innerHTML = byCat[cat].map(buildProductCardHtml).join("");
            } else {
              grid.innerHTML = '<div class="col large-12" style="padding:18px;text-align:center;color:#64748b;font-size:14px;">Chưa có sản phẩm nào trong nhóm này.</div>';
            }
          }
        });

        document.querySelectorAll(".home-tab-btn").forEach(function (btn) {
          var tgt = btn.getAttribute("data-target") || "all";
          if (tgt === "all") {
            btn.textContent = "⭐ Tất cả sản phẩm (" + products.length + ")";
          } else if (Array.isArray(cats) && cats.length && !activeSlugs[tgt]) {
            btn.style.display = "none";
          } else if (activeSlugs[tgt]) {
            btn.style.display = "";
            var cObj = activeSlugs[tgt];
            var cnt = byCat[tgt] ? byCat[tgt].length : 0;
            btn.textContent = (cObj.icon ? cObj.icon + " " : "") + cObj.name + " (" + cnt + ")";
          }
        });

        var activeBtn = document.querySelector(".home-tab-btn.active");
        var activeTarget = activeBtn ? (activeBtn.getAttribute("data-target") || "all") : "all";
        try {
          var qCat = new URLSearchParams(location.search).get("cat");
          if (qCat && tabGroups[qCat]) {
            activeTarget = qCat;
            applyCategoryTab(activeTarget, true);
            return;
          }
        } catch (e) {}
        applyCategoryTab(activeTarget, false);
      })
      .catch(function () {});
  }

  // Back to top button (script loads before the button markup near </body>,
  // so wait for DOMContentLoaded instead of querying immediately)
  function initBackToTop() {
    var backToTopBtn = document.getElementById("mc-back-to-top");
    if (!backToTopBtn) return;
    var BASE_OFFSET = 20; // matches CSS `bottom` value
    var SAFE_GAP = 20; // keep this much space below the button at all times
    var lastFooterEl =
      document.querySelector(".copyright-footer") ||
      document.querySelector(".footer-wrapper");
    var reposition = function () {
      if (!lastFooterEl) return;
      var footerRect = lastFooterEl.getBoundingClientRect();
      // Distance from the viewport bottom up to the top of the very last
      // footer line (e.g. the copyright bar). Measuring the real element
      // instead of document.scrollHeight avoids off-by-a-few-px overlap
      // caused by margin/line-height rounding.
      var spaceBelowViewportBottom = window.innerHeight - footerRect.top;
      var neededLift = spaceBelowViewportBottom + SAFE_GAP - BASE_OFFSET;
      var offset = neededLift > 0 ? BASE_OFFSET + neededLift : BASE_OFFSET;
      backToTopBtn.style.bottom = offset + "px";
    };
    var toggleBackToTop = function () {
      if (window.scrollY > 400) {
        backToTopBtn.classList.add("active");
      } else {
        backToTopBtn.classList.remove("active");
      }
      reposition();
    };
    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    window.addEventListener("resize", reposition);
    toggleBackToTop();
    backToTopBtn.addEventListener("click", function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBackToTop);
  } else {
    initBackToTop();
  }
})();
