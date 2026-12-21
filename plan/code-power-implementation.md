# Hướng dẫn triển khai trên dự án hiện tại

[Cách chạy](../README.md) · [Quy tắc game](implementation-contracts.md) · [Backlog](backlog.md)

## Tìm đúng nơi cần sửa

| Mục tiêu | Mã nguồn chính | Kiểm tra liên quan |
| --- | --- | --- |
| Vào game, tải sau PLAY | [main](../src/main.ts), [hồ sơ](../src/ui/profiles.ts), [launch](../src/launch.ts) | URL gốc, hồ sơ mới và bản lưu cũ, tải xong mới khởi tạo trận |
| Quản trị hồ sơ | [trang chỉnh](../src/ui/balance.ts), [lưu JSON](../src/app/balance.ts), [thông số và tăng trưởng](../src/data/balance.ts), [luật trận](../src/sim/rules.ts) | [Test dữ liệu](../src/app/balance.test.ts), [test trang](../src/ui/balance.test.ts), xuất và nhập cùng ID, PLAY, chơi lại |
| Sao và nâng vĩnh viễn | [profiles](../src/app/profiles.ts), [progress](../src/app/progress.ts), [shop](../src/ui/upgrades.ts) | Thắng lại, đổi hồ sơ, tải lại, giữ điểm và tên riêng |
| Nhịp trận và input | [game](../src/app/game.ts), [clock](../src/sim/clock.ts), [input](../src/view/input.ts) | 1×/2×, tạm dừng, tự động, chuyển tab, Esc |
| Xây, bán, nâng cấp | [commands](../src/sim/commands.ts), [simulation](../src/sim/simulation.ts), [towers](../src/sim/towers.ts) | Giá bán, khoá bắn, mốc tick cuối, giới hạn cả trụ đang nâng |
| Trụ, kỹ năng và boss | [cấu hình](../src/data/towers.ts), [chiến dịch](../src/data/level1.ts), [tactics](../src/sim/tactics.ts), [HUD kỹ năng](../src/ui/tactics.ts) | Khắc chế, nhánh, sát thương vùng, boss giữa và cuối màn |
| Bản đồ và đợt | [data](../src/data/), [path](../src/sim/path.ts), [canyon](../src/sim/canyon.ts), [convoy](../src/sim/convoy.ts) | Ô cấm, đường phụ, tuyến bay, đổi chặng, điều kiện kết thúc |
| HUD, âm thanh, bản dịch | [HUD](../src/ui/hud.ts), [CSS](../src/ui/hud.css), [audio](../src/ui/audio.ts), [language](../src/ui/language.ts), [EN](../src/ui/english.ts) | VN/EN, popup, phím tắt, âm lượng, dựng lại HUD sau restart |
| Model, hiệu ứng | [world](../src/view/world.ts), [tạo hình](asset-direction.md), [armory](../src/ui/armory.ts) | Xem trong trận và popup. Thử đổi cấp, bán, mở lại và huỷ tài nguyên |

## Chạy đúng chế độ

Khởi động Vite theo [README](../README.md). Các đường dẫn dưới đây tính từ địa chỉ Vite hiển thị.

- `/` dùng luồng thật. Không truyền màn thì chọn màn cao nhất hồ sơ đã mở. `/?level=2` yêu cầu màn 2 sau PLAY nếu hồ sơ đủ điều kiện.
- `/?level=8&boss=1` là trận thử ở chế độ dev với các đợt 14, 19 và 30 của Shackleton. Bỏ qua hồ sơ, mở trụ sớm, thay tiền và đợt, không ghi chiến thắng chiến dịch. Dùng để kiểm tra hình ảnh và input. Muốn kiểm tra hệ số tốc độ đợt cuối, chạy đúng đợt cuối của chiến dịch.
- `/?cp16=1` là luồng kiểm tra dev cũ có thể dùng bản lưu legacy. Dùng trình duyệt thử riêng nếu cần. Tránh dùng để kiểm tra cách ly hồ sơ.
- `/src/bench/towers.html` hiển thị cả 8 loại trụ ở 4 cấp. Ở màn hình hồ sơ hoặc trong trận, mở **Giới thiệu vũ khí** để kiểm tra cấp 4 và bản dịch.

## Kiểm thử theo thay đổi

```powershell
npm.cmd test -- --run --pool=threads src/app/profiles.test.ts src/app/progress.test.ts
npm.cmd test -- --run --pool=threads src/sim/commands.test.ts src/sim/tactics.test.ts src/ui/hud.test.ts
npm.cmd test -- --run --pool=threads --maxWorkers=4 src/data
```

Dùng nhóm liên quan trong lúc sửa, sau đó chạy các lệnh kiểm tra chung trong [AGENTS.md](../AGENTS.md). [Kịch bản chơi](../src/data/playthrough.ts) gửi lệnh như người chơi, có thể chờ nâng xong và sử dụng kỹ năng. Khi kịch bản thua, xem quái lọt, tiền, thời điểm mở trụ và cách bố trí trước khi đổi cân bằng. Kiểm tra cả trường hợp dự kiến thua.

Nếu bổ sung màn, rà soát [danh sách màn](../src/sim/stages.ts), [cấu hình chiến dịch](../src/data/campaign.ts), bản thử boss trong launch, cờ hoàn thành, sao từng màn, menu, cấu hình đường đi, truyện, cảnh kết, tiếng Anh, điều hướng sau thắng và các test liên quan. Khi thay đổi trạng thái lưu, kiểm tra nâng phiên bản từ dữ liệu cũ.
