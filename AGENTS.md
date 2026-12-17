# Hướng dẫn cho phiên tiếp theo · Tower Defence

Thư mục làm việc trên máy này là `D:\tower_defence`. Nếu phiên Codex mở ở thư mục khác, chuyển vào thư mục có `package.json`, `src/main.ts` và `plan/`. Trao đổi bằng tiếng Việt. Giữ game đơn giản để người mới đọc sơ là chơi được.

## Bắt đầu

1. Chạy `git status --short`. Xem diff liên quan và giữ thay đổi có sẵn, kể cả các file chưa được Git theo dõi.
2. Đọc [README](README.md), [kế hoạch hiện hành](plan/README.md) và [quy tắc kỹ thuật](plan/implementation-contracts.md). Tra [bản đồ mã nguồn](plan/code-power-implementation.md) để tìm nơi cần sửa.
3. Ưu tiên yêu cầu mới nhất của người dùng. Nếu tài liệu và hành vi game lệch nhau, kiểm tra code và test, giải thích điểm lệch rồi đồng bộ tài liệu liên quan.
4. [Backlog](plan/backlog.md) phân biệt việc hoàn thành với đề xuất. Các mốc CP-01…16, M1/M2 ở `plan/history/` và các báo cáo cũ trong `plan/evidence/` là lịch sử. Chiến dịch hiện có **8 màn**. Màn 01 có 24 đợt. Mỗi màn sau tăng 2 đợt, tối đa 40 đợt từ màn 09 trở đi. Đừng khởi động lại quy trình prototype hoặc tự triển khai đề xuất ngoài yêu cầu.

## Điểm dễ sửa nhầm

- Luồng thật đi qua `src/main.ts` → `src/ui/profiles.ts` → PLAY → `src/launch.ts`. Giữ thời gian tải tối thiểu khoảng 2 giây. Thử bằng URL gốc khi kiểm tra hồ sơ, mở khoá, sao và intro.
- Giữ dữ liệu cũ của Commander 01. Tách tiến độ theo ID, dùng storage giả trong test. Tránh xoá localStorage của người chơi. Ngôn ngữ và âm thanh là thiết lập chung.
- **Quản trị** dùng [schema](src/data/balance.ts) và [kho JSON](src/app/balance.ts) riêng theo ID. Các số dưới đây là mặc định. Khi sửa mặc định, kiểm tra dữ liệu đã nhận và các thông số không chỉnh ở cả 8 màn.
- Mỗi điểm vĩnh viễn cộng **5% sát thương gốc**. `src/data/towers.ts` có 3 cấp cơ sở. `src/data/level1.ts` thêm cấp 4 và thời gian 3/8/13/18 giây cho chiến dịch. Màn 2–8 kế thừa. Cấp 4 miễn phí, khởi đầu 3 suất mỗi trận và tối đa 8 suất kể cả đang nâng. Chỉ chọn nhánh sau khi hoàn tất.
- [Phần thưởng](src/sim/rewards.ts) cộng 1–2 suất khi trúng thưởng từ boss trước đợt cuối. Xác suất trúng ít nhất một lần là 60% nếu hạ hết các boss này. Mỗi lần hạ quái có 0,02% cơ hội nhận +1% sát thương gốc cho một loại trụ ngẫu nhiên được lưu ngay theo hồ sơ, tối đa 2 lần mỗi trận. Giữ seed cố định cho test, tạo seed mới cho trận thật.
- Logic trong `src/sim/` chạy 30 tick/giây. Dùng tick cho tiến độ và hồi chiêu. Gửi lệnh từ giao diện, đọc snapshot, dùng sự kiện cho âm thanh và hiệu ứng. Giữ Babylon và DOM ngoài mô phỏng.
- Giao diện mặc định VN. Thêm bản dịch EN trong `src/ui/english.ts`. Kiểm tra đổi qua lại, tên riêng hồ sơ và chữ dài. Giữ [phong cách hình ảnh](plan/asset-direction.md) đã chốt.

## Kiểm tra và bàn giao

```powershell
npm.cmd run typecheck
npm.cmd test -- --run --pool=threads --maxWorkers=4
npm.cmd run build
git diff --check
git status --short
```

Test chơi tự động có thể ghi lại JSON trong `plan/evidence/cp16/` và `plan/evidence/level2/`. Kiểm tra diff sau khi chạy. Khi sửa giao diện, xem trực tiếp trong trình duyệt, thử VN/EN, 1×/2×, tạm dừng, chơi lại và kích thước màn hình liên quan. Nêu rõ những gì đã kiểm tra và phần còn thiếu. Khi chỉ sửa tài liệu, đối chiếu mã nguồn, kiểm tra liên kết và diff.
