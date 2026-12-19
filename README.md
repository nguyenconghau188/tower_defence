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

Trong bản dev, mở menu **Màn → Mở cả 8 màn để test**. Mỗi trận thử có 9.999 tiền, mở cả 7 trụ và nâng mỗi cấp trong 1 giây. Xây mới giữ thời gian gốc. Chế độ này nhớ theo hồ sơ, không lưu sao, mảnh sát thương hay chiến thắng. Bật hoặc tắt sẽ bắt đầu lại trận. Nếu màn đang thử vẫn bị khóa, tắt test sẽ đưa về màn 01.

## Bản Windows x64 cho Microsoft Store

Chạy [BUILD-STORE.cmd](BUILD-STORE.cmd) tại thư mục dự án trên Windows x64 có Node.js 24, npm và .NET Framework 4.8. Lần đầu cần mạng để cài thư viện và tải hai gói SDK từ NuGet. [Script đóng gói](windows/build.ps1) kiểm tra SHA-256, build game với Vite, biên dịch chương trình WebView2 rồi chạy MakeAppx.

- Chạy thử bằng **TowerDefence.exe** trong thư mục mới nhất dưới `artifacts/windows/preview-…/`. Giữ nguyên các tệp đi kèm. Máy chơi cần [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Game đọc tài nguyên tại máy và lưu hồ sơ riêng, không cần chạy Vite. Bản Store ẩn Quản trị, bỏ trang benchmark và chế độ mở màn test.
- Gói mặc định `artifacts/windows/TowerDefence-preview-x64.msix` dùng danh tính mẫu và chưa ký. Dùng bản EXE để chơi thử. Không tải gói preview lên Store.
- Khi đã đăng ký tên game trong [Partner Center](https://learn.microsoft.com/en-us/windows/apps/publish/get-started), chép [store.example.json](windows/store.example.json) thành `windows/store.local.json`. Điền Name, Publisher, PublisherDisplayName theo Product identity và DisplayName theo tên đã đăng ký. Tăng Version dạng X.Y.Z.0 cho mỗi lần gửi. Chạy lại BUILD-STORE.cmd để tạo `TowerDefence-store-x64.msix`.
- Trước khi gửi, kiểm tra cài đặt và nâng cấp trên máy sạch, chạy Windows App Certification Kit, chuẩn bị mô tả, ảnh, phân loại độ tuổi và thông tin quyền riêng tư. Giải thích quyền runFullTrust cho ứng dụng WinForms chứa WebView2. Script không ký, cài đặt hay gửi gói.

## Đo mô phỏng

Dùng Node.js 24 và `npm.cmd run bench:sim` để đo 600 tick với 40 trụ và 120 quái. Sau một lượt làm nóng, so sánh trung vị của ba lượt trên cùng máy, đối chiếu tổng máu và số sự kiện. Phép đo này không bao gồm thời gian dựng hình 3D.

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
| Cuộn chuột | Phóng to theo con trỏ hoặc thu nhỏ |
| Giữ chuột trái và kéo | Di chuyển bản đồ khi phóng to |
| M | Bật hoặc tắt bản đồ rộng |
| Esc | Huỷ ngắm hoặc huỷ chọn xây |

## Tiến độ và hồ sơ

Số đợt của màn 01–08 lần lượt là 24, 26, 28, 30, 30, 29, 28 và 30.

Thắng màn 07 mở **Trạm băng Shackleton**. Màn 08 có 30 đợt. Đặt Gatling gần nút vàng để chặn cả hai đường và giữ trụ phòng không dọc đường bay.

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
