# Định hướng đồ hoạ · Chiến dịch Bình Minh

[Trở về kế hoạch](README.md) · [Quy trình thử](code-power-implementation.md)

## Hình ảnh cần giữ

- Màn chọn hồ sơ nhìn từ ghế lái tàu Bình Minh ra Sao Hỏa. [Ảnh nền buồng lái](../src/ui/cockpit-clear.png) tạo bằng OpenAI ImageGen cho dự án. Bảng hồ sơ, PLAY và tiến độ tải khớp với mặt kính nghiêng giữa hai cụm điều khiển. Dùng nền đen, nét xanh mảnh, radar bên trái và sơ đồ tàu bên phải. Ẩn radar khi màn hình hẹp. Hai thước trên kính trượt sau mũi chỉ cố định. Khi hai tàu bay ngang, hiện cảnh báo và vòng đỏ theo từng tàu.
- Khoa học viễn tưởng nhìn từ trên cao. Nền không gian nhìn về Trái Đất, bề mặt Sao Hỏa màu đất đỏ, đá như đỉnh núi, đường bê tông ghép tấm. Phobos, lõi tàu và Mặt Trăng có bối cảnh riêng.
- Lối quái vào có dấu đỏ, mục tiêu phòng thủ màu xanh. Đọc được đường mặt đất, chỗ thắt và đường bay nét đứt khi thu nhỏ. Màn 05 cần thấy rõ vị trí xe cuối và hang đang hoạt động. Màn 06 có một đường xoắn ốc trên nền Mặt Trăng. Hai luống cà chua dưới mái kính trong suốt nằm ở tâm. Giữ đường bay nét đứt từ tổ ong bên phải tới cổng xanh. Màn 07 có ba chảo ăng-ten, vòng vàng nét đứt ở cửa ra đường hầm và [cảnh kết Selene](../src/ui/selene.png) tạo bằng OpenAI ImageGen.
- Màn 08 có hai nhánh đường băng nhập ở nút vàng, ba bồn nước bạc trên nền móng 4×2 ô, tinh thể xanh và hiệu ứng bão băng. [Cảnh kết Shackleton](../src/ui/shackleton.png) tạo bằng OpenAI ImageGen cho dự án.
- Thân trụ bằng kim loại xám bạc, viền đỏ ở cấp 1–3 và chuyển sang cam ở cấp 4 trên cả 7 loại trụ. Cấp 4 bổ sung cánh giáp Gatling, giáp hai bên tháp pháo xe tăng, ốp bệ tên lửa, tinh thể băng phụ, điện cực phụ, đầu phun lửa đôi và ngàm hội tụ laser. Xe tăng thấp với hai dải xích tách mắt và bánh dẫn. Trụ băng có lõi tinh thể xanh, đầu phun dẹt và hai bình làm lạnh từ cấp 2. Quái tối hơn nền đường. Giữ tương phản cho thanh máu, giáp, vòng chọn trụ và vùng ngắm.
- Bảng điều khiển nền xanh đậm, điểm nhấn xanh ngọc. Thanh % trên mỗi trụ đang xây hoặc nâng. Khi hoàn thành cấp 4, bỏ thanh tiến độ và chọn nhánh trong bảng trụ bên trái. Không đặt dấu sao trên trụ.

Khi có thưởng từ một lần hạ quái, mảnh vàng bay từ vị trí quái về bộ đếm Siêu vũ khí (cấp 4). Mảnh xanh ghi mức tăng sát thương và biểu tượng trụ bay về thông báo thưởng. Chuyển động theo đồng hồ trận, độc lập với việc cộng và lưu thưởng.

## Sửa model và hiệu ứng

| Thành phần | Điểm vào | Kiểm tra trực quan |
| --- | --- | --- |
| Hình dáng và bề mặt | [towerView](../src/view/towerView.ts), [towerFinish](../src/view/towerFinish.ts), [tankView](../src/view/tankView.ts), [gatlingView](../src/view/gatlingView.ts) | Đọc được loại trụ khi đặt sát nhau. Kiểm tra hướng ở mọi cấp. Tháp điện hiển thị vòng tầm bắn và tia điện xanh trắng liên tục từ đỉnh tháp tới từng mục tiêu. Tiếng điện theo thời gian khóa mục tiêu, sát thương theo hồi chiêu |
| Vị trí đầu nòng | [towerLayout](../src/view/towerLayout.ts), [weaponEffects](../src/view/weaponEffects.ts) | Gatling, xe tăng và tên lửa giữ bố cục đôi từ cấp 3 sang 4. Hiệu ứng xuất phát đúng đầu nòng |
| Đạn và khói | [exhaust](../src/view/exhaust.ts), [fieldEffects](../src/view/fieldEffects.ts) | Đạn Gatling có vệt ngắn, đạn xe tăng bay thẳng, tên lửa lượn theo mục tiêu và có khói |
| Băng và lửa | [frostSpray](../src/view/frostSpray.ts), [weaponEffects](../src/view/weaponEffects.ts) | Bụi tuyết mịn trộn sương, vùng phun 75°. Lửa liền mạch. Tránh che quái hoặc thanh tiến độ |
| Quái và hướng dẫn | [creatureView](../src/view/creatureView.ts), [towerPreview](../src/view/towerPreview.ts) | Kiểm tra chuyển động, tạm dừng, đổi model trong popup, đóng mở lại và đổi màn |

Kiểm tra trên bản đồ ở kích thước chơi thực tế trước khi chốt chi tiết từ mô hình xem gần. Hình ảnh minh hoạ không quyết định phạm vi sát thương. Chẳng hạn, vòng Hạt nhân cần chiếu từ cùng tâm ô và bán kính 3 ô với mô phỏng. [Hiệu ứng nổ](../src/view/nuclearBurst.ts) gồm sóng xung kích, mây nấm và rung bản đồ theo thời gian trận đấu. Hiệu ứng trong trận (kể cả rung và ánh chớp), màn hình hồ sơ và phần Giới thiệu vũ khí luôn chạy độc lập với thiết lập giảm chuyển động của hệ điều hành.

## Tài nguyên và truy xuất nguồn

- Model Shell Bug của br-n518 có bản chạy [shellbug-refined.glb](../public/assets/creatures/shellbug-refined.glb). [Manifest](../assets/manifest.json) ghi nguồn, phiên bản, mã băm và giấy phép CC0. [Tệp nguồn](../assets/source/) và [bằng chứng giấy phép](../assets/licenses/shellbug/) dùng để đối chiếu.
- Ảnh nền và ảnh kết màn ở [src/ui](../src/ui/). Xem cách ghép ảnh trong [story](../src/ui/story.ts) và [CSS](../src/ui/hud.css).
- Khi thay tài nguyên bên ngoài, kiểm tra quyền sử dụng và lưu nguồn, giấy phép, bản chuyển đổi, đường dẫn chạy và mã băm tương ứng. Đối chiếu cả tải thành công và cách hiển thị khi thiếu tài nguyên. Các ứng viên được đề cập trong tài liệu cũ không mặc nhiên là tài nguyên đang dùng.

### Nhạc nền và cảnh báo

- Hai bản synth gốc trong `src/ui/music/` dùng nhịp 78 BPM ở hồ sơ và 112 BPM trong trận. Nút nốt nhạc dùng chung giữa hai màn hình, độc lập với loa hiệu ứng.
- `warning.wav` được tổng hợp ngoại tuyến bằng [Piper LJSpeech high](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ljspeech/high/MODEL_CARD) từ giọng nữ tiếng Anh, lọc dải tần và thêm tiếng mở sóng. Chỉ phát khi quái đầu tiên xuất hiện mỗi trận. Game không cần dịch vụ đọc giọng hay tải mô hình.
