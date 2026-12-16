> **Tư liệu v1 · Tháng 11/2026**. Xem [tài liệu hiện hành](../../backlog.md) trước khi làm việc.

# Backlog triển khai — Plan v1.0

> Baseline: [README.md, mục 0](README.md). Khóa phạm vi ngày 2026-11-11.
> Chỉ lập backlog; mọi công việc triển khai bên dưới chưa bắt đầu.
> `[ ]` chưa hoàn thành; `[x]` hoàn thành. Không đánh dấu chỉ vì đã viết mô tả.

## M0 — Khóa kế hoạch

- [x] **PL-01** Chốt baseline: 3D desktop, 5 màn/170 wave, 7 tháp/7 quái, 3 cấp, lưu giữa wave và hướng asset miễn phí.
- [x] **PL-02** Tách backlog với phụ thuộc, tiêu chí hoàn thành và cổng kiểm chứng.

## M1 — Prototype có thể chơi

### Nền tảng

- [ ] **F-01 — Khởi tạo dự án.** TypeScript, Babylon.js, Vite; lệnh phát triển, kiểm tra kiểu, kiểm thử và build. **Đạt:** scene mở được và build production thành công; chưa cần hosting.
- [ ] **F-02 — Scene/camera/input.** Mặt đất XZ, camera chéo cố định, zoom giới hạn, resize; picking theo chuột. **Phụ thuộc:** F-01. **Đạt:** không xoay camera, click HUD không lọt xuống chiến trường, chọn vị trí đúng sau resize/zoom.
- [ ] **F-03 — Mô phỏng và trạng thái trận.** Bước thời gian cố định, chuẩn bị/giao tranh/nghỉ/thắng/thua, pause, 1×/2×. **Phụ thuộc:** F-01. **Đạt:** mô phỏng không phụ thuộc FPS; pause không làm đạn, cooldown hoặc hiệu ứng gameplay tiếp tục chạy.
- [ ] **F-04 — Dữ liệu cấu hình.** Schema tháp, địch, đường đi, màn và wave; kiểm tra ID/tham chiếu/giá trị. **Phụ thuộc:** F-01. **Đạt:** cấu hình lỗi được phát hiện, số liệu không rải cứng trong logic.

### Vòng lặp cốt lõi

- [ ] **P-01 — Bản đồ thử và xây tháp.** Lưới ngoài tuyến, preview và footprint, chặn ô đã chiếm/ngoài map/đường đi. **Phụ thuộc:** F-02, F-04. **Đạt:** xây đúng trừ tiền một lần, thao tác không hợp lệ không đổi trạng thái; tháp không di chuyển.
- [ ] **P-02 — Một loại địch và wave thử.** Đi waypoint, bắt đầu wave thủ công, thưởng hạ địch, lọt tuyến giảm độ bền. **Phụ thuộc:** F-03, F-04. **Đạt:** wave chỉ kết thúc khi hết lịch spawn và hết địch; thắng/thua không kích hoạt lặp.
- [ ] **P-03 — Xe tăng mẫu và đạn pháo.** Model module riêng, tự triển khai lúc xây, tháp pháo xoay, nòng giật, đạn có thời gian bay và nổ vùng. **Phụ thuộc:** P-01, P-02. **Đạt:** một viên trúng nhiều địch trong vùng, không đánh trùng cùng địch trong một vụ nổ; xe không di chuyển. Có quy tắc rõ nếu mục tiêu chết trước khi đạn tới; xác định thời điểm được bắn sau triển khai.
- [ ] **P-04 — HUD tối thiểu tiếng Việt.** Tiền, độ bền, wave, xây/chọn tháp, bắt đầu wave, pause, tốc độ, thắng/thua/chơi lại. **Phụ thuộc:** P-01–03. **Đạt:** chơi vài wave từ đầu đến kết thúc mà không dùng công cụ debug; chơi lại không nhân đôi event/timer.

### Kiểm chứng asset và hiệu năng sớm

- [ ] **A-01 — Kiểm tra bộ nguồn miễn phí.** Tải đúng gói miễn phí, đọc giấy phép trong archive; lập manifest URL/tác giả/giấy phép/ngày tải/file đã chọn và ghi công nếu cần. **Phụ thuộc:** định hướng asset. **Đạt:** không dùng phần Pro/Source trả phí hoặc asset không rõ quyền.
- [ ] **A-02 — Một sinh vật mẫu trong engine.** Sàng lọc Ultimate Monsters trước, tìm nguồn khác nếu không đạt; kiểm tra mesh, rig, clip chạy/chết, scale/pivot và vật liệu. **Phụ thuộc:** A-01, F-02. **Đạt:** hình dáng hợp chất sinh vật bầy đàn, không cute; ghi rõ clip có/thiếu, không giả định nhãn Animated là đủ.
- [ ] **A-03 — Benchmark mẫu.** Xe tăng mẫu, sinh vật mẫu, nhiều bản sao và hiệu ứng. **Phụ thuộc:** P-03, A-02. **Đạt:** ghi cấu hình máy, độ phân giải, trình duyệt, FPS/frame time và tải thử; đặt ngân sách đồ họa có cơ sở. Mục tiêu hướng tới 60 FPS với khoảng 100 địch, không coi là đã đạt trước khi đo.

**Cổng M1:** prototype chơi được, xe tăng nổ lan đúng, animation triển khai rõ, một quái thật đạt kiểm định và có kết quả benchmark. Nếu asset không đạt thì báo thiếu, không tự dùng model rip hoặc mua đồ.

## M2 — Hệ thống gameplay hoàn chỉnh và màn 1

- [ ] **G-01 — Quy tắc chiến đấu chung.** Chốt công thức giáp/xuyên giáp, ưu tiên địch gần điểm thoát, phạm vi theo mặt phẳng, đạn mất mục tiêu, sát thương vùng và sát thương theo thời gian. **Phụ thuộc:** M1. **Đạt:** quy tắc có kiểm thử, cùng kết quả ở 1×/2× theo thời gian mô phỏng.
- [ ] **G-02 — Bộ lõi 4/4.** Gatling, xe tăng, tên lửa, xung điện; bầy nhỏ, săn đuổi, chiến thú, giáp nặng. **Phụ thuộc:** G-01. **Đạt:** khác vai trò, xung điện không cộng dồn làm chậm vô hạn. Đây là bước phát triển, không giảm phạm vi cuối 7/7.
- [ ] **G-03 — Đủ 7 tháp.** Thêm Railgun xuyên hàng, phun lửa hình nón/đốt, laser tăng lực khi giữ mục tiêu. **Phụ thuộc:** G-02. **Đạt:** có quy tắc xuyên, tích lực/reset và làm mới đốt; tên lửa/Railgun/laser không chỉ khác hình ảnh.
- [ ] **G-04 — Đủ 7 quái.** Thêm tái sinh, kháng điện, phân bào. **Phụ thuộc:** G-02. **Đạt:** kháng điện không miễn mọi sát thương điện; phân bào một thế hệ, con dùng lại bầy nhỏ. Kiểm thử thưởng tiền, lọt tuyến và điều kiện hết wave khi còn con sinh ra.
- [ ] **G-05 — Kinh tế và nâng cấp.** 3 cấp/tháp, bán hoàn một phần, thông tin trước khi xác nhận, cập nhật hình dáng. **Phụ thuộc:** G-03. **Đạt:** 7 tháp có đủ cấu hình 3 cấp; không mua âm tiền/nâng vượt cấp/bán hai lần; giá và tỷ lệ hoàn tiền là dữ liệu cân bằng.
- [ ] **G-06 — Lịch giới thiệu đơn vị.** Phân bố tháp/quái qua 5 màn, hiển thị điều kiện mở. **Phụ thuộc:** G-03–04. **Đạt:** không dồn cả bộ vào đầu màn 1; phân biệt mở màn với quyền dùng tháp và checkpoint chứa thông tin cần thiết.
- [ ] **L-01 — Màn 1 đủ 30 wave.** Bố cục tiền đồn khai khoáng, nhịp địch và kinh tế hoàn chỉnh. **Phụ thuộc:** G-01–06. **Đạt:** thắng được bằng nhiều bố trí, báo trước thành phần wave, đo thời lượng thực tế so với mục tiêu 20–30 phút 1×.

**Cổng M2:** hệ thống đủ 7/7 và 3 cấp; màn 1 hoàn thành từ đầu đến cuối, không có một tháp giải quyết mọi tình huống.

## M3 — Tiến độ, lưu trận và đủ 5 màn

- [ ] **S-01 — Checkpoint một ô.** Lưu sau wave đã hoàn thành khi không còn địch/đạn, gồm màn/wave tiếp theo/tiền/độ bền/tháp/cấp và trạng thái cần thiết. **Phụ thuộc:** G-05–06, L-01. **Đạt:** tải lại tái tạo đúng trận; có version, validation, xử lý dữ liệu lỗi hoặc lưu thất bại mà không làm kẹt game.
- [ ] **S-02 — Menu và tiến độ.** Mở màn tuần tự, chơi lại, tiếp tục, cảnh báo ghi đè trận khác; reset tiền/tháp ở màn mới. **Phụ thuộc:** S-01. **Đạt:** lưu kết quả và màn mở không bị mất khi ghi checkpoint; thắng/thua và chọn chơi lại có quy tắc xử lý checkpoint rõ, không tiếp tục trận đã kết thúc.
- [ ] **L-02 — Màn 2, 32 wave.** Bố cục khác, thử độ phủ với địch nhanh/đông. **Phụ thuộc:** L-01, G-06. **Đạt:** cấu hình hợp lệ, có playthrough hoàn chỉnh và số đo thời lượng.
- [ ] **L-03 — Màn 3, 34 wave.** Nhấn mạnh chống giáp/phối hợp kiểm soát. **Phụ thuộc:** L-02. **Đạt:** không chỉ nhân máu từ màn trước; playthrough hoàn chỉnh.
- [ ] **L-04 — Màn 4, 36 wave.** Đội hình hỗn hợp và vùng xây có đánh đổi. **Phụ thuộc:** L-03. **Đạt:** nhiều phương án phòng thủ khả thi, playthrough hoàn chỉnh.
- [ ] **L-05 — Màn 5, 38 wave.** Thử thách tổng hợp cuối. **Phụ thuộc:** L-04. **Đạt:** playthrough hoàn chỉnh, không bắt buộc boss/cơ chế ngoài phạm vi.
- [ ] **L-06 — Kiểm tra campaign.** **Phụ thuộc:** S-02, L-02–05. **Đạt:** đúng 30/32/34/36/38 = 170 wave; mở màn, reset tài nguyên và tiếp tục hoạt động xuyên cả 5 màn.

## M4 — Asset hoàn chỉnh, polish và bản thử

- [ ] **A-04 — Hoàn thiện 7 model tháp.** Cùng ngôn ngữ thiết kế, nhận diện tốt ở camera thật, nâng cấp thể hiện trực quan. **Phụ thuộc:** A-03, G-03, G-05. **Đạt:** xe tăng có animation triển khai; các tháp có pivot/điểm phát đạn đúng, không sao chép model StarCraft.
- [ ] **A-05 — Hoàn thiện 7 tạo hình quái.** Duyệt nguồn/animation và dấu hiệu riêng cho các loại đặc biệt. **Phụ thuộc:** A-03, G-04. **Đạt:** không chỉ đổi màu để phân biệt, đủ animation cần thiết, manifest và giấy phép đầy đủ.
- [ ] **V-01 — Bối cảnh và hiệu ứng.** Asset công nghiệp/đá, vệt đạn, nổ, điện, lửa, laser; giới hạn che khuất và hiệu ứng đồng thời. **Phụ thuộc:** A-04–05, L-06. **Đạt:** đường đi và mục tiêu rõ, không rò tài nguyên sau chơi lại.
- [ ] **V-02 — Âm thanh.** Nguồn miễn phí hợp lệ, tiếng bắn/nổ khác nhau, giới hạn âm đồng thời, volume/mute được lưu. **Phụ thuộc:** G-03, S-01. **Đạt:** âm thanh khởi động sau tương tác người dùng, không lỗi do autoplay, không quá tải khi nhiều tháp bắn.
- [ ] **U-01 — HUD/menu hoàn chỉnh.** Tiếng Việt, thông tin giá/nâng cấp/tầm bắn/địch, trạng thái mở tháp/màn, cảnh báo lưu cục bộ. **Phụ thuộc:** S-02, G-05–06. **Đạt:** co giãn cửa sổ không che nút quan trọng, click UI không đặt nhầm tháp.
- [ ] **Q-01 — Kiểm thử tự động.** Tiền, giáp/sát thương, làm chậm/đốt/laser, phân bào, wave, nâng cấp, checkpoint, thắng/thua. **Phụ thuộc:** xây dần từ M1, hoàn tất sau L-06. **Đạt:** test và kiểm tra kiểu/build chạy thành công; dữ liệu đủ 5 màn được validation.
- [ ] **Q-02 — Chơi thử và hiệu năng.** Chrome/Edge trước, Firefox trước phát hành; 1×/2×, pause, resize, tải lại, chơi nhiều trận, dữ liệu lưu lỗi. **Phụ thuộc:** V-01–02, U-01, Q-01. **Đạt:** ghi kết quả trên cấu hình đã chọn; không có lỗi chặn tiến trình/kinh tế đã biết; tối ưu theo số đo.
- [ ] **R-01 — Đóng gói bản thử.** Hướng dẫn chạy/build, giấy phép/credits, giới hạn và lỗi còn biết. **Phụ thuộc:** Q-02. **Đạt:** build tĩnh chạy được. Chỉ triển khai công khai khi đã thống nhất hosting và được phép, không tự tạo tài khoản hay chi phí.

## Thứ tự bắt đầu khi được yêu cầu triển khai

1. F-01 → F-02/F-03/F-04.
2. P-01/P-02 → P-03 → P-04.
3. A-01 → A-02 → A-03 trước khi sản xuất asset hàng loạt.
4. Qua cổng M1 mới mở rộng hệ thống và nội dung theo M2–M4.

Các nhánh độc lập có thể thực hiện xen kẽ; không bỏ qua cổng chất lượng vì muốn đủ số màn sớm. Chưa ước lượng ngày công khi chưa kiểm chứng asset và hiệu năng.
