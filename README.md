# Tháp Phòng Thủ · Tower Defence

Game thủ thành 3D chạy trên trình duyệt, viết bằng TypeScript và Babylon.js. Chỉ huy đoàn thám hiểm Bình Minh từ Sao Hỏa đến Mặt Trăng qua **7 màn, 7 loại trụ và 3 kỹ năng**. Mặc định tiếng Việt, có thể chuyển sang tiếng Anh.

## Chạy trên Windows

Dùng Node.js 22.12+ thuộc nhánh 22, Node.js 24 hoặc Node.js 26 cùng npm. Dự án có sẵn `package-lock.json`.

```powershell
Set-Location D:\tower_defence
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Khi đã cài đủ thư viện, chỉ cần chạy lại lệnh dev trong thư mục dự án. Mở [http://127.0.0.1:3000/](http://127.0.0.1:3000/). Nếu cổng 3000 bận, dùng địa chỉ Vite in ra. Nhấn Ctrl+C trong terminal để dừng.

## Vào trận đầu

1. Trên bảng điều khiển giữa buồng lái, nhập tên chỉ huy và bấm **Tạo hồ sơ**, hoặc chọn hồ sơ có sẵn. Bấm **PLAY** để tải game. Thanh tiến độ chạy khoảng 2 giây và chờ mã game tải xong.
2. Đọc hoặc bỏ qua intro. Đặt Gatling gần đường và chờ 5 giây để xây xong. Tắt **Tự động** nếu cần thêm thời gian trước đợt tiếp theo.
3. Bấm vào trụ để xem tầm bắn, đổi ưu tiên, nâng cấp hoặc bán. Trụ ngừng bắn lúc nâng cấp. Theo dõi % ngay trên trụ. Từ cấp 3 có thể nâng miễn phí lên cấp 4 rồi chọn một nhánh. Mỗi bản đồ có 5 suất.
4. Mở **Giới thiệu vũ khí** ngay dưới PLAY trước khi tạo hồ sơ hoặc cạnh tiêu đề xây dựng trong trận để xem mô hình, ưu nhược điểm và mẹo bố trí. Gatling, tên lửa và laser bắn được quái bay. Laser mặc định ưu tiên Ong chúa, làm chậm và gây sát thương gấp đôi lên boss bay. Giữ Gatling để bắt Bọ chớp.
5. Dùng các kỹ năng ở thanh dưới. Với **Hạt nhân**, chọn kỹ năng rồi bấm vào bản đồ để đặt tâm nổ. Nhấn Esc hoặc bấm lại để huỷ ngắm.

| Phím | Thao tác |
| --- | --- |
| 1–7 | Chọn trụ theo số trên nút xây |
| N | Gọi đợt tiếp theo khi được phép |
| P | Tạm dừng hoặc tiếp tục |
| M | Bật hoặc tắt bản đồ rộng |
| Esc | Huỷ ngắm hoặc huỷ chọn xây |

## Tiến độ và hồ sơ

Màn 01 có 24 đợt. Mỗi màn sau tăng 2 đợt, tối đa 40 đợt từ màn 09 trở đi.

Thắng màn nhận 1–3 sao theo độ bền còn lại. Mỗi sao cho 1 điểm. Chơi lại vẫn nhận điểm, thành tích lưu số sao cao nhất của từng màn. Mỗi điểm đầu tư cộng **5% sát thương gốc** của loại trụ đó. Menu màn ở góc trên trái cho phép chọn màn đã mở, xem truyện, nâng vũ khí hoặc đổi hồ sơ.

Dữ liệu nằm trong localStorage của trình duyệt. Mỗi hồ sơ giữ riêng màn đã thắng, sao, điểm dư và phân bổ điểm. Trận đang chơi không được lưu khi tải lại trang. Ngôn ngữ và âm lượng dùng chung. Dữ liệu cũ nằm trong **Commander 01** nếu có.

**Nếu không thấy bản lưu**, kiểm tra trình duyệt, địa chỉ và cổng cũ. `localhost` và `127.0.0.1` có kho lưu riêng. Xoá dữ liệu trang có thể làm mất tiến độ.

## Kiểm thử và build

```powershell
npm.cmd run typecheck
npm.cmd test -- --run --pool=threads --maxWorkers=4
npm.cmd run build
npm.cmd exec -- vite preview --host 127.0.0.1
```

Build tạo `dist/`. Mở địa chỉ lệnh preview trả về. Khi triển khai, phục vụ nội dung `dist/` từ đường dẫn gốc của máy chủ tĩnh. Trang phụ [Kho tháp 3D](src/bench/towers.html) dùng ba cấp mô hình cơ sở.

## Tài liệu

- [Kế hoạch và bảng 7 màn](plan/README.md)
- [Quy tắc game và lưu dữ liệu](plan/implementation-contracts.md)
- [Backlog](plan/backlog.md)
- [Hướng dẫn cho phiên Codex tiếp theo](AGENTS.md)
- [Nguồn và giấy phép tài nguyên](assets/manifest.json)
