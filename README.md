# Tháp Phòng Thủ · Tower Defence

Game thủ thành 3D chạy trên trình duyệt, viết bằng TypeScript và Babylon.js. Chỉ huy đoàn thám hiểm Bình Minh từ Sao Hỏa đến Mặt Trăng qua **8 màn, 7 loại trụ và 3 kỹ năng**. Mặc định tiếng Việt, có thể chuyển sang tiếng Anh.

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
2. Đọc hoặc bỏ qua intro. Đặt Gatling gần đường và chờ 3 giây để xây xong. Tắt **Tự động** nếu cần thêm thời gian trước đợt tiếp theo.
3. Bấm vào trụ để xem tầm bắn và dùng nút Nâng cấp hoặc Bán ngay trên trụ. Đặt Tháp điện sát đường để đánh cùng lúc tối đa 10 mục tiêu mặt đất trong tầm 2 ô ở cấp 1. Trụ ngừng bắn lúc nâng cấp. Theo dõi % ngay trên trụ. Từ cấp 3 có thể nâng miễn phí lên Siêu vũ khí rồi chọn một nhánh. Mỗi trận bắt đầu với 3 suất. Hạ quái đầu tiên ở đợt 6 và 12 nhận thêm 1 suất mỗi đợt. Nếu không hạ được quái, hoàn thành đợt vẫn nhận suất. Hạ hết boss trước đợt cuối thì có **60% cơ hội** nhận thêm suất ít nhất một lần trong trận. Mỗi lần trúng được 1 hoặc 2 suất, tối đa 8 suất trong trận. Bán trụ đã lên hoặc đang lên Siêu vũ khí sẽ trả lại suất.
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

Thắng màn 07 mở **Trạm băng Shackleton**. Màn 08 có 38 đợt. Đặt Gatling gần nút vàng để chặn cả hai đường và giữ trụ phòng không dọc đường bay.

Thắng màn nhận 1–3 sao theo độ bền còn lại. Mỗi sao cho 1 điểm. Chơi lại vẫn nhận điểm, thành tích lưu số sao cao nhất của từng màn. Mỗi điểm đầu tư cộng **5% sát thương gốc** của loại trụ đó. Menu màn ở góc trên trái cho phép chọn màn đã mở, xem truyện, nâng vũ khí hoặc đổi hồ sơ.

Thanh trên hiển thị **Siêu vũ khí** (suất trống / tổng suất) và **Nhặt thêm** (số suất nhận thêm trong trận).

Mỗi trận có **75% cơ hội** nhận ít nhất một mảnh **+1% sát thương gốc** cho một loại trụ ngẫu nhiên khi hạ quái. Phần thưởng áp dụng ngay và lưu theo hồ sơ, kể cả khi thua. Có trận không nhận được lần nào, mỗi trận tối đa 2 lần. Khi hạ quái có thưởng, mảnh vàng bay về bộ đếm Siêu vũ khí. Mảnh xanh mang biểu tượng trụ được tăng sát thương bay về thông báo ở góc trên bên phải.

Dữ liệu nằm trong localStorage của trình duyệt. Mỗi hồ sơ giữ riêng màn đã thắng, sao, điểm dư và phân bổ điểm. Trận đang chơi không được lưu khi tải lại trang. Ngôn ngữ và âm lượng dùng chung. Dữ liệu cũ nằm trong **Commander 01** nếu có.

**Nếu không thấy bản lưu**, kiểm tra trình duyệt, địa chỉ và cổng cũ. `localhost` và `127.0.0.1` có kho lưu riêng. Xoá dữ liệu trang có thể làm mất tiến độ.

## Quản trị chiến dịch

Chọn hồ sơ rồi bấm **Quản trị** ở cạnh dưới bảng điều khiển. Các số liệu trong hướng dẫn là mặc định. Mỗi hồ sơ có một bộ thông số riêng. **Lưu cấu hình** áp dụng khi vào trận, đổi màn hoặc chơi lại. **Hủy** hoặc Esc bỏ bản nháp. **Về mặc định** cần xác nhận rồi bấm Lưu. Các thao tác này giữ nguyên sao, màn đã mở, điểm và phần trăm sát thương đã nhận.

- **Phần thưởng** chỉnh số suất Siêu vũ khí ban đầu, giới hạn, xác suất cả trận, hai mức thưởng và tỉ lệ nhận mức lớn. Thưởng sát thương có xác suất mỗi trận, phần trăm mỗi lần và giới hạn mỗi trận.
- **Sao & nâng cấp** chỉnh ngưỡng độ bền, điểm mỗi sao và sát thương cho các điểm sẽ đầu tư.
- **Tháp phòng thủ**, **Quái thường** và **Boss** chỉnh chỉ số gốc. Chọn loại và cấp cần chỉnh. Mỗi giây có 30 tick. Cấp 4 vẫn miễn phí và kế thừa chỉ số chiến đấu cấp 3 cho tới khi chỉnh riêng.
- **Màn & đợt** chỉnh tăng trưởng chung, thay riêng bước tăng từ màn trước, tiền và độ bền ban đầu. Các hệ số riêng của màn và đợt nhân với nhau. Ví dụ, hệ số máu màn 150% và đợt 80% cho ra 120% mức sau tăng trưởng. Dùng nút mũi tên cạnh ô để kế thừa lại. **Xem trước** cho thấy hệ số, máu và giáp ở từng đợt theo lịch xuất hiện hiện có.

**Xuất JSON** ghi bản nháp của hồ sơ đang chọn. **Nhập JSON** chỉ nhận tệp đúng ID hồ sơ, phiên bản và phạm vi giá trị. Xem lại rồi bấm Lưu để áp dụng. Tệp cấu hình chỉ chứa các thông số đã chỉnh, không chứa tiến độ. Xem [cấu trúc JSON và cách tính](plan/implementation-contracts.md#cấu-hình-theo-hồ-sơ).

## Kiểm thử và build

```powershell
npm.cmd run typecheck
npm.cmd test -- --run --pool=threads --maxWorkers=4
npm.cmd run build
npm.cmd exec -- vite preview --host 127.0.0.1
```

Build tạo `dist/`. Mở địa chỉ lệnh preview trả về. Khi triển khai, phục vụ nội dung `dist/` từ đường dẫn gốc của máy chủ tĩnh. Trang phụ [Kho tháp 3D](src/bench/towers.html) hiển thị cả 7 loại trụ ở 4 cấp.

## Tài liệu

- [Kế hoạch và bảng 8 màn](plan/README.md)
- [Quy tắc game và lưu dữ liệu](plan/implementation-contracts.md)
- [Backlog](plan/backlog.md)
- [Hướng dẫn cho phiên Codex tiếp theo](AGENTS.md)
- [Nguồn và giấy phép tài nguyên](assets/manifest.json)
