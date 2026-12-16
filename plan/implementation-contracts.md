# Quy tắc kỹ thuật và cân bằng

Đối chiếu ngày 16/12/2026. Áp dụng cho chiến dịch mở từ PLAY. Xem [danh sách màn](README.md) và [cách kiểm tra](code-power-implementation.md).

## Đồng hồ và trạng thái

- [Clock](../src/sim/clock.ts) dùng 30 tick/giây. [Game](../src/app/game.ts) chuyển thời gian thực thành bước mô phỏng. 2× tăng tốc đồng hồ trận. Tạm dừng giữ tiến độ, hiệu ứng và hồi chiêu. Chờ tải hồ sơ dùng thời gian thực.
- [Simulation](../src/sim/simulation.ts) nhận lệnh theo thứ tự, kiểm tra requestId, trả kết quả và phát sự kiện. Các pha gồm `preparing`, `combat`, `intermission`, `won`, `lost`. Đọc [kiểu dữ liệu](../src/sim/types.ts) trước khi mở rộng snapshot. Khi đổi màn hoặc chơi lại, huỷ tài nguyên và listener cũ.
- Màn 01 có 24 đợt. Mỗi màn sau tăng 2 đợt, tối đa 40 đợt từ màn 09 trở đi. [Công thức](../src/sim/stages.ts) áp dụng cho [chiến dịch](../src/data/campaign.ts). Màn 05 đổi hang đầu đợt 12 và 23.
- Đếm ngược mặc định 30 giây trước đợt đầu, 10 giây giữa đợt, 35 giây khi đổi chặng ở màn 05. Có thể tắt tự động. Gọi sớm khi nghỉ có thưởng theo thời gian còn lại của cửa sổ 10 giây. Đợt kết thúc khi hết lượt sinh, quái và đạn còn bay. Màn 05 còn cần xe đi đủ thời gian của chặng đợt đó.

## Trụ trong trận

[Định nghĩa cơ sở](../src/data/towers.ts) gồm 3 cấp. [Cấu hình chiến dịch](../src/data/level1.ts) bổ sung cấp 4 và đặt lại thời gian triển khai, các màn sau kế thừa. Giá dưới đây là tiền trong trận.

| Trụ | ID | Đợt mở | Giá xây | Vai trò |
| --- | --- | ---: | ---: | --- |
| Gatling | gatling | 1 | 70 | Ưu tiên Bọ chớp, bắn cả trên không |
| Xe tăng | tank | 1 | 100 | Chiếm 2×2 ô, đạn nổ lan, mạnh với giáp và chiến thú |
| Trụ băng | pulse | 4 | 110 | Làm chậm quái mặt đất trong góc 75° |
| Tên lửa | missile | 6 | 130 | Ưu tiên trên không, khắc chế giáp |
| Phun lửa | flame | 10 | 100 | Thiêu đốt bầy quái và quái tái sinh |
| Điện từ | railgun | 13 | 160 | Xuyên hàng quái, mạnh với giáp và Bọ kháng băng |
| Laser | laser | 16 | 180 | Tăng sát thương khi giữ tia. Ưu tiên boss bay rồi đến ong thường khi chọn trên không |

[Lịch mở](../src/data/introductions.ts) và [khắc chế](../src/sim/matchups.ts) dùng chung cho thông tin hiển thị và chiến đấu. Hệ số mạnh ×1,35 và yếu ×0,75. Gatling, tên lửa và laser bắn quái bay. Laser làm chậm ong 40% trong 30 tick, làm mới khi bắn trúng. Ong chúa chịu sát thương laser ×2 trước giáp và giảm tốc 20% trong 15 tick sau kháng. Bọ chớp chỉ nhận sát thương từ Gatling, miễn làm chậm, đóng băng và Hạt nhân.

| Cấp đích | Giây | Tick | Giá và quyền lợi |
| --- | ---: | ---: | --- |
| 1 | 5 | 150 | Trả giá xây |
| 2 | 10 | 300 | Trả 1,4 lần giá xây, làm tròn |
| 3 | 15 | 450 | Trả 2,2 lần giá xây, làm tròn |
| 4 | 20 | 600 | Miễn phí, giữ chỉ số cấp 3 và mở một lựa chọn nhánh |

- [Kiểm tra lệnh](../src/sim/commands.ts) tính số suất bằng số trụ cấp 4 cộng trụ đang lên cấp 4. Chặn suất thứ 6 kể cả khi gửi nhiều lệnh trong cùng tick. Bán trụ giải phóng suất.
- Trừ tiền khi nhận lệnh hợp lệ. Trong thời gian xây hoặc nâng, `state='deploying'`, trụ không chọn mục tiêu hay bắn, không nhận lệnh nâng tiếp. Giữ cấp hiện tại trong `level`, lưu cấp đang nâng ở `upgradingTo`. Thanh trên trụ dùng `deployProgress`. Đạn đã bay tiếp tục hành trình.
- Hoàn thành nâng mới phát `TowerUpgraded`. Ở cấp 4, dấu ★ + nhắc chọn nhánh. Chọn một lần cho từng trụ. Các nhánh nằm trong [tactics](../src/sim/tactics.ts). Giá bán dùng refund của cấp đã trả tiền, kể cả khi đang nâng. Màn 05 ngoài giao tranh hoàn toàn bộ chi phí.
- Phân biệt các quy tắc trên với cấu hình prototype và bộ test giao dịch 3 cấp.

## Kỹ năng và boss

| Kỹ năng | Tác dụng | Hồi |
| --- | --- | ---: |
| Đóng băng | Dừng di chuyển 3 giây, trừ Bọ chớp | 35 giây |
| Cường hóa | Tăng 50% sát thương trực tiếp trong 6 giây | 45 giây |
| Hạt nhân | Chọn tâm ô, bán kính 3 ô. Trừ 60% máu tối đa của quái thường, 15% của boss. Bọ chớp miễn nhiễm | 90 giây |

Chỉ dùng trong giao tranh. Hạt nhân tính khoảng cách từ tâm đến vị trí từng quái, gồm cả quái bay. Huỷ ngắm không mất lượt. Vòng xem trước và vùng sát thương dùng cùng bán kính.

- [waveHealth](../src/data/level1.ts) dùng cơ sở `1.25 × curve × 1.2^(stage−1)`. Quái thường và boss giữa màn nhân thêm 1,2. Boss cuối dùng hệ số 0,85 trên cơ sở đó. Mỗi màn có đường cong riêng.
- Giáp đã tăng 20% trực tiếp trong bảng boss. Boss ở đợt cuối nhân tốc độ với 0,7 bên cạnh hệ số đợt và pha. Boss cùng loại ở đợt giữa giữ tốc độ bình thường.

## Hồ sơ và sao

[Hồ sơ](../src/app/profiles.ts) dùng tiền tố `tower-defence.profile.<id>.` cho tên và bản lưu. `tower-defence.profile.selected` ghi ID lần bấm PLAY gần nhất. Commander 01 dùng ID `legacy` và các khoá cũ không tiền tố nếu đã có dữ liệu. Giữ cả cờ mở màn cũ lẫn sao tốt nhất khi đọc. Hồ sơ mới có 0 điểm. Hàm thưởng thử 10 điểm không tự chạy khi vào game.

[Tiến độ](../src/app/progress.ts) lưu `points`, `best`, `ranks` và cờ thưởng cũ trong `tower-defence.upgrades.v1` của từng hồ sơ. Thắng với độ bền đầy nhận 3 sao, từ một nửa đến dưới đầy nhận 2, dưới một nửa nhận 1. Cộng đủ số sao của mỗi lần thắng, chỉ giữ kỷ lục cao nhất từng màn. Sát thương gốc và sát thương cháy áp dụng `1 + 0.05 × số điểm đã đầu tư`. Lấy cấu hình gốc mỗi lần áp dụng để tránh cộng dồn khi chơi lại.

Ngôn ngữ `tower-defence.language` và âm thanh `outpost.audio.v1` dùng chung. Bản lưu chỉ tồn tại trên cùng trình duyệt và origin. Game chưa lưu trạng thái giữa trận.
