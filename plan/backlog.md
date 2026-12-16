# Backlog · 16/12/2026

[Trở về kế hoạch](README.md) · [Hướng dẫn triển khai](code-power-implementation.md)

## Đã hoàn thành trong chiến dịch

- [x] Chọn hoặc tạo hồ sơ trước PLAY, giữ bản lưu cũ, thanh tải 0–100% khoảng 2 giây. [Test hồ sơ](../src/app/profiles.test.ts)
- [x] Lưu màn thắng, kỷ lục sao và phân bổ điểm riêng. Chơi lại nhận điểm, mỗi điểm tăng 5% sát thương gốc. [Test tiến độ](../src/app/progress.test.ts)
- [x] 7 màn theo tuyến truyện Bình Minh, chọn màn đã mở, bỏ qua và xem lại truyện, kết quả và đoạn kết. [Truyện](../src/ui/story.ts)
- [x] Tự gọi đợt, đổi tốc độ, tạm dừng, bản đồ rộng, âm thanh, VN/EN. Thanh điều khiển và kỹ năng ở dưới. [Test HUD](../src/ui/hud.test.ts)
- [x] 7 loại trụ có vai trò riêng, ưu tiên mục tiêu, bảng so sánh và giới thiệu 3D từ màn hình hồ sơ lẫn trong trận. Bọ chớp giữ vai trò cho Gatling.
- [x] Xây và nâng theo 4 mốc thời gian, ngừng bắn, % ngay trên trụ. Tối đa 5 trụ cấp 4 miễn phí, chọn nhánh sau khi hoàn tất. [Test giao dịch](../src/sim/commands.test.ts)
- [x] Đóng băng, Cường hóa và Hạt nhân chọn vùng. Tăng giáp boss, giảm tốc boss cuối. [Test kỹ năng](../src/sim/tactics.test.ts)
- [x] Đường bê tông, hang xuất phát, đường bay riêng ở màn 01–04 và 06–07, trụ bạc viền đỏ, đạn theo nòng, tên lửa có khói, tuyết mịn. [Định hướng hình ảnh](asset-direction.md)

## Kết quả đã ghi nhận

Lần chạy trên mã game ngày 16/12/2026 có **398 test đạt trong 44 file**, typecheck và build thành công. Các kịch bản tự động có đội hình vượt từng màn. Một số kịch bản dùng điểm vĩnh viễn và chờ nâng xong giữa đợt. Kết quả này chưa đánh giá trải nghiệm người mới để tự động gọi đợt suốt chiến dịch.

Đã xem trong trình duyệt luồng PLAY với bản lưu cũ, hướng dẫn trụ băng VN/EN, vùng Hạt nhân và nâng Gatling qua cấp 4 tới khi chọn bonus. Các báo cáo [M1](evidence/m1-gate.md) và [M2](evidence/m2-gate.md) ghi kết quả của phiên bản cũ.

## Đề xuất kiểm tra tiếp khi có yêu cầu

- [ ] Chơi thử bằng hồ sơ mới, giữ tự động gọi đợt. Ghi lại màn, đợt, đội hình và thời gian trụ ngừng bắn nếu gặp điểm quá khó.
- [ ] Thử màn hình hẹp ở cả hai ngôn ngữ. Kiểm tra thanh dưới, cửa sổ cấp 4 và khả năng đọc % khi nhiều trụ liền nhau.
- [ ] Đo lại hiệu năng khi nhiều trụ phun tuyết, tên lửa và thanh tiến độ cùng xuất hiện. Ghi thiết bị, kích thước và tốc độ trận.
- [ ] Nếu mở rộng kho tháp độc lập, cân nhắc hiển thị cấp 4 cùng giải thích về nhánh. Hiện trong trận đã xem được cả 4 cấp.

Đây là các đề xuất kiểm tra. Chờ yêu cầu mới trước khi thêm màn, đổi cân bằng hoặc mở rộng tính năng.
