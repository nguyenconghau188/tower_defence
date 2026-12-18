# Kế hoạch hiện hành · Tower Defence

Cập nhật ngày 17/12/2026. Chiến dịch 8 màn đã chơi được. Kế hoạch này thay thế phạm vi M1/M2 của tháng 11. [Khởi chạy](../README.md) · [Bàn giao Codex](../AGENTS.md) · [Backlog](backlog.md).

## Mục tiêu trải nghiệm

Người mới có thể đặt trụ và chơi sau khi đọc vài dòng. Giữ cơ chế chung giữa các màn, giới thiệu từng mối đe doạ qua bản đồ, cảnh báo đợt và truyện. Trụ rẻ đầu trận vẫn có nhiệm vụ ở cuối màn. Mọi thay đổi cân bằng cần thử cả đội hình hỗn hợp và tình huống thiếu trụ khắc chế.

## Chiến dịch đang chạy

Màn 01 có 24 đợt. Mỗi màn sau tăng 2 đợt, tối đa 40 đợt từ màn 09 trở đi. Lưới 24 cột × 14 hàng. Các màn dùng chung 20 độ bền ban đầu và lịch mở trụ. Đoàn Bình Minh đi từ tiền đồn trên Sao Hỏa tới Mặt Trăng. Mỗi màn có intro bỏ qua được, mục tiêu riêng và đoạn kết khi thắng.

| Màn | Đợt | Tiền đầu | Cách chơi | Boss cuối |
| --- | ---: | ---: | --- | --- |
| [01 · Tiền đồn khai khoáng](../src/data/level1.ts) | 24 | 300 | Bảo vệ trạm dưỡng khí. Đường hai làn có đoạn thắt, quái bay theo đường riêng | Chúa tể Sao Hỏa |
| [02 · Hẻm núi Lam](../src/data/level2.ts) | 26 | 360 | Giữ bãi đáp. Canh đường hầm, bão giảm tầm và khiên bảo vệ đàn quái | Hộ vệ Lam |
| [03 · Trạm kiểm dịch Phobos](../src/data/level3.ts) | 28 | 390 | Giữ cửa cách ly. Trọng lực yếu tăng 25% tốc độ quái mặt đất trong 10 giây | Mẫu Hậu Phobos |
| [04 · Lõi tàu Bình Minh](../src/data/level4.ts) | 30 | 490 | Phòng thủ hai cửa, giữ lõi giữa tàu. Bọ mẹ tách thành 4 bọ con | Kẻ phá cửa |
| [05 · Đoàn xe Mặt Trăng](../src/data/level5.ts) | 32 | 540 | Hộ tống xe cuối qua 3 chặng, đổi hang ở đợt 12 và 23. Bán trụ lúc nghỉ hoàn 100% | Thợ săn Nguyệt thực |
| [06 · Nhà kính Trăng non](../src/data/level6.ts) | 34 | 580 | Giữ nhà kính ở tâm đường xoắn ốc. Đặt trụ giữa hai vòng và canh ong bay tắt từ bên phải ở đợt 3 trở đi. Trọng lực yếu ở đợt 4, 8, 12, 16, 20, 24, 28, 32 và 34 | Mẫu Hậu Phobos và Ong chúa |
| [07 · Đài tiếp sóng Selene](../src/data/level7.ts) | 36 | 620 | Canh vòng vàng nơi Bọ đào hang trồi lên, phòng không và phá khiên bảo vệ quái thường | Hộ vệ Lam và Thợ săn Nguyệt thực |
| [08 · Trạm băng Shackleton](../src/data/level8.ts) | 38 | 660 | Giữ trạm bơm cấp nước cho nhà kính. Hai đường gặp nhau ở nút vàng. Bão băng giảm 20% tầm bắn trong 10 giây | Hộ vệ Lam và Ong chúa |

## Vòng chơi đã chốt

- **Giới thiệu vũ khí** nằm ngay dưới PLAY và trong khung xây dựng. Xem được cả 7 trụ qua 4 cấp trước khi tạo hồ sơ.
- **Quản trị** mở từ hồ sơ đang chọn. Chỉnh thưởng, sao, tháp, quái, boss và tăng trưởng theo màn và đợt, xem trước và nhập hoặc xuất JSON. Các con số chiến dịch trong tài liệu là mặc định. Xem [quy tắc theo hồ sơ](implementation-contracts.md#cấu-hình-theo-hồ-sơ).
- Chọn hoặc tạo hồ sơ → PLAY → thanh tải khoảng 2 giây → intro → xây dựng → chiến đấu → kết quả. Màn sau mở khi thắng màn trước. Chơi lại để kiếm thêm sao.
- Mặc định VN, hỗ trợ EN. Góc trên trái có menu màn. Khung xây, đợt và nâng trụ cùng bên trái. Điều khiển trận và ba kỹ năng ở dưới. Chọn trụ hiện vòng xanh và tầm bắn.
- Cấp 1–4 mất lần lượt 3, 8, 13, 18 giây. Hiển thị % trên trụ. Siêu vũ khí (cấp 4) miễn phí, khởi đầu 3 suất mỗi trận. Đợt 6 và 12 mỗi đợt thêm 1 suất, đảm bảo ít nhất 5 suất. Nếu hạ hết boss trước đợt cuối, có 60% cơ hội nhận thêm suất ít nhất một lần. Mỗi lần thêm 1–2 suất, tối đa 8. Nâng xong mới chọn nhánh.
- Mỗi trận có 75% cơ hội nhận ít nhất một mảnh +1% sát thương gốc vĩnh viễn cho loại trụ ngẫu nhiên, tối đa 2 mảnh. Thanh trên luôn hiển thị số suất Siêu vũ khí còn lại, tổng suất và số suất nhặt thêm.
- Mỗi điểm vĩnh viễn cộng 5% sát thương gốc. Boss đợt cuối và Ong chúa ở mọi đợt giảm 20% giáp so với bảng gốc. Ong chúa ở đợt cuối chỉ giảm một lần. Boss đợt cuối giảm 30% tốc độ.
- Đóng băng, Cường hóa và Hạt nhân có thời gian hồi riêng. Hạt nhân chọn tâm, bán kính 3 ô. Chi tiết ở [quy tắc kỹ thuật](implementation-contracts.md).

## Tiếp tục dự án

Dùng [bản đồ mã nguồn và quy trình thử](code-power-implementation.md) khi sửa chức năng. Xem [định hướng đồ hoạ](asset-direction.md) trước khi thay model hoặc hiệu ứng. [Backlog](backlog.md) ghi những điểm cần kiểm tra tiếp.

[Hồ sơ kế hoạch v1](history/README.md) giữ các quyết định và giả định ban đầu. Các báo cáo M1/M2 trong [evidence](evidence/) phản ánh lần kiểm tra tại thời điểm lập báo cáo.
