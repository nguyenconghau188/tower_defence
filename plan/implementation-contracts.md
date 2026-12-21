# Quy tắc kỹ thuật và cân bằng

Đối chiếu ngày 20/12/2026. Áp dụng cho chiến dịch mở từ PLAY. Xem [danh sách màn](README.md) và [cách kiểm tra](code-power-implementation.md).

## Cấu hình theo hồ sơ

Giữ khóa lưu v1. Khi đọc phiên bản 1 hoặc 2, game chuyển số đợt sang lịch mới, giữ thông số của các đợt còn lại và bỏ tùy chỉnh riêng của đợt đã cắt. Lần lưu tiếp theo dùng phiên bản 3.

[Trang quản trị](../src/ui/balance.ts) chỉ làm việc trên bản nháp. [Kho cấu hình](../src/app/balance.ts) ghi một tài liệu JSON vào `tower-defence.profile.<id>.balance.v1`, kể cả ID `legacy`. Không gian lưu tách khỏi tên, mở khóa và tiến độ. Đổi bộ lưu chỉ cần thay nguồn đọc và ghi. Ví dụ tài liệu hợp lệ của Commander 01

```json
{
  "schemaVersion": 3,
  "profileId": "legacy",
  "settings": {
    "rewards": { "slotChance": 45, "powerChance": 0.01 },
    "stars": { "damagePercent": 6 },
    "towers": { "gatling": { "levels": { "1": { "damage": 7 } } } },
    "enemies": { "armored": { "armor": 85 } },
    "bosses": { "queen": { "hp": 3500 } },
    "growth": { "hp": 15 },
    "stages": { "2": { "growth": { "hp": 10 }, "waves": { "3": { "armor": 125 } } } }
  }
}
```

- `settings` chỉ ghi phần chỉnh riêng, bỏ trống bằng `{}` để dùng các mặc định dưới đây. Khóa màn, đợt và cấp bắt đầu từ 1. Xác suất và hệ số dùng phần trăm, ví dụ `0.02` là 0,02%. Gọi `p` là xác suất cả trận chia cho 100. Xác suất mỗi boss hợp lệ là `1 − (1 − p)^(1/n)`.
- [Danh sách trường](../src/data/balance.ts) dùng chung cho ô nhập và đọc JSON. Chặn sai ID, phiên bản, đường dẫn, kiểu, giá trị ngoài khoảng, ngưỡng mâu thuẫn hoặc không có trụ nào mở ở đợt 1. Kiểm tra cấu hình cả 15 màn trước khi lưu hoặc nhập. Lỗi khi đọc dùng mặc định và cảnh báo trên trang, giữ nguyên dữ liệu lưu tới khi người chơi bấm Lưu.
- [Khởi tạo trận](../src/launch.ts) ghép thông số vào chiến dịch gốc, sau đó áp dụng tiến độ. Lặp lại khi đổi màn và chơi lại. Chế độ thử boss bỏ qua thông số và tiến độ cá nhân. Không sửa lịch sinh hoặc bản đồ.
- Tăng trưởng mỗi bước từ màn 2 lấy `stages.N.growth` theo từng chỉ số, thiếu thì dùng `growth`. Mặc định máu tăng 20%, tốc độ và giáp tăng 0%. Hệ số máu gốc đã gồm 20% nên mỗi bước nhân `(100 + tỉ lệ mới) / 120`. Mẫu số tốc độ và giáp là 100. Nhân tiếp `stages.N.scale` và `stages.N.waves.W` theo phần trăm. Hệ số `bossHp` nhân thêm vào máu boss, giữ điều chỉnh riêng đợt cuối. Máu sau làm tròn ít nhất 1. Giáp của Ong chúa và boss đợt cuối chỉ giảm một lần, sau đó nhân hệ số giáp.
- Cấp 4 giữ giá nâng 0. Chỉ số chiến đấu kế thừa cấp 3, riêng tầm bắn nhân 1,2 nếu chưa ghi đè. Đổi giá xây hoặc nâng sẽ tính lại tiền bán thành 70% tổng tiền đã chi, làm tròn xuống. Các giá trị hoàn tiền gốc không đổi nếu giữ nguyên giá.

## Đồng hồ và trạng thái

- [Clock](../src/sim/clock.ts) dùng 30 tick/giây. [Game](../src/app/game.ts) chuyển thời gian thực thành bước mô phỏng. 2× tăng tốc đồng hồ trận. Tạm dừng giữ tiến độ, hiệu ứng và hồi chiêu. Chờ tải hồ sơ dùng thời gian thực.
- [Simulation](../src/sim/simulation.ts) nhận lệnh theo thứ tự, kiểm tra requestId, trả kết quả và phát sự kiện. Các pha gồm `preparing`, `combat`, `intermission`, `won`, `lost`. Đọc [kiểu dữ liệu](../src/sim/types.ts) trước khi mở rộng snapshot. Khi đổi màn hoặc chơi lại, huỷ tài nguyên và listener cũ.
- Số đợt của màn 01–15 lần lượt là 24, 26, 28, 30, 27, 29, 28, 30, 26, 31, 27, 32, 29, 33 và 35. [Lịch đợt](../src/sim/stages.ts) áp dụng cho [chiến dịch](../src/data/campaign.ts). Màn 05 đổi hang đầu đợt 10 và 19.
- Đếm ngược mặc định 30 giây trước đợt đầu, 10 giây giữa đợt, 35 giây khi đổi chặng ở màn 05. Có thể tắt tự động. Gọi sớm khi nghỉ có thưởng theo thời gian còn lại của cửa sổ 10 giây. Đợt kết thúc khi hết lượt sinh, quái và đạn còn bay. Màn 05 còn cần xe đi đủ thời gian của chặng đợt đó.
- Màn 08 mở sau chiến thắng ở Selene, dùng 660 tiền và 20 độ bền. Hai đường từ mép trên và mép dưới nhập sau 22 ô tại van vàng (10, 6), rồi xoắn vào trạm ở (19, 7). Bão băng dùng cùng quy tắc giảm tầm với bão cát màn 02. Ở đợt 5 và 10, bão bắt đầu sau 8 giây. Ở đợt 14, 18, 22, 25, 28 và 30, bão bắt đầu sau 12 giây. Mỗi lần bão giảm 20% tầm bắn trong 300 tick.

## Trụ trong trận

[Định nghĩa cơ sở](../src/data/towers.ts) gồm 3 cấp. [Cấu hình chiến dịch](../src/data/roster.ts) bổ sung cấp 4 và đặt lại thời gian triển khai, các màn sau kế thừa. Giá dưới đây là tiền trong trận.

| Trụ | ID | Màn mở | Giá xây | Vai trò |
| --- | --- | ---: | ---: | --- |
| Gatling | gatling | 1 | 70 | Ưu tiên Bọ chớp, bắn cả trên không |
| Xe tăng | tank | 1 | 100 | Chiếm 2×2 ô, sát thương đầu 44, xuyên 25% giáp (75% khi chọn nhánh xuyên giáp), đạn nổ lan, mạnh với giáp và chiến thú |
| Trụ băng | pulse | 1 | 110 | Làm chậm quái mặt đất trong góc 75° |
| Tên lửa | missile | 1 | 130 | Ưu tiên trên không, khắc chế giáp |
| Phun lửa | flame | 6 | 100 | Thiêu đốt bầy quái và quái tái sinh |
| Tháp điện | railgun | 8 | 160 | Đánh đồng thời tối đa 10 mục tiêu mặt đất quanh trụ, xuyên 95% giáp |
| Laser | laser | 10 | 180 | Tăng sát thương khi giữ tia. Ưu tiên boss bay rồi đến ong thường khi chọn trên không |
| Pháo xuyên tuyến | lance | 12 | 200 | Xuyên 85% giáp, trúng tối đa 5 quái mặt đất thẳng hàng |

Màn 01–05 có Gatling, xe tăng, tên lửa và trụ băng. Màn 06 mở tháp phun lửa, 08 mở tháp điện, 10 mở laser và 12 mở Pháo xuyên tuyến. Mỗi trận bắt đầu với Gatling và xe tăng. Trong số các trụ có ở màn đó, trụ băng mở ở đợt 4, tên lửa ở đợt 6, phun lửa ở đợt 10, điện ở đợt 13, laser ở đợt 16 và Pháo xuyên tuyến ở đợt 19.

Tháp điện giữ ID cũ để tương thích hồ sơ. Tầm cấp 1–4 lần lượt là 2, 2,14, 2,28 và 2,736 ô. Nhánh cấp 4 chọn tăng 30% sát thương hoặc tăng tầm 1 ô.

[Giới hạn theo màn](../src/data/roster.ts), [lịch mở theo đợt](../src/data/introductions.ts) và [khắc chế](../src/sim/matchups.ts) dùng chung cho thông tin hiển thị và chiến đấu. Hệ số mạnh ×1,35 và yếu ×0,75. Gatling, tên lửa và laser bắn quái bay. Laser làm chậm ong 40% trong 30 tick, làm mới khi bắn trúng. Ong chúa chịu sát thương laser ×2 trước giáp và giảm tốc 20% trong 15 tick sau kháng. Bọ chớp chỉ nhận sát thương từ Gatling, miễn làm chậm, đóng băng và Hạt nhân.

| Cấp đích | Giây | Tick | Giá và quyền lợi |
| --- | ---: | ---: | --- |
| 1 | 3 | 90 | Trả giá xây |
| 2 | 8 | 240 | Trả 1,4 lần giá xây, làm tròn |
| 3 | 13 | 390 | Trả 2,2 lần giá xây, làm tròn |
| 4 | 18 | 540 | Miễn phí, tăng 20% tầm bắn so với cấp 3 cho mọi tháp và mở một lựa chọn nhánh |

- [Kiểm tra lệnh](../src/sim/commands.ts) tính số suất bằng số trụ cấp 4 cộng trụ đang lên cấp 4. Bắt đầu với 3 suất và chặn vượt giới hạn hiện tại kể cả khi gửi nhiều lệnh trong cùng tick. Bán trụ giải phóng suất. Thanh trên hiển thị suất trống / tổng số và tổng số suất nhận thêm từ đầu trận.
- Trừ tiền khi nhận lệnh hợp lệ. Trong thời gian xây hoặc nâng, `state='deploying'`, trụ không chọn mục tiêu hay bắn, không nhận lệnh nâng tiếp. Giữ cấp hiện tại trong `level`, lưu cấp đang nâng ở `upgradingTo`. Thanh trên trụ dùng `deployProgress`. Đạn đã bay tiếp tục hành trình.
- Hoàn thành nâng mới phát `TowerUpgraded`. Ở cấp 4, chọn trụ để xem các nhánh trong bảng bên trái. Chọn một lần cho từng trụ. Các nhánh nằm trong [tactics](../src/sim/tactics.ts). Giá bán dùng refund của cấp đã trả tiền, kể cả khi đang nâng. Màn 05 ngoài giao tranh hoàn toàn bộ chi phí.
- Phân biệt các quy tắc trên với cấu hình prototype và bộ test giao dịch 3 cấp.

## Kỹ năng và boss

| Kỹ năng | Tác dụng | Hồi |
| --- | --- | ---: |
| Đóng băng | Dừng di chuyển 3 giây, trừ Bọ chớp | 35 giây |
| Cường hóa | Tăng 50% sát thương trực tiếp trong 6 giây | 45 giây |
| Hạt nhân | Chọn tâm ô, bán kính 3 ô. Trừ 60% máu tối đa của quái thường, 15% của boss. Bọ chớp miễn nhiễm | 90 giây |

Chỉ dùng trong giao tranh. Hạt nhân tính khoảng cách từ tâm đến vị trí từng quái, gồm cả quái bay. Huỷ ngắm không mất lượt. Vòng xem trước và vùng sát thương dùng cùng bán kính.

- [waveHealth](../src/data/level1.ts) dùng cơ sở `1.25 × curve × 1.2^(stage−1)`. Quái thường và boss giữa màn nhân thêm 1,2. Boss cuối dùng hệ số 0,85 trên cơ sở đó. Mỗi màn có đường cong riêng. Màn 08 và 09 nhân máu boss với 0,72 để bù cho việc chưa mở laser. Màn 09–15 điều chỉnh đường cong theo cấp màn và nhân thêm hệ số 0,34 đến 0,59 cho máu boss theo tiến độ đợt. Vương hậu Nhật thực có mặt từ màn 13, gọi hai Bọ chớp không thưởng tiền mỗi 240 tick.
- Khi sinh quái, boss đợt cuối và Ong chúa ở mọi đợt có giáp bằng 80% giá trị trong [bảng boss](../src/sim/tactics.ts). Chỉ áp dụng một lần, giữ nguyên máu. Các boss khác giữa màn dùng nguyên giáp trong bảng. Boss ở đợt cuối nhân tốc độ với 0,7 bên cạnh hệ số đợt và pha. Boss cùng loại ở đợt giữa giữ tốc độ bình thường.

## Phần thưởng trong trận

- [Mô phỏng](../src/sim/simulation.ts) xét thưởng đúng một lần khi hạ mỗi quái, gồm cả quái con, quái triệu hồi và boss. Quái lọt không cho thưởng. [Bộ sinh số ngẫu nhiên](../src/sim/rewards.ts) dùng seed mới khi vào trận hoặc chơi lại, cho phép truyền seed cố định để kiểm thử.
- Đợt 6 và 12 mỗi đợt cộng 1 suất cấp 4 khi hạ quái đầu tiên, hoặc khi hoàn thành đợt nếu không hạ quái. Đợt 12 bù đủ 5 suất nếu số suất khởi đầu thấp hơn mặc định. Luôn tôn trọng giới hạn trong Quản trị. Hai mốc này độc lập với thưởng ngẫu nhiên từ boss.
- Gọi `n` là số boss được xếp trước đợt cuối, tính riêng từng boss kể cả khi cùng đợt. Mỗi lần hạ một boss trong số đó, xác suất nhận thêm suất cấp 4 là `1 − 0,4^(1/n)`. Hạ hết có 60% khả năng trúng ít nhất một lần. Boss lọt làm giảm cơ hội, không phân bổ lại xác suất. Không có boss hợp lệ thì chỉ nhận suất theo mốc.
- Mỗi lần trúng, xác suất nhận 1 suất là 2/3 và nhận 2 suất là 1/3. Có thể trúng nhiều lần. Mỗi trận bắt đầu với 3 suất, tối đa 8. Nếu đã có 7 và trúng 2 thì chỉ cộng và báo 1. Đã đủ 8 thì không báo thêm. Các boss ở đợt cuối đều bị loại khỏi lượt xét suất.
- Xác suất nhận ít nhất một mảnh sát thương trong trận là 75%. Chia đợt thành K khoảng theo số lần tối đa. Mỗi khoảng chọn ngẫu nhiên một đợt, xét ở lần hạ đầu tiên từ đợt đó với xác suất 1 − (1 − p)^(1/K). Với K = 2, mỗi nửa trận có 50% cơ hội. K = 0 tắt thưởng. Quái lọt không kích hoạt thưởng và trận kết thúc sớm có thể chưa xét đủ lượt. Một lần trúng cộng 1% sát thương gốc cho mọi trụ thuộc một trong các loại có ở màn đang chơi, chọn ngẫu nhiên với xác suất ngang nhau. Tối đa 2 lần mỗi trận, có thể trùng loại, có thể không nhận lần nào. Hiệu lực từ phát bắn kế tiếp và lưu ngay theo hồ sơ, kể cả khi thua hoặc chơi lại. Bản thử boss không ghi hồ sơ.
- [Thông báo](../src/ui/rewards.ts) hiện ở góc trên bên phải trong 4,2 giây khi nhận thưởng. Nếu nhận cả hai phần thưởng cùng lúc thì hiển thị riêng từng phần.

## Hồ sơ và sao

[Hồ sơ](../src/app/profiles.ts) dùng tiền tố `tower-defence.profile.<id>.` cho tên và bản lưu. `tower-defence.profile.selected` ghi ID lần bấm PLAY gần nhất. Commander 01 dùng ID `legacy` và các khoá cũ không tiền tố nếu đã có dữ liệu. Giữ cả cờ mở màn cũ lẫn sao tốt nhất khi đọc. Hồ sơ mới có 0 điểm. Hàm thưởng thử 10 điểm không tự chạy khi vào game.

[Tiến độ](../src/app/progress.ts) lưu `points`, `best`, `ranks`, `starPower`, `drops`, `purchases` và cờ thưởng cũ trong `tower-defence.upgrades.v1`. Mặc định thắng với độ bền đầy nhận 3 sao, từ một nửa nhận 2, còn lại nhận 1. Chỉ cộng phần sao vượt kỷ lục màn nhân điểm mỗi sao, tối đa 3 sao mỗi màn. Tiền dư chỉ khả dụng ở bảng kết quả lần thắng đầu tiên. Mỗi 2.000 tiền mua 1% sát thương gốc cho loại trụ đã chọn. Lưu phần trăm đã mua vào `purchases`, không lưu tiền dư. `starPower` và `drops` là tổng phần trăm đã nhận theo loại trụ từ điểm đầu tư và từ hạ quái. Hồ sơ cũ thiếu `starPower` dùng `ranks × 5`, số lần rơi cũ chính là số phần trăm. Sát thương trực tiếp và cháy nhân với `1 + (starPower + drops + purchases) / 100`. Đổi quy tắc không tính lại phần thưởng cũ.

Ngôn ngữ `tower-defence.language`, hiệu ứng âm thanh `outpost.audio.v1` và nhạc nền `outpost.music.v1` dùng chung. Bản lưu chỉ tồn tại trên cùng trình duyệt và origin. Game chưa lưu trạng thái giữa trận.
