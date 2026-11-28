"""Tailored product specifications and Vietnamese descriptions for MasterCare For Pet items."""

from __future__ import annotations

import html
import re


def _extract_specs(title: str, category_label: str) -> dict[str, str]:
    low = title.lower()

    m_pack = re.search(
        r"(combo\s*\d+(?:\s*chai\s*\d+\s*ml)?|\d+(?:[.,]\d+)?\s*(?:ml|lít|l|gr|g|kg|cc|cm|viên)|\d+\s*x\s*\d+\s*cm)",
        title,
        re.I,
    )
    pack = m_pack.group(1) if m_pack else "Tiêu chuẩn chính hãng"

    if "mèo con" in low:
        pet = "Mèo con & mèo nhỏ"
    elif "chó con" in low or "chó tập ăn" in low:
        pet = "Chó con tập ăn & chó nhỏ"
    elif "poodle" in low and ("alaska" in low or "husky" in low or "samoyed" in low):
        pet = "Chó lông dài (Poodle, Alaska, Husky, Samoyed...)"
    elif "poodle" in low:
        pet = "Chó Poodle & các giống chó lông xoăn/lông màu"
    elif "bully" in low or "pug" in low or "becgie" in low:
        pet = "Chó Bully, Pug, Bull, Becgie & giống chó vận động"
    elif ("chó" in low and "mèo" in low) or "thú cưng" in low:
        pet = "Dành cho cả Chó & Mèo"
    elif "cho mèo" in low or "câu mèo" in low or "vờn mèo" in low:
        pet = "Dành cho Mèo"
    elif "cho chó" in low or "chó hương" in low:
        pet = "Dành cho Chó"
    else:
        pet = "Chó & Mèo"

    if "gympet" in low:
        brand = "GYMPET (Phân phối chính hãng)"
    elif "orgo" in low:
        brand = "Orgo x MasterCare For Pet"
    else:
        brand = "MasterCare For Pet"

    return {
        "brand": brand,
        "category": category_label,
        "pet": pet,
        "pack": pack,
        "origin": "Chính hãng — Giao hàng toàn quốc",
    }


def _select_family_profile(title: str, category: str) -> dict[str, object]:
    low = title.lower()

    if category == "sua-tam-nuoc-hoa":
        if "sữa tắm" in low:
            return {
                "summary": (
                    "Sữa tắm chăm sóc da lông chuyên biệt giúp làm sạch bụi bẩn, bã nhờn và mùi hôi đặc trưng trên cơ thể thú cưng, "
                    "đồng thời hỗ trợ ngừa ve rận, ngứa da và giữ bộ lông mềm mượt, lưu hương dài lâu."
                ),
                "highlights": [
                    "Làm sạch nhẹ nhàng da và lông mà không gây khô xơ hay kích ứng da nhạy cảm.",
                    "Hỗ trợ khử mùi hôi lâu ngày, giúp bé thơm mát và dễ chịu nhiều ngày sau khi tắm.",
                    "Bổ sung dưỡng chất giúp lông tơi xốp, vào nếp đẹp — phù hợp cả tắm tại nhà lẫn Pet Spa.",
                    "Hỗ trợ hạn chế ký sinh ngoài da (ve, rận, nấm ngứa) khi dùng đều đặn định kỳ.",
                ],
                "usage": [
                    "Làm ướt toàn bộ lông bé bằng nước ấm sạch.",
                    "Lấy lượng sữa tắm vừa đủ thoa đều và massage nhẹ 3–5 phút để tạo bọt làm sạch sâu.",
                    "Xả sạch lại hoàn toàn bằng nước, lau khô bằng khăn thấm hút và sấy khô hoàn toàn.",
                ],
                "storage": "Đậy kín nắp sau khi sử dụng, bảo quản nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp và xa tầm tay trẻ em.",
            }
        return {
            "summary": (
                "Nước hoa / tinh dầu dưỡng lông cao cấp cho chó mèo giúp khử mùi hôi nhanh chóng, "
                "dưỡng ẩm phục hồi lông xơ rối và mang lại hương thơm dịu nhẹ không gây khó chịu cho khứu giác thú cưng."
            ),
            "highlights": [
                "Khử nhanh mùi hôi cơ thể giữa các lần tắm, giúp bé luôn sạch thơm khi đi chơi hoặc sinh hoạt trong nhà.",
                "Giúp sợi lông mềm mượt, giảm tĩnh điện và hạn chế rối xơ.",
                "Công thức dịu nhẹ, an toàn khi sử dụng trên bộ lông thú cưng.",
            ],
            "usage": [
                "Chải gọn lông bé trước khi sử dụng (hoặc dùng ngay sau khi tắm và sấy khô).",
                "Lắc nhẹ chai/nhỏ 1–2 giọt tinh dầu ra tay hoặc xịt cách thân bé 15–20cm (tránh vùng mắt, mũi).",
                "Vuốt nhẹ hoặc chải đều dọc theo chiều lông để hương thơm và dưỡng chất lan tỏa đều.",
            ],
            "storage": "Đóng kín nắp ngay sau khi dùng, để nơi thoáng mát tránh nhiệt độ cao.",
        }

    if category == "ve-ran-tai-mat":
        if "nhỏ mắt" in low:
            return {
                "summary": (
                    "Dung dịch nhỏ mắt chuyên dụng cho chó mèo giúp làm sạch ghèn mắt, hỗ trợ giảm chảy nước mắt gây ố vàng vùng lông quanh mắt "
                    "và giữ đôi mắt bé luôn sạch sẽ, sáng khỏe."
                ),
                "highlights": [
                    "Hỗ trợ làm dịu tình trạng đỏ mắt, chảy nước mắt sống và tích tụ ghèn mắt.",
                    "Giúp làm sạch nhẹ nhàng vùng mắt, hạn chế vệt ố nâu/đỏ dưới khóe mắt ở chó Poodle, mèo mặt tịt.",
                    "Đầu nhỏ giọt tiện lợi, dễ thao tác và cân bằng pH dịu nhẹ.",
                ],
                "usage": [
                    "Dùng bông gòn ẩm lau sạch ghèn bụi quanh khóe mắt bé trước.",
                    "Nhỏ 1–2 giọt vào mỗi bên mắt ngày 1–2 lần (hoặc theo hướng dẫn chăm sóc định kỳ).",
                    "Lau khô phần dung dịch thừa quanh viền mắt bằng khăn mềm sạch.",
                ],
                "storage": "Đậy kín nắp lọ sau mỗi lần nhỏ, bảo quản nơi mát mẻ và dùng hết theo hạn mở nắp khuyến nghị.",
            }
        if "rửa tai" in low:
            return {
                "summary": (
                    "Nước rửa vệ sinh tai cho chó mèo giúp làm mềm và loại bỏ ráy tai tích tụ, khử mùi hôi tai "
                    "và hỗ trợ phòng ngừa rận tai, vi khuẩn gây viêm tai khó chịu cho thú cưng."
                ),
                "highlights": [
                    "Làm sạch sâu ống tai ngoài nhẹ nhàng, cuốn trôi bụi bẩn và ráy tai bám lâu ngày.",
                    "Giảm rõ rệt mùi hôi tai đặc trưng ở các giống chó tai cụp và mèo nuôi trong nhà.",
                    "Hỗ trợ tạo môi trường tai khô thoáng, hạn chế ngứa ngáy khiến bé lắc đầu gãi tai.",
                ],
                "usage": [
                    "Nhỏ lượng dung dịch vừa đủ vào ống tai của bé.",
                    "Massage nhẹ phần gốc tai bên ngoài khoảng 20–30 giây để hòa tan ráy tai.",
                    "Để bé tự lắc đầu và dùng tăm bông/gạc mềm lau sạch vành tai bên ngoài.",
                ],
                "storage": "Đậy chặt nắp sau khi vệ sinh tai cho bé, tránh ánh nắng trực tiếp.",
            }
        if "nhỏ gáy" in low:
            return {
                "summary": (
                    "Dung dịch nhỏ gáy diệt ve rận lọ 1cc tiện lợi cho chó mèo, giúp xử lý nhanh ký sinh trùng ngoài da "
                    "tại vị trí gáy an toàn mà bé không thể liếm tới."
                ),
                "highlights": [
                    "Dạng tuýp/lọ nhỏ gọn 1cc, thao tác nhanh chỉ trong 30 giây.",
                    "Hỗ trợ cắt đứt vòng đời ve rận, bọ chét bám trên da và lông bé.",
                    "Nhỏ trực tiếp tại vùng gáy giúp hạn chế bé liếm phải sản phẩm.",
                ],
                "usage": [
                    "Vạch lộ phần da ở sau gáy bé (giữa hai xương bả vai — nơi bé không tự liếm được).",
                    "Nhỏ trực tiếp dung dịch sát da theo liều lượng phù hợp cân nặng.",
                    "Hạn chế tắm cho bé trong 48 giờ đầu để đạt hiệu quả tối ưu.",
                ],
                "storage": "Bảo quản nơi khô ráo, tránh lửa và ánh sáng mạnh; rửa sạch tay bằng xà phòng sau khi nhỏ cho bé.",
            }
        if "thơm miệng" in low:
            return {
                "summary": (
                    "Xịt thơm miệng khử mùi hôi răng miệng cho chó mèo, hỗ trợ làm sạch khoang miệng, giảm mùi khó chịu "
                    "khi bé ăn thịt cá/hạt khô và mang lại hơi thở thơm mát hơn."
                ),
                "highlights": [
                    "Khử mùi hôi miệng nhanh chóng, giúp chủ tự tin ôm ấp và chơi đùa cùng thú cưng.",
                    "Hỗ trợ hạn chế mảng bám thức ăn tích tụ trên bề mặt răng nướu.",
                    "Đầu xịt phun sương dịu nhẹ, dễ làm quen với cả chó và mèo.",
                ],
                "usage": [
                    "Nhẹ nhàng vén nhẹ hai bên khóe miệng bé.",
                    "Xịt 1–2 nhát vào mỗi bên khoang miệng/răng hàm sau bữa ăn hoặc khi có mùi hôi.",
                    "Nên duy trì hằng ngày để giữ hơi thở thơm tho lâu dài.",
                ],
                "storage": "Đậy nắp vòi xịt sạch sẽ sau khi dùng, để nơi thoáng mát.",
            }
        if "lau sàn" in low or "khử mùi" in low:
            return {
                "summary": (
                    "Dung dịch vệ sinh khử mùi diệt khuẩn không gian sống cho gia đình nuôi thú cưng, "
                    "giúp đánh bay mùi nước tiểu, mùi hôi chuồng trại và góp phần giữ nền nhà sạch khuẩn an toàn."
                ),
                "highlights": [
                    "Xử lý hiệu quả mùi hôi đặc trưng tại khu vực khay vệ sinh, lồng chuồng, thảm nằm và sàn nhà.",
                    "Làm sạch nền sàn, hỗ trợ hạn chế vi khuẩn và tác nhân ký sinh bám trên bề mặt sinh hoạt chung.",
                    "Hương thơm dịu sạch, phù hợp không gian phòng kín có nuôi chó mèo.",
                ],
                "usage": [
                    "Với nước lau sàn: pha loãng theo hướng dẫn trên chai với nước sạch để lau khắp sàn nhà, khu vực chuồng bé.",
                    "Với xịt khử mùi: xịt trực tiếp lên khay cát, thảm, ổ nằm hoặc khu vực có mùi rồi để khô tự nhiên.",
                ],
                "storage": "Để nơi khô mát, tránh xa thực phẩm ăn uống và tầm tay trẻ em.",
            }
        return {
            "summary": (
                "Xịt ve rận thảo dược MasterCare giúp diệt nhanh ve, rận, bọ chét và hỗ trợ ngừa ghẻ nấm da "
                "cho chó mèo cùng môi trường chuồng ổ. Thành phần dịu nhẹ, không cay mắt và không chứa hóa chất độc hại."
            ),
            "highlights": [
                "Diệt nhanh ve, rận, bọ chét trên cơ thể thú cưng và khu vực nằm nghỉ.",
                "Hỗ trợ khử mùi hôi trên lông, giảm tình trạng bé ngứa ngáy gãi rụng lông.",
                "Hạn chế ve rận lây lan ra thảm, sofa, kẽ tường trong nhà.",
                "Nên kết hợp lược chải ve sau khi xịt để loại bỏ xác ve và trứng bám trên lông.",
            ],
            "usage": [
                "Chải ngược lông và xịt đều lên vùng lưng, gáy, bụng, bốn chân (tránh xịt thẳng vào mắt, mũi, miệng).",
                "Nên xịt vào các vùng khó liếm như gáy/lưng hoặc chơi đùa để bé quên liếm trong vài phút đầu.",
                "Xịt bổ sung quanh ổ nằm/chuồng để cắt nguồn ve rận tái nhiễm. Không dùng cho bé dưới 2 tháng tuổi.",
            ],
            "storage": "Đặt chai đứng thẳng nơi râm mát, khóa vòi xịt sau khi sử dụng.",
        }

    if category == "hat-dinh-duong":
        if "dầu cá" in low:
            return {
                "summary": (
                    "Dầu cá hồi bổ sung Omega-3 (EPA/DHA) và dưỡng chất thiết yếu giúp chó mèo giảm rụng lông, "
                    "dưỡng da khỏe mượt lông, kích thích thèm ăn cho bé kén ăn và hỗ trợ xương khớp/thị lực."
                ),
                "highlights": [
                    "Giảm rụng lông rõ rệt khi bổ sung đều đặn, giúp bộ lông bóng mượt và dày đẹp hơn.",
                    "Hương thơm dầu cá hồi tự nhiên giúp kích thích vị giác, khắc phục tình trạng bỏ bữa, kén ăn.",
                    "Bổ sung Omega-3 tự nhiên hỗ trợ phát triển trí não, tim mạch và độ linh hoạt của bé.",
                ],
                "usage": [
                    "Trộn trực tiếp lượng dầu cá phù hợp vào hạt khô, pate hoặc cơm của bé mỗi ngày.",
                    "Bé dưới 5kg: khoảng 1–2ml/ngày; bé 5–15kg: 2–4ml/ngày; bé trên 15kg: 4–6ml/ngày.",
                    "Dùng đều đặn liên tục ít nhất 2–4 tuần để thấy sự cải thiện rõ về da lông.",
                ],
                "storage": "Đậy kín nắp sau khi rót, bảo quản nơi khô ráo mát mẻ (hoặc ngăn mát tủ lạnh) tránh oxy hóa.",
            }
        if "canxi" in low:
            return {
                "summary": (
                    "Viên nhai bổ sung Canxi cho chó mèo hỗ trợ phát triển khung xương chắc khỏe, "
                    "hỗ trợ dựng tai, ngừa hạ bàn/còi xương ở thú cưng đang lớn và bổ sung khoáng chất cho bé mang thai."
                ),
                "highlights": [
                    "Dạng viên nhai dễ ăn, có thể cho ăn trực tiếp như bánh thưởng hoặc nghiền trộn thức ăn.",
                    "Hỗ trợ xương răng chắc khỏe cho chó mèo con giai đoạn tăng trưởng nhanh và chó giống lớn.",
                    "Hỗ trợ phục hồi vận động ở thú cưng sau sinh hoặc vận động cường độ cao.",
                ],
                "usage": [
                    "Cho ăn trực tiếp theo khẩu phần khuyến nghị trên hộp tùy theo cân nặng của bé.",
                    "Luôn đảm bảo cung cấp đủ nước uống sạch trong ngày.",
                ],
                "storage": "Đóng chặt nắp lọ sau khi lấy viên, để nơi khô thoáng tránh ẩm ướt.",
            }
        return {
            "summary": (
                "Thức ăn hạt dinh dưỡng cân đối MasterCare giàu đạm, mix topping thơm ngon giúp chó mèo ăn ngon miệng, "
                "dễ tiêu hóa, giảm rụng lông và cung cấp năng lượng bền bỉ mỗi ngày."
            ),
            "highlights": [
                "Hạt thơm ngon giàu dưỡng chất, kết hợp topping hấp dẫn giúp bé hào hứng ngay cả khi kén ăn.",
                "Cân đối protein, vitamin và khoáng chất hỗ trợ tiêu hóa khỏe, phân chắc giảm mùi.",
                "Bổ sung dưỡng chất từ dầu cá/thịt sấy giúp da khỏe, lông mềm mượt và tăng sức đề kháng.",
            ],
            "usage": [
                "Cho ăn theo bữa (2–3 bữa/ngày tùy độ tuổi và cân nặng). Với bé mới đổi hạt, nên trộn dần với hạt cũ trong 5–7 ngày đầu.",
                "Có thể trộn thêm dầu cá hồi hoặc thức ăn sấy khô để tăng độ hấp dẫn cho bữa ăn.",
                "Luôn đặt sẵn bát nước sạch bên cạnh khay ăn của bé.",
            ],
            "storage": "Kéo kín khóa túi zip (hoặc cho vào thùng kín) sau mỗi lần lấy hạt, để nơi khô ráo.",
        }

    if category == "banh-thuong-say-kho":
        return {
            "summary": (
                "Thực phẩm sấy khô / snack bánh thưởng dinh dưỡng cho chó mèo giúp bổ sung đạm tự nhiên, "
                "hỗ trợ kích thích ăn ngon cho bé kén ăn, làm phần thưởng huấn luyện hoặc hỗ trợ làm sạch răng."
            ),
            "highlights": [
                "Giữ trọn hương vị thơm ngon tự nhiên, rất hợp khẩu vị của cả chó lẫn mèo.",
                "Tiện lợi dùng trực tiếp khi huấn luyện, thưởng ngoan hoặc bẻ nhỏ trộn cùng hạt/pate cho bé biếng ăn.",
                "Các dòng xương gặm/snack sạch răng hỗ trợ bé vận động cơ hàm, giảm ngứa nướu và cắn phá đồ đạc.",
            ],
            "usage": [
                "Cho bé ăn trực tiếp như bữa phụ ăn vặt hoặc dùng trong các buổi tập lệnh cơ bản.",
                "Với dòng thịt/gan/trứng sấy khô: có thể bóp vụn rắc lên hạt hoặc ngâm nước ấm 1–2 phút cho bé nhỏ dễ nhai.",
                "Điều chỉnh lượng bánh thưởng hợp lý theo cân nặng, không thay thế hoàn toàn bữa chính.",
            ],
            "storage": "Đậy kín nắp/zipper ngay sau khi mở gói để giữ độ giòn thơm, tránh ẩm mốc.",
        }

    # phu-kien
    if "khăn tắm" in low:
        return {
            "summary": (
                "Khăn tắm siêu thấm hút chuyên dụng cho chó mèo giúp thấm khô nước trên lông nhanh chóng ngay sau khi tắm, "
                "rút ngắn đáng kể thời gian sấy lông và hạn chế thú cưng bị nhiễm lạnh."
            ),
            "highlights": [
                "Khả năng thấm hút nước vượt trội, phù hợp cả chó mèo lông ngắn lẫn chó lông dài (Poodle, Alaska, Husky...).",
                "Bề mặt khăn mềm mịn, không làm xù hay gãy rụng lông bé khi lau.",
                "Dễ giặt sạch, tái sử dụng bền bỉ nhiều lần.",
            ],
            "usage": [
                "Vắt ráo nước thừa trên lông bé sau khi xả sạch sữa tắm.",
                "Quấn và thấm nhẹ khắp người bé từ đầu tới chân trước khi đưa vào máy sấy.",
                "Giặt sạch và phơi nơi thoáng mát sau mỗi lần sử dụng (không phơi nơi quá gắt làm khô cứng khăn).",
            ],
            "storage": "Giữ khăn hơi ẩm nhẹ hoặc cất trong hộp đựng gọn sạch sau khi giặt.",
        }
    if "lược" in low:
        return {
            "summary": (
                "Lược chải chuyên dụng cho chó mèo giúp chải gỡ lông rối, loại bỏ lông rụng, bụi bẩn "
                "hoặc hỗ trợ bắt ve rận/trứng ve bám sát chân lông nhanh gọn và an toàn."
            ),
            "highlights": [
                "Răng lược thiết kế tỉ mỉ giúp tiếp cận sát lớp lông mà không làm trầy xước da thú cưng.",
                "Hỗ trợ giảm tình trạng lông rụng bay khắp nhà, sofa và quần áo.",
                "Loại có nút bấm tự đẩy lông (hoặc răng dày chải ve) cực kỳ dễ vệ sinh chỉ với một thao tác.",
            ],
            "usage": [
                "Chải nhẹ nhàng xuôi theo chiều mọc của lông từ cổ xuống thân và đuôi (mỗi lần 5–10 phút).",
                "Kết hợp với xịt ve rận trước khi dùng lược dày để chải sạch ve rận bám trên lông.",
                "Vệ sinh răng lược sạch sẽ sau mỗi lần chải cho bé.",
            ],
            "storage": "Bảo quản nơi khô ráo, tránh làm cong vênh đầu răng lược.",
        }
    if "găng tay" in low or "bàn chải" in low:
        return {
            "summary": (
                "Dụng cụ tắm Silicon mềm mại cho chó mèo giúp tạo bọt nhanh, massage thư giãn da bé "
                "và cuốn trôi lông rụng cùng bụi bẩn trong quá trình tắm gội hằng tuần."
            ),
            "highlights": [
                "Đầu gai Silicon mềm dẻo êm ái, tạo cảm giác được vuốt ve giúp bé hợp tác hơn khi tắm.",
                "Giúp tiết kiệm sữa tắm nhờ khả năng đánh bọt mịn nhanh.",
                "Dễ xịt rửa sạch lông bám sau khi tắm xong.",
            ],
            "usage": [
                "Làm ướt lông bé, cho sữa tắm trực tiếp lên bàn chải hoặc găng tay silicon.",
                "Chà nhẹ nhàng theo vòng tròn để tạo bọt và lấy sạch bụi bẩn dưới chân lông.",
                "Rửa sạch bàn chải/găng tay với nước sạch và phơi khô sau khi dùng.",
            ],
            "storage": "Treo hoặc đặt ở nơi khô ráo trong phòng tắm.",
        }
    if "kềm cắt móng" in low:
        return {
            "summary": (
                "Kềm cắt móng chuyên dụng cho chó mèo (tặng kèm dũa móng) có lưỡi cắt sắc bén và độ bền cao, "
                "giúp chủ tự cắt tỉa móng gọn gàng tại nhà như tại Pet Spa."
            ),
            "highlights": [
                "Lưỡi kềm cứng cáp, cắt dứt khoát không làm tòe hay nứt móng thú cưng.",
                "Tay cầm chắc chắn chống trượt, tặng kèm dũa giúp bo tròn đầu móng an toàn tránh cào xước da.",
            ],
            "usage": [
                "Giữ nhẹ bàn chân bé nơi đủ sáng để quan sát phần tủy móng màu hồng bên trong.",
                "Cắt dứt khoát phần đầu móng trắng thừa cách phần tủy hồng ít nhất 2–3mm.",
                "Dùng thanh dũa đi kèm mài nhẹ cạnh sắc sau khi cắt.",
            ],
            "storage": "Lau sạch lưỡi kềm, gài chốt an toàn và cất nơi khô ráo.",
        }
    if "cần câu" in low:
        return {
            "summary": (
                "Cần câu mèo dây thép dẻo gắn lông vũ & chuông giúp kích thích bản năng săn mồi tự nhiên, "
                "tăng vận động giảm stress cho mèo nuôi trong nhà và gắn kết tình cảm giữa chủ và boss."
            ),
            "highlights": [
                "Dây thép dẻo đàn hồi linh hoạt tạo chuyển động bắt mắt thu hút sự chú ý của mèo ở mọi lứa tuổi.",
                "Gắn lông vũ kèm chuông leng keng giúp mèo hào hứng rượt đuổi, tiêu hao năng lượng dư thừa.",
            ],
            "usage": [
                "Cầm tay cầm và vẫy nhẹ cần câu theo chuyển động ziczac để mèo vồ bắt.",
                "Nên chơi cùng mèo 10–15 phút mỗi ngày trước bữa ăn tối để bé ăn ngon và ngủ sâu.",
            ],
            "storage": "Cất gọn nơi khô thoáng khi không chơi để tránh mèo cắn nát lúc vắng chủ.",
        }
    return {
        "summary": (
            "Combo túi hốt phân chó mèo dạng cuộn tiện lợi, dẻo dai chống rách và hỗ trợ khử mùi sạch sẽ "
            "khi dắt thú cưng đi dạo công viên hoặc dọn dẹp khay vệ sinh hằng ngày."
        ),
        "highlights": [
            "Thiết kế cuộn nhỏ gọn dễ mang theo trong túi quần, balo hoặc móc dây dắt.",
            "Chất liệu dai bền, dễ xé theo đường rãnh có sẵn và khóa mùi gọn gàng.",
        ],
        "usage": [
            "Xé 1 túi theo đường cắt sẵn, lồng vào tay để thu gom chất thải của bé rồi lộn ngược buộc kín bỏ vào thùng rác.",
        ],
        "storage": "Để nơi khô ráo, tránh nhiệt độ quá cao.",
    }


def render_product_description_html(title: str, category: str, category_label: str) -> tuple[str, dict[str, str]]:
    """Build structured HTML description sections + parsed specification map for a product."""
    specs = _extract_specs(title, category_label)
    profile = _select_family_profile(title, category)

    highlights_li = "\n".join(f"<li>{html.escape(str(h))}</li>" for h in profile["highlights"])
    usage_li = "\n".join(f"<li>{html.escape(str(u))}</li>" for u in profile["usage"])

    desc_html = f"""
<div class="mc-pd-desc-card">
    <h2>MÔ TẢ CHI TIẾT SẢN PHẨM</h2>
    <p>{html.escape(str(profile["summary"]))}</p>

    <h3>Công dụng &amp; Điểm nổi bật</h3>
    <ul>
{highlights_li}
    </ul>

    <h3>Hướng dẫn sử dụng</h3>
    <ul>
{usage_li}
    </ul>

    <h3>Bảo quản &amp; Lưu ý</h3>
    <p>{html.escape(str(profile["storage"]))}</p>

    <h3>Chính sách đặt hàng &amp; Hỗ trợ MasterCare For Pet</h3>
    <ul>
        <li>Sản phẩm chính hãng phân phối bởi <strong>CÔNG TY TNHH MASTERCAREFORPET</strong>.</li>
        <li>Hỗ trợ tư vấn lựa chọn đúng dòng cho chó/mèo qua Zalo <strong>0776552555</strong>.</li>
        <li>Giao hàng toàn quốc — hỗ trợ đổi trả theo chính sách tại website.</li>
    </ul>
</div>""".strip()

    return desc_html, specs
