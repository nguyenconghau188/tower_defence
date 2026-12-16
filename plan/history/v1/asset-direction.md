> **Tư liệu v1 · Tháng 11/2026**. Xem [tài liệu hiện hành](../../asset-direction.md) trước khi làm việc.

# Định hướng và lựa chọn model

> Trạng thái: đã được người dùng giao quyền tự chọn model miễn phí. Đây là lựa chọn nguồn và chỉ đạo mỹ thuật, chưa phải xác nhận model đã tải, xem trong engine hoặc đạt chất lượng cuối.

## 1. Ràng buộc đã chốt

- Chỉ dùng asset miễn phí với quyền sử dụng phù hợp. Không mua, không đăng ký gói trả phí.
- 3D cách điệu nhưng có chất quân sự/sinh học nghiêm túc; không chọn kiểu cute chỉ vì dễ tìm.
- Gợi cảm giác StarCraft: bên thủ công nghiệp hạng nặng, bên địch sinh học bầy đàn. Không sao chép đơn vị nhận diện, tên, logo, model hoặc âm thanh StarCraft.
- Có quyền tự chọn asset trong các ràng buộc này; nếu không tìm được model miễn phí đạt chuẩn thì báo thiếu, không lặng lẽ hạ chuẩn hay dùng tài sản không rõ quyền.

## 2. Lựa chọn hiện tại

### Tháp: dựng module riêng — hướng chính

Không phụ thuộc bộ tháp có sẵn. Dùng hình khối/mesh riêng cho chân đế, giáp, đầu xoay và vũ khí; phát triển từ prototype thành model có chi tiết phù hợp.

- Gatling: chân đế rộng, cụm nhiều nòng, hộp tiếp đạn, giáp nghiêng.
- Xe tăng công thành (thay tháp pháo): thân bánh xích nặng, giáp nghiêng, tháp pháo xoay, nòng dài có cơ cấu giật, chân chống triển khai. Đã chốt tạo hình/cơ cấu biến hình gợi Siege Tank nhưng thiết kế riêng, không sao chép model gốc. Đặt cố định như mọi tháp khác, không có animation di chuyển. Đề xuất biến hình lúc xây: hạ thân, mở chân chống/giáp, nâng hoặc duỗi cụm pháo; cần tách các mesh và pivot tương ứng. Không mặc định có hai chế độ chiến đấu hoặc nút chuyển chế độ.
- Tên lửa: hai cụm ống phóng, đầu cảm biến, giáp bảo vệ.
- Tháp xung: cuộn phát, tụ điện, vòng giáp; không dùng quả cầu neon làm toàn bộ ngoại hình.
- Màu chủ đạo đề xuất: xanh thép/xám than, kim loại tối, điểm nhấn vàng cảnh báo và đèn xanh lạnh tiết chế.
- Cấp nâng cấp thêm module/giáp/cụm vũ khí, không chỉ phóng to model.
- Quy mô đã tăng lên 7 tháp. Ba thiết kế bổ sung đề xuất: Railgun nòng ray kép và tụ điện; tháp phun lửa có bình nhiên liệu/đầu phun; laser có bộ quang học và tản nhiệt. Giữ hình dáng khác nhau ở góc camera chơi.

### Quái: chọn Quaternius Ultimate Monsters làm bộ nguồn thử đầu tiên

- Nguồn: https://quaternius.com/packs/ultimatemonsters.html
- Trang giới thiệu ghi 50 model có animation, giấy phép CC0, hỗ trợ FBX/OBJ/Blend và liệt kê glTF.
- Đây là bộ nguồn để sàng lọc, không có nghĩa cả 50 model đều hợp game hoặc đã chọn được 4 file cụ thể.
- Ưu tiên sinh vật có dáng thấp, chân/móng, vỏ giáp và chuyển động phù hợp chạy theo tuyến; loại humanoid dễ thương, hình khối mềm quá mức hoặc fantasy không phù hợp.
- Đề xuất bảng màu vỏ tím than/nâu đen, thịt đỏ nâu, điểm sáng hổ phách hoặc xanh axit rất hạn chế. Chỉnh material không đủ nếu hình dáng gốc không đạt.
- Cần mở file và kiểm tra clip animation thực tế trước khi gán đủ 7 vai trò đề xuất: bầy nhỏ, săn đuổi, chiến thú, cự thú bọc giáp, tái sinh, kháng điện và phân bào. Bộ nguồn chưa được xác nhận đủ 7 model đạt chuẩn.
- Các loại đặc biệt cần hình dáng hoặc bộ phận nhận diện riêng, không chỉ đổi màu. Có thể tái sử dụng rig để giảm công nếu phù hợp; con sinh từ phân bào dùng lại model bầy nhỏ, không thêm loại thứ 8.
- Nếu không đủ ứng viên đạt hình dáng mong muốn, tiếp tục tìm nguồn CC0/CC-BY phù hợp; không chốt bộ này bằng mọi giá.

### Đạo cụ: Quaternius Sci-Fi Essentials Kit Standard miễn phí

- Nguồn: https://quaternius.com/packs/scifiessentialskit.html
- Trang xác nhận CC0 và có phiên bản Standard miễn phí; Pro/Source là các cấp khác, không dùng nếu yêu cầu trả phí.
- Chỉ chọn đạo cụ thực sự có trong bản miễn phí sau kiểm tra archive. Không mặc định toàn bộ 65 model quảng bá đều nằm trong Standard.
- Dùng cho thùng hàng, thiết bị và chi tiết tiền đồn nếu hợp; không dùng robot của bộ này thay phe quái sinh học.
- Nguồn dự phòng cho bối cảnh: https://kenney.nl/assets/space-kit — trang ghi 150 file 3D, CC0.

### Không ưu tiên

- Quaternius Animated Alien Pack: quyền sử dụng phù hợp nhưng tác giả mô tả là cute; không chọn làm bộ quái chính cho hướng mỹ thuật này.
- Model rip hoặc fan recreation của đơn vị StarCraft mà quyền sử dụng không rõ.
- Model AI có hình đẹp nhưng mesh lỗi, thiếu quyền xuất/sử dụng hoặc không có khả năng animation phù hợp.

## 3. Cổng duyệt trước khi tích hợp hàng loạt

1. Kiểm tra file giấy phép trong gói, lưu URL/tác giả/phiên bản/ngày tải và ghi công khi được yêu cầu.
2. Chọn một tháp mẫu tự dựng và một sinh vật mẫu; xuất/chuẩn hóa GLB khi cần.
3. Xem ở đúng camera góc chéo cố định: hình dáng rõ, hai phe tương phản và không có chất đồ chơi/cute ngoài ý muốn.
4. Kiểm tra scale, trục hướng, pivot, vật liệu, rig và clip chạy/chết; không coi nhãn Animated là bảo đảm có mọi clip cần thiết.
5. Benchmark nhiều bản sao sinh vật trong trình duyệt cùng tháp và hiệu ứng; quyết định ngân sách polygon, bone, vật liệu và texture từ số đo.
6. Chỉ sau đó chọn đủ model cho bảy vai trò. Lưu manifest nguồn asset khi thực sự tải/tích hợp, không tạo thông tin giấy phép giả định.

## 4. Vai trò AI

Gemini/công cụ tạo ảnh có thể hỗ trợ concept nếu người dùng yêu cầu tạo ảnh. Ảnh render không phải mesh 3D. Chưa dùng công cụ image-to-3D làm nguồn model chính và chưa tạo ảnh trong giai đoạn này.

## 5. Việc tiếp theo khi triển khai

- Tải đúng bản miễn phí và kiểm tra file/giấy phép thực tế.
- Lập danh sách file model được chọn và animation tương ứng.
- Đưa hai mẫu vào scene thử, ghi kết quả mỹ thuật và hiệu năng.
- Báo rõ nếu bộ quái miễn phí không đạt phong cách thay vì dùng cho đủ số lượng.
