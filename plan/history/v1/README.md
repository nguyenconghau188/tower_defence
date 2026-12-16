> **Tư liệu v1 · Tháng 11/2026**. Xem [tài liệu hiện hành](../../README.md) trước khi làm việc.

# Kế hoạch game Tower Defence trên trình duyệt

> Trạng thái: **Plan v1.0 — đã duyệt và khóa phạm vi ngày 2026-11-11.**
> Ngày tạo: 2026-11-11.
> Phạm vi thao tác hiện tại: hoàn thiện tài liệu, chưa triển khai code game hoặc tải asset.
>
> Bắt đầu đọc tại mục 0. Những từ “đề xuất/chưa chốt” ở phần thiết kế chi tiết chỉ còn áp dụng cho các chi tiết chưa được quyết định tại mục 0; mục 0 là nguồn quyết định ưu tiên của v1.0.

## 0. Baseline v1.0 đã duyệt

### Tài liệu

- [Backlog triển khai](backlog.md): thứ tự công việc, phụ thuộc và tiêu chí hoàn thành.
- [Định hướng asset](asset-direction.md): lựa chọn nguồn miễn phí và kiểm định model.

### Phạm vi khóa

- Game tower defence 3D cách điệu, desktop web trước; TypeScript + Babylon.js + Vite, chưa cần backend.
- Camera góc chéo cố định, zoom giới hạn, không xoay. Ưu tiên bản đồ vừa khung hình; thử chiếu trực giao trước, chưa làm kéo bản đồ.
- Tuyến địch cố định, xây trên lưới ngoài đường đi. Tất cả tháp đứng cố định; không chặn tuyến hoặc điều khiển quân.
- 5 màn, bố cục riêng: **30/32/34/36/38 wave**, tổng **170**. Mục tiêu 20–30 phút/màn ở 1×, có 2×; cần đo và cân bằng.
- **7 tháp × 3 cấp tuyến tính:** Gatling, xe tăng công thành, tên lửa xuyên giáp, xung điện làm chậm, Railgun xuyên hàng, phun lửa, laser hội tụ.
- **7 loại quái mặt đất:** bầy nhỏ, săn đuổi nhanh, chiến thú, cự thú bọc giáp, tái sinh, kháng điện, phân bào. Không thêm quái bay/tàng hình/phá tháp. Con phân bào dùng lại bầy nhỏ, không tính loại thứ 8.
- Xe tăng thay vị trí pháo công thành trong bộ 7: tầm xa, một viên pháo nổ lan nhiều địch. Tự triển khai/biến hình khi xây xong; không có điều khiển di chuyển hay nút đổi chế độ chiến đấu.
- Giới thiệu tháp/quái dần theo tiến trình; lịch cụ thể là công việc thiết kế, không cần mở toàn bộ ngay đầu màn 1.
- Thắng màn trước mở màn sau, cho chơi lại màn cũ; tiền/tháp reset khi bắt đầu màn mới.
- Một ô checkpoint tự lưu giữa các wave sau khi giao tranh kết thúc. Cảnh báo trước khi bắt đầu trận khác ghi đè; không yêu cầu lưu giữa giao tranh hoặc đồng bộ thiết bị.
- Bối cảnh tiền đồn khai khoáng trên hành tinh hoang, công nghiệp xen địa hình đá. Thủ mang tinh thần Terran, địch sinh học bầy đàn mang tinh thần Zerg; tên và tạo hình riêng, không dùng asset rip từ StarCraft.
- Chỉ dùng asset miễn phí có quyền sử dụng phù hợp; người triển khai được tự chọn. Nguồn ứng viên không đồng nghĩa model đã đạt kiểm định.
- Giao diện tiếng Việt trước. Màn 1 dễ tiếp cận, tăng yêu cầu phối hợp về sau; tránh ép một cách xây duy nhất.

### Chi tiết còn mở, không chặn prototype

- Tên game, hosting, model/file và animation cụ thể, âm thanh/nhạc.
- Giá, sát thương, giáp, tầm bắn, thời gian triển khai, thông số hiệu ứng và công thức cân bằng cuối.
- Cấu hình benchmark chuẩn, ngân sách đồ họa, bố cục từng màn và lịch giới thiệu đơn vị.
- Mức máu/me: prototype tiết chế, chưa bổ sung gore chi tiết.

### Quy tắc thay đổi

- Khóa phạm vi không có nghĩa khóa chỉ số: được chỉnh cân bằng trong các vai trò đã duyệt.
- Đổi số màn/wave, số loại đơn vị, nền tảng ưu tiên, cơ chế chính hoặc phát sinh chi phí phải xin xác nhận và ghi phiên bản mới.
- Prototype ngắn là bước kiểm chứng, không phải giảm phạm vi cuối. Chưa ấn định lịch hoàn thành trước khi benchmark và kiểm chứng asset.

## 1. Những gì đã xác nhận

- Game tower defence, lấy cảm hứng từ Defense Zone.
- Chơi trực tiếp trên trình duyệt web.
- Hình ảnh 3D cách điệu, camera góc chéo cố định.
- Ưu tiên máy tính, thao tác bằng chuột và bàn phím; mobile không phải mục tiêu ban đầu.
- Xây tháp trên lưới tại vùng đất hợp lệ ngoài đường đi; không chặn hoặc thay đổi tuyến địch.
- Quân sự tương lai vừa phải: Gatling, pháo, tên lửa, EMP. Hướng địch cơ giới ban đầu được thay bằng sinh vật ngoài hành tinh ở v0.4.
- Phạm vi hiện tại gồm 5 màn, số wave lần lượt là 30, 32, 34, 36 và 38.
- Quy mô bộ đơn vị: 7 loại tháp và 7 loại quái; phân vai dưới đây là đề xuất, chưa chốt chỉ số hay model cụ thể.
- Trong 7 tháp có xe tăng phòng thủ mang tinh thần pháo tăng công thành Terran: bắn tầm xa, dùng model/tên riêng, không dùng trực tiếp Siege Tank của StarCraft.
- Đã chốt bổ sung: xe tăng bắn một viên pháo nổ lan trúng nhiều địch; model có cơ cấu biến hình/triển khai gợi cảm giác Siege Tank. Toàn bộ 7 loại tháp đặt cố định, không di chuyển.
- Mục tiêu 20–30 phút/màn ở 1×, có 2×; cần kiểm chứng bằng chơi thử.
- Thắng màn trước mở màn sau, được chơi lại màn cũ; tiền và tháp reset khi bắt đầu màn mới.
- Lưu/tiếp tục trận ở khoảng nghỉ giữa các wave, không yêu cầu lưu giữa giao tranh.
- Bên thủ mang tinh thần quân sự công nghiệp sci-fi kiểu Terran; bên địch mang tinh thần sinh vật bầy đàn kiểu Zerg. Thiết kế và asset riêng, không mặc định sử dụng tài sản StarCraft.
- Chủ đề vũ khí hiện đại, pha công nghệ quân sự sci-fi theo tinh thần StarCraft 1.
- Kế hoạch được lưu trong thư mục `plan/`.
- Những lựa chọn chưa rõ cần trao đổi và xác nhận, không tự xem là yêu cầu đã chốt.

## 2. Định hướng đề xuất

**Ý tưởng cốt lõi:** người chơi bảo vệ một căn cứ trước các đoàn quân cơ giới bằng cách bố trí ụ súng, nâng cấp hỏa lực và phối hợp các loại vũ khí có vai trò khác nhau.

- Góc nhìn đã chốt: thế giới 3D cách điệu, camera nhìn chéo từ trên xuống với góc/hướng cố định; không xoay camera tự do.
- Camera đề xuất bổ sung: cho zoom có giới hạn; khả năng zoom, kéo bản đồ và kiểu chiếu trực giao hay phối cảnh cần xác nhận qua prototype.
- Nhịp chơi: thiên về chọn vị trí và phối hợp vũ khí, không đòi hỏi thao tác liên tục như RTS.
- Đường đi: tuyến cố định; người chơi không dùng tháp để chặn hoặc thay đổi đường đi.
- Xây dựng đã chốt: đặt tháp trên lưới ở vùng hợp lệ ngoài đường đi, không giới hạn vào các bệ định sẵn.
- Điểm hấp dẫn: súng xoay nòng, pháo giật lùi, tên lửa bám mục tiêu, vệt đạn và các đợt nổ có lực nhưng không che khuất chiến trường.
- Phong cách: quân sự công nghiệp, thép tối màu, đất đá, đèn tín hiệu và hiệu ứng năng lượng tiết chế; tránh neon quá nhiều hoặc phong cách hoạt hình dễ thương.

### Nguyên tắc về nguồn cảm hứng

Mượn cảm giác chiến đấu và cách phân vai vũ khí, không sao chép tên đơn vị, hình dáng nhận diện, âm thanh, model, texture, bản đồ hoặc cốt truyện của Defense Zone hay StarCraft. Ưu tiên thiết kế riêng và tài nguyên có giấy phép sử dụng phù hợp.

## 3. Vòng lặp gameplay

1. Quan sát địa hình, tuyến địch và thông tin đợt tấn công tiếp theo.
2. Dùng tiền ban đầu để xây tháp ở vị trí hợp lệ.
3. Chủ động bắt đầu đợt; tháp tự chọn và tấn công mục tiêu.
4. Nhận tiền khi hạ địch, xử lý những loại địch mà đội hình hiện tại còn yếu.
5. Xây thêm, nâng cấp hoặc bán tháp; có thể thực hiện trong giao tranh.
6. Vượt qua toàn bộ các đợt để thắng; thua khi độ bền căn cứ về 0.

**Điều khiển đề xuất:** chuột là chính; chọn tháp, xem tầm bắn, đặt tháp, nâng cấp, bán, tạm dừng, đổi tốc độ 1×/2×. Phím tắt bổ sung sau khi thao tác chuột ổn định.

## 4. Phạm vi MVP đề xuất

Mục tiêu bản chơi ban đầu là **5 màn**, tổng cộng **170 wave**. Để kiểm chứng gameplay trước khi nhân rộng nội dung, vẫn làm prototype ngắn rồi hoàn thiện màn 1 trước; đây là các bước phát triển, không thay đổi phạm vi 5 màn đã chốt.

| Hạng mục | Phạm vi ban đầu |
| --- | --- |
| Chế độ | Chơi đơn, 5 màn phòng thủ |
| Nền tảng | Trình duyệt desktop, chuột và bàn phím |
| Hình ảnh/camera | 3D cách điệu, camera góc chéo cố định — đã chốt |
| Bản đồ | 5 màn; đề xuất mỗi màn có bố cục đường đi/vùng xây riêng, chưa chốt bối cảnh |
| Thời lượng | Mục tiêu 20–30 phút/màn ở 1×, có 2×; đo lại qua chơi thử |
| Đợt địch | Màn 1: 30; màn 2: 32; màn 3: 34; màn 4: 36; màn 5: 38 |
| Tháp | 7 loại; đề xuất mỗi loại 3 cấp tuyến tính |
| Địch | 7 loại; đề xuất đều là sinh vật mặt đất, phân biệt bằng hình dáng, chuyển động và vai trò |
| Kinh tế | Tiền xây/nâng cấp, thưởng hạ địch, bán hoàn một phần |
| Căn cứ | Độ bền; địch lọt tuyến gây sát thương theo loại |
| Giao diện | Menu cơ bản, HUD, bảng tháp, thông tin đợt, thắng/thua, chơi lại |
| Âm thanh | Tiếng bắn/nổ cơ bản, điều chỉnh âm lượng và tắt tiếng |
| Lưu trữ | Lưu cài đặt, kết quả, màn đã mở và checkpoint giữa các wave trên máy |

### Cấu trúc 5 màn — số wave đã chốt

| Màn | Số wave | Vai trò thiết kế đề xuất |
| --- | --- | --- |
| 1 | 30 | Giới thiệu vai trò các tháp, từ địch đơn loại đến phối hợp cơ bản |
| 2 | 32 | Thử thách độ phủ hỏa lực với địch nhanh và nhóm đông |
| 3 | 34 | Tăng yêu cầu chống giáp và phối hợp làm chậm |
| 4 | 36 | Phối hợp đội hình địch, giảm các vị trí xây có lợi toàn diện |
| 5 | 38 | Tổng hợp các bài toán đã học, là thử thách cuối của phạm vi hiện tại |

- Công thức số wave: `30 + 2 × (số màn − 1)` cho 5 màn hiện tại.
- Chỉ số lượng wave và số màn đã được chốt; vai trò từng màn ở bảng trên là đề xuất.
- Độ khó không chỉ tăng bằng số wave hoặc máu: phối hợp thành phần địch, khoảng cách xuất hiện, kinh tế và bố cục tuyến.
- Trong mỗi màn, đề xuất chia wave thành các cụm nhỏ có nhịp nhẹ–nặng và đợt cao trào; không mặc định mọi wave kéo dài như nhau.
- Wave cuối có thể dùng đội hình sinh vật mạnh; chưa cần boss có cơ chế riêng.
- Đã chốt: tiền và tháp bắt đầu lại ở mỗi màn; thắng màn trước mở màn sau, cho chơi lại màn đã mở.
- Đã chốt: mục tiêu 20–30 phút ở 1×, có 2×; lưu checkpoint giữa wave để tiếp tục sau khi đóng trình duyệt.

### Những thứ chưa làm trong MVP

- Multiplayer, tài khoản, backend, bảng xếp hạng trực tuyến.
- Mở rộng vượt 5 màn, cốt truyện campaign phức tạp, cây nghiên cứu lâu dài hoặc cửa hàng.
- Điều khiển binh lính, xây căn cứ kiểu RTS, khai thác tài nguyên.
- Địch tự tìm đường quanh tháp, địa hình phá hủy được.
- Không quân, kỹ năng chủ động và boss có cơ chế riêng phức tạp.
- Hỗ trợ cảm ứng điện thoại đầy đủ; để sau giai đoạn desktop.
- Camera xoay tự do, đồ họa chân thực, mô phỏng vật lý xe và địa hình nhiều tầng phức tạp.

## 5. Bộ vũ khí đề xuất

Tên dưới đây là tên làm việc, có thể thay đổi.

| Tháp | Vai trò | Điểm mạnh | Điểm yếu |
| --- | --- | --- | --- |
| Gatling | Hỏa lực liên thanh | Rẻ, bắn nhanh, xử lý địch nhẹ | Hiệu quả thấp trước giáp nặng |
| Xe tăng công thành | Pháo tầm xa, đa mục tiêu | Phá đội hình địch tụ tập từ xa | Đề xuất bắn chậm, đạn có thời gian bay và có cự ly tối thiểu |
| Bệ tên lửa xuyên giáp | Diệt mục tiêu nặng | Sát thương đơn mục tiêu cao | Giá cao, dễ lãng phí vào địch yếu |
| Tháp xung điện | Hỗ trợ kiểm soát | Làm chậm trong thời gian ngắn | Sát thương thấp, không tự gánh tuyến |
| Pháo điện từ Railgun | Bắn xuyên hàng | Đạn xuyên nhiều địch trên một đường thẳng | Nhịp bắn chậm, phụ thuộc góc đặt để tận dụng xuyên hàng |
| Tháp phun lửa | Khống chế vùng gần | Đốt nhóm địch trong hình nón, sát thương theo thời gian | Tầm ngắn, kém hiệu quả trước giáp dày |
| Tháp laser hội tụ | Diệt mục tiêu bền bỉ | Sát thương tăng khi duy trì trên cùng mục tiêu | Cần thời gian tích lực, mất lợi thế khi đổi mục tiêu |

Quy mô 7 loại đã chốt; danh sách/phân vai là đề xuất để tránh trùng chức năng. Đề xuất đổi tên EMP thành tháp xung điện khi đánh sinh vật. Railgun tập trung xuyên hàng, tên lửa tập trung phá giáp đơn mục tiêu, laser tập trung duy trì trên mục tiêu nhiều máu; không biến cả ba thành cùng một tháp chỉ khác hiệu ứng.

### Xe tăng công thành — yêu cầu bổ sung

- Tính trong tổng 7 tháp, thay vị trí pháo công thành, không tự tăng lên 8 loại.
- Đã chốt: hình dáng xe tăng quân sự sci-fi gợi tinh thần Siege Tank, có cơ cấu biến hình/triển khai, bắn tầm xa. Dùng thiết kế riêng thay vì sao chép model gốc.
- Đã chốt: toàn bộ bộ tháp không di chuyển, bao gồm xe tăng. Biến hình không đồng nghĩa với có chế độ lái xe.
- Đã chốt đa mục tiêu bằng một viên pháo nổ vùng: chọn một mục tiêu chính, vụ nổ gây sát thương cho nhiều địch trong bán kính; không bắn nhiều mục tiêu độc lập cùng lúc.
- Đề xuất triển khai animation một lần khi xây: thân hạ thấp, giáp/chân chống mở ra, cụm pháo nâng/duỗi vào vị trí rồi sẵn sàng chiến đấu. Khi bắn, đầu pháo xoay và nòng giật; không thêm nút chuyển hai chế độ chiến đấu nếu chưa duyệt.
- Animation biến hình cần các bộ phận model tách riêng và có điểm xoay hợp lý; giữ phần chiếm ô không đổi, không để animation làm thay đổi đường đi. Thời gian triển khai và thời điểm được phép bắn chưa chốt.
- Vai trò: tầm bắn thuộc nhóm xa nhất, sát thương vùng lớn, đổi lại tốc độ bắn chậm và vùng mù gần nếu được duyệt. Bán kính nổ, giới hạn số mục tiêu và sát thương theo khoảng cách chưa chốt.

### Nguyên tắc nâng cấp và chiến đấu

- Mỗi tháp có cấp 1–3; nâng cấp cải thiện vai trò sẵn có, chưa tách nhánh.
- Mặc định ưu tiên địch gần điểm thoát nhất trong tầm bắn.
- MVP dùng cơ chế giáp đơn giản: giáp giảm sát thương theo tỷ lệ; từng vũ khí có hệ số xuyên giáp cấu hình được. Chốt công thức cụ thể khi làm prototype.
- Hiệu ứng làm chậm không cộng dồn vô hạn: chỉ lấy mức mạnh nhất và làm mới thời gian.
- Pháo gây nổ ở vị trí va chạm; tên lửa bám mục tiêu. Cần quy tắc rõ cho đạn khi mục tiêu đã chết.
- Hiển thị tầm bắn, sát thương, tốc độ bắn, giá nâng cấp và tiền bán trước khi người chơi xác nhận.
- Chưa chốt số sát thương, giá tiền hoặc phần trăm hoàn tiền; cần cân bằng bằng chơi thử, không coi số nháp là thiết kế cuối.

## 6. Các loại địch đề xuất

| Địch | Đặc điểm | Mục đích thiết kế |
| --- | --- | --- |
| Sinh vật săn đuổi | Nhanh, ít máu, giáp nhẹ | Kiểm tra độ phủ tầm bắn |
| Chiến thú | Tốc độ vừa, máu và giáp vừa | Tạo nền cho các đợt thông thường |
| Cự thú bọc giáp | Chậm, nhiều máu, vỏ dày | Buộc đầu tư vũ khí xuyên giáp |
| Bầy ký sinh | Nhỏ, yếu, xuất hiện đông | Tạo đất diễn cho sát thương vùng |
| Sinh vật tái sinh | Máu vừa, hồi máu sau một khoảng không nhận sát thương | Khuyến khích độ phủ hỏa lực liên tục, không bắt buộc một tháp khắc chế duy nhất |
| Sinh vật kháng điện | Giáp nhẹ/vừa, giảm tác dụng làm chậm từ xung điện | Tránh chiến thuật chỉ dựa vào khóa chậm; vẫn nhận sát thương điện |
| Sinh vật phân bào | Khi chết sinh một nhóm con yếu, chỉ phân bào một thế hệ | Thử khả năng xử lý địch đông phía sau tuyến hỏa lực |

Quy mô 7 loại đã chốt; tên, cơ chế và ngoại hình cụ thể là đề xuất. Sinh vật con của loại phân bào dùng lại model bầy ký sinh, không tính là loại thứ 8. Cần quy định rõ phần thưởng và sát thương lọt tuyến của con sinh ra để tránh farm tiền hoặc tăng độ khó ngoài ý muốn. Chưa thêm quái bay, tàng hình hoặc địch tấn công phá tháp. Với địch sinh học, đề xuất giải thích EMP là xung điện làm rối hệ thần kinh hoặc đổi tên thành tháp xung điện; cần duyệt.

Các đợt nên luân phiên địch nhanh, địch đông và địch nặng, sau đó phối hợp; không chỉ tăng máu qua từng đợt. Báo trước thành phần đợt để người chơi có cơ sở lựa chọn.

## 7. Bản đồ và khả năng đọc tình huống

- Màn đầu đặt ở một khu tiền đồn công nghiệp hoặc sa mạc; bối cảnh cụ thể cần xác nhận.
- Có điểm xuất phát và điểm thoát rõ, đường đi đủ nổi bật trên nền.
- Khúc cua cho phép một số vị trí bắn được nhiều đoạn đường, nhưng không có một vị trí tốt nhất cho mọi tháp.
- Ô xây hợp lệ, ô bị chiếm và ô cấm xây có phản hồi trực quan khi đặt tháp.
- Dùng lưới logic để kiểm tra đặt tháp; không bắt buộc luôn hiện lưới trên màn hình.
- Ưu tiên nhìn rõ địch, hướng nòng súng và đường đạn hơn số lượng hiệu ứng.

## 8. Hướng mỹ thuật và âm thanh

**Đã chốt:** 3D cách điệu, camera góc chéo cố định, ưu tiên cảm giác quân sự và khả năng đọc giao tranh thay vì độ chân thực.

**Hướng triển khai đề xuất:** model ít đến vừa chi tiết, hình khối rõ, vật liệu đơn giản và bảng màu thống nhất; không đồng nghĩa với phong cách hoạt hình dễ thương.

- Tháp có chân đế cố định và nòng xoay độc lập.
- Tháp ưu tiên animation cơ khí: xoay đầu tháp, quay cụm nòng, giật nòng. Phe sinh vật cần animation di chuyển và chết, có thể dùng animation xương từ bộ asset phù hợp.
- Model hoàn chỉnh ưu tiên định dạng glTF/GLB; prototype dùng hình khối 3D đơn giản.
- Ánh sáng đơn giản, bóng đổ có giới hạn; tránh quá nhiều đèn động và hiệu ứng hậu kỳ nặng. Duyệt một tháp mẫu trước khi làm cả bộ.
- Silhouette khác nhau để nhận ra từng loại ở kích thước nhỏ.
- Nâng cấp có thay đổi hình ảnh, không chỉ thay chỉ số.
- Đạn thường, đạn pháo, tên lửa và EMP có màu/nhịp hiệu ứng khác nhau.
- Âm thanh phân biệt được từng vũ khí; giới hạn số tiếng phát đồng thời để tránh ồn.
- Giai đoạn prototype dùng hình khối và âm thanh tạm. Chỉ đầu tư asset hoàn chỉnh khi gameplay được duyệt.
- Theo dõi nguồn và giấy phép asset ngay khi đưa vào dự án.

### Hướng model hai phe

- **Bên thủ:** giáp tấm dày, kết cấu công nghiệp, chân đế nặng, cụm nòng/pháo/tên lửa rõ. Lấy cảm giác quân sự kiểu Terran nhưng tạo hình, huy hiệu và bảng màu riêng.
- **Bên địch:** sinh học ngoài hành tinh, vỏ giáp và cảm giác bầy đàn kiểu Zerg; không sao chép silhouette của đơn vị cụ thể.
- Không lấy model rip từ StarCraft hoặc coi model fan-made là mặc nhiên được phép dùng. Asset cần giấy phép phù hợp; muốn dùng tài sản chính thức phải kiểm tra quyền sử dụng riêng.
- Đề xuất kết hợp tháp dựng từ module riêng với một bộ sinh vật được cấp phép, cùng phong cách và có animation sẵn. Chưa mua hoặc tải asset ở bước lên kế hoạch.
- Thử 1 tháp và 1 sinh vật trong engine trước khi làm cả bộ: kiểm tra tỷ lệ, hình dáng ở camera thật, vật liệu, animation và hiệu năng.
- Tháp tách chân đế/đầu xoay/nòng, có điểm phát đạn. Sinh vật ưu tiên idle, chạy, chết; chưa cần animation tấn công nếu chỉ chạy đến điểm thoát.
- Hướng sinh vật tăng công rig/animation so với xe; ưu tiên model có animation sẵn thay vì tự làm toàn bộ ngay.
- Chuẩn hóa GLB/glTF, tỷ lệ, trục hướng và pivot. Đặt ngân sách mesh/material/texture sau benchmark mẫu; ghi nguồn, tác giả, giấy phép và yêu cầu ghi công.

## 9. Hướng kỹ thuật đề xuất — chưa chốt

### Công nghệ

- **TypeScript + Babylon.js + Vite** (đề xuất, chưa chốt): phù hợp game 3D trên web, có camera, ánh sáng, tải model, picking và hiệu ứng; thay đề xuất Phaser 2D ở v0.1.
- Ưu tiên WebGL 2 cho khả năng tương thích; chưa yêu cầu WebGPU. Kiểm tra hỗ trợ và thông báo rõ nếu trình duyệt không đáp ứng.
- HUD đề xuất dùng HTML/CSS phủ trên canvas; dùng picking/raycast để chọn tháp và vị trí xây, tránh thao tác HUD đồng thời kích hoạt chiến trường. Chưa cần React cho MVP.
- Gameplay vẫn mô phỏng trên mặt phẳng XZ; độ cao chủ yếu phục vụ hình ảnh. Địch đi theo waypoint, chưa cần physics engine hoặc navmesh.
- Triển khai dưới dạng website tĩnh; không cần máy chủ gameplay.
- Lưu cài đặt/kết quả bằng `localStorage`, có phiên bản dữ liệu để hỗ trợ thay đổi sau này.
- Lưu checkpoint giữa wave: mã màn, wave tiếp theo, tiền, độ bền căn cứ, vị trí/loại/cấp tháp và tiến độ cần thiết; chỉ ghi ở trạng thái không còn địch/đạn hoạt động.
- Kiểm tra phiên bản và tính hợp lệ khi tải checkpoint; dữ liệu lỗi không được làm game kẹt. Lưu cục bộ không đồng bộ thiết bị và có thể mất khi xóa dữ liệu trình duyệt.
- Dữ liệu 5 màn và 170 wave tách khỏi code; dùng mẫu cấu hình để hỗ trợ soạn wave nhưng vẫn cho phép chỉnh riêng từng wave. Kiểm tra số wave, tham chiếu loại địch và giá trị cấu hình tự động.

### Nguyên tắc tổ chức

- Tách dữ liệu tháp, địch, wave và bản đồ khỏi phần xử lý gameplay để chỉnh cân bằng dễ dàng.
- Tách trạng thái mô phỏng khỏi hiệu ứng hình ảnh ở mức đủ kiểm thử; không xây framework tổng quát quá sớm.
- Hệ thống chính: đặt tháp, di chuyển địch, chọn mục tiêu, đạn/sát thương, wave, kinh tế, nâng cấp và điều kiện kết thúc.
- Sử dụng bước mô phỏng cố định; tạm dừng và tăng tốc phải tác động nhất quán đến toàn bộ gameplay.
- Bổ sung kiểm thử tự động cho tính tiền, nâng cấp, sát thương/giáp, làm chậm, diễn tiến wave và thắng/thua.
- Chỉ tối ưu bằng pooling hoặc phân vùng tìm mục tiêu khi số đo cho thấy cần thiết.
- Tái sử dụng mesh/material, cân nhắc instancing cho vật thể lặp lại; giới hạn bóng đổ và particle theo kết quả đo. Giải phóng tài nguyên 3D khi chơi lại hoặc đổi scene.

### Mục tiêu chất lượng dự kiến

- Chơi ổn định ở 60 FPS trên desktop mục tiêu với khoảng 100 địch cùng các tháp/hiệu ứng đi kèm; đây là mục tiêu cần benchmark, không phải cam kết khi chưa có cấu hình máy chuẩn.
- Ưu tiên kiểm tra Chrome và Edge; kiểm tra Firefox trước khi phát hành bản thử.
- Giao diện co giãn theo cửa sổ, giữ tỷ lệ chiến trường; chưa cam kết chơi tốt trên màn hình điện thoại.
- Không yêu cầu cài đặt, không cần đăng nhập.

## 10. Lộ trình theo cột mốc

Chưa ước lượng ngày hoàn thành trước khi chốt phạm vi và thử nghiệm kỹ thuật.

### M0 — Chốt hướng thiết kế

- Chốt các câu hỏi quan trọng ở mục 12.
- Thống nhất phong cách bằng mô tả và tài liệu tham khảo; chưa cần tạo asset ngay.
- Chốt bộ công nghệ, thiết kế mẫu hai phe và chi tiết checkpoint giữa wave.
- **Đầu ra:** kế hoạch được duyệt và danh sách việc theo thứ tự ưu tiên.

### M1 — Prototype vòng lặp cốt lõi

- Một bản đồ hình khối 3D, một loại tháp, một loại địch; camera góc chéo cố định.
- Kiểm chứng chọn/đặt tháp bằng chuột, độ rõ của góc nhìn và hiệu năng trình duyệt trước khi đầu tư model hoàn chỉnh.
- Đặt tháp, địch đi theo tuyến, tự bắn, nhận tiền, mất độ bền căn cứ.
- Có bắt đầu đợt, tạm dừng và chơi lại.
- Chỉ dùng vài wave thử để kiểm chứng kỹ thuật; đây không phải số wave của màn 1 khi hoàn thiện.
- **Tiêu chí qua:** chơi được từ đầu đến thắng/thua; cảm giác bố trí tháp có ý nghĩa.

### M2 — Hoàn thiện gameplay MVP

- Làm bộ lõi 4 tháp/4 địch trước để kiểm chứng, sau đó mở rộng đủ 7 tháp/7 địch trong cùng cột mốc; đề xuất 3 cấp nâng cấp mỗi tháp. Phạm vi cuối không giảm về bộ lõi.
- Hoàn thiện màn 1 với 30 wave trước, sau đó xây đủ 5 màn với 30/32/34/36/38 wave. Đề xuất giới thiệu dần loại mới theo tiến trình để không dồn 14 loại đơn vị vào đầu màn 1; lịch giới thiệu/mở khóa cần chốt.
- Đề xuất mỗi màn có bố cục riêng nhưng tái sử dụng bộ asset; cân bằng từng màn, không chỉ nhân hệ số từ màn 1.
- Hoàn thiện bán tháp, thông tin chỉ số, tăng tốc và báo trước wave.
- Kiểm thử các quy tắc chiến đấu và kinh tế.
- Hoàn thiện mở màn tuần tự, chơi lại và lưu/tiếp tục giữa wave; kiểm thử tiền/tháp/độ bền sau tải lại.
- **Tiêu chí qua:** không có một loại tháp giải quyết hiệu quả mọi tình huống; thắng được bằng nhiều cách bố trí.

### M3 — Hình ảnh và âm thanh

- Thay asset tạm bằng bộ hình ảnh thống nhất, bổ sung hiệu ứng và âm thanh.
- Hoàn thiện HUD, menu và màn hình kết quả.
- Bổ sung giao diện chọn màn, trạng thái mở khóa, tiếp tục trận và hiển thị kết quả.
- **Tiêu chí qua:** người chơi nhận ra các loại tháp/địch và hiểu trạng thái trận đấu mà không cần mở tài liệu.

### M4 — Cân bằng và phát hành bản thử

- Chơi thử, điều chỉnh độ khó, tối ưu theo số đo và kiểm tra trình duyệt.
- Lưu cài đặt/kết quả, sửa lỗi đổi kích thước cửa sổ, âm thanh và chơi lại nhiều lần.
- Triển khai bản chơi thử lên hosting tĩnh sau khi thống nhất nơi triển khai.
- **Tiêu chí qua:** cả 5 màn có thể hoàn thành trên trình duyệt mục tiêu với đúng số wave, không có lỗi chặn tiến trình hay lỗi kinh tế đã biết.

## 11. Rủi ro và cách giới hạn

| Rủi ro | Cách xử lý |
| --- | --- |
| Muốn chất lượng hình ảnh kiểu game thương mại ngay từ đầu | Kiểm chứng gameplay bằng hình tạm trước, duyệt một tháp mẫu rồi mới mở rộng |
| Model 3D, bóng và hiệu ứng vượt khả năng GPU | Giữ model gọn, chia sẻ vật liệu, hạn chế đèn/bóng động và benchmark sớm |
| Góc chéo khiến tháp hoặc địa hình che địch | Giữ vật cản thấp, thử silhouette và bố cục ở camera cố định trước khi duyệt bản đồ |
| Phạm vi tăng thành game RTS | Giữ tuyến cố định, không điều khiển quân và không xây hệ thống tài nguyên |
| Một tháp quá mạnh hoặc một vị trí quá tốt | Chơi thử tổ hợp tháp, đổi thành phần wave và bố trí bản đồ |
| Nhiều đạn, nổ và âm thanh gây giật/khó nhìn | Giới hạn hiệu ứng, đo hiệu năng và có tùy chọn giảm hiệu ứng |
| Desktop và mobile cần thiết kế điều khiển khác nhau | Chốt nền tảng ưu tiên trước khi làm HUD |
| Asset thiếu thống nhất hoặc không rõ quyền sử dụng | Chọn quy chuẩn hình ảnh và lưu nguồn/giấy phép |
| 170 wave lặp lại hoặc mất nhiều công cân bằng | Hoàn thiện màn 1 trước, soạn wave bằng dữ liệu, tạo nhịp và phối hợp địch khác nhau giữa các màn |
| Trận 30–38 wave quá dài hoặc mất tiến độ khi đóng tab | Đo thời lượng thực tế, chốt nhịp wave và nhu cầu lưu giữa trận trước khi mở rộng nội dung |

## 12. Trạng thái quyết định sau khi khóa v1.0

### Đã xác nhận

- Ưu tiên trình duyệt trên máy tính.
- Hình ảnh 3D cách điệu.
- Camera góc chéo cố định.
- Xây trên lưới ngoài đường đi; không chặn tuyến.
- Quân sự tương lai vừa phải; thủ mang tinh thần Terran, địch sinh học bầy đàn mang tinh thần Zerg; dùng thiết kế riêng.
- 5 màn với 30/32/34/36/38 wave, tổng 170 wave.

Các lựa chọn công nghệ, camera, bộ đơn vị, nâng cấp, bối cảnh, ngôn ngữ, triển khai xe tăng và lưu trận đã được duyệt tại mục 0. Không còn quyết định phạm vi bắt buộc trước prototype. Các chi tiết mở được xử lý trong backlog, không tự mở rộng phạm vi.

## 13. Cách duy trì tài liệu

- File này là bản kế hoạch tổng quan; cập nhật trạng thái khi có quyết định mới.
- Backlog chính nằm tại `plan/backlog.md`; chỉ tách thêm đặc tả khi có nội dung thực sự cần quản lý riêng.
- Ghi rõ đâu là yêu cầu đã chốt, đâu là giả định và đâu là ý tưởng để dành.
- Không triển khai tính năng ngoài phạm vi đã đồng ý chỉ vì có trong mục ý tưởng mở rộng.

## 14. Nhật ký quyết định

| Ngày | Nội dung | Trạng thái |
| --- | --- | --- |
| 2026-11-11 | Web tower defence, cảm hứng Defense Zone và vũ khí hiện đại/sci-fi kiểu StarCraft 1 | Người dùng yêu cầu |
| 2026-11-11 | Bản v0.1 đề xuất 2D + Phaser | Đã thay thế bởi hướng 3D; không còn là đề xuất hiện tại |
| 2026-11-11 | 3D cách điệu, camera góc chéo cố định, ưu tiên máy tính | Người dùng đã xác nhận |
| 2026-11-11 | Đề xuất Babylon.js thay Phaser; giữ tuyến cố định và một màn MVP | Chờ xác nhận |
| 2026-11-11 | Xây trên lưới ngoài đường đi; quân sự tương lai vừa phải | Người dùng đã xác nhận |
| 2026-11-11 | Phạm vi 5 màn, số wave tăng 2 mỗi màn: 30/32/34/36/38 | Người dùng đã xác nhận; thay phạm vi một màn/12 wave trước đó |
| 2026-11-11 | Mục tiêu 20–30 phút, mở màn tuần tự, chơi lại, reset tiền/tháp và lưu giữa wave | Người dùng đã xác nhận |
| 2026-11-11 | Thủ gợi cảm giác Terran, địch gợi cảm giác Zerg | Người dùng yêu cầu; thay hướng địch cơ giới, model cụ thể chờ duyệt |
| 2026-11-11 | Chỉ dùng model miễn phí có quyền sử dụng phù hợp | Người dùng đã xác nhận; chưa chọn bộ model cuối |
| 2026-11-11 | Tăng bộ đơn vị lên 7 loại tháp và 7 loại quái | Người dùng yêu cầu; thay quy mô 4/4, phân vai chi tiết chờ duyệt |
| 2026-11-11 | Trong bộ tháp có xe tăng kiểu quân sự Terran, tầm xa và đa mục tiêu | Người dùng yêu cầu; đề xuất thay pháo công thành, nổ vùng và đứng cố định chờ xác nhận |
| 2026-11-11 | Xe tăng bắn một viên nổ lan, có tạo hình/cơ cấu biến hình gợi Siege Tank; tất cả tháp không di chuyển | Người dùng đã xác nhận; cách kích hoạt/thời lượng animation triển khai còn là đề xuất |
| 2026-11-11 | Duyệt các mặc định cuối và khóa Plan v1.0, tách backlog | Đã xác nhận; mục 0 thay thế trạng thái chờ duyệt cũ, chưa triển khai code |

## 15. Nguồn model miễn phí và vai trò AI

Người dùng đã giao quyền tự chọn model miễn phí, ưu tiên có phong cách và gợi cảm giác StarCraft. Lựa chọn nguồn hiện tại và tiêu chí chất lượng nằm trong [asset-direction.md](asset-direction.md). Chưa tải hoặc kiểm chứng model trong engine; không coi danh sách nguồn là bộ asset đã tích hợp.

### Nguồn đã kiểm tra trang giới thiệu

- [Quaternius](https://quaternius.com/): có các bộ sci-fi, súng và sinh vật để khảo sát. Cần kiểm tra từng bộ, không coi mọi bộ đều phù hợp tạo hình mong muốn.
- [Quaternius Animated Alien Pack](https://quaternius.com/packs/animatedalien.html): trang ghi 2 model, có animation, định dạng FBX/OBJ/Blend, giấy phép CC0. Phong cách cute, chỉ là ứng viên prototype, chưa phải bộ quái đã duyệt; cần xuất GLB và kiểm tra animation thực tế.
- [Kenney Space Kit](https://kenney.nl/assets/space-kit): trang ghi 150 file 3D, CC0; ứng viên cho đạo cụ/bối cảnh sci-fi, không coi là bộ đầy đủ tháp quân sự và quái bầy đàn.
- Có thể tìm thêm ở itch.io, OpenGameArt và Sketchfab; phải kiểm tra từng asset về giá, khả năng tải, giấy phép, định dạng và animation. Tránh tài sản rip hoặc không rõ nguồn.

### AI/Gemini trong quy trình

- Phân biệt ảnh render nhìn giống 3D với model 3D thật có mesh/material/rig/animation. Ảnh PNG/JPG không thay thế file GLB/glTF trong game 3D.
- Có thể dùng công cụ tạo ảnh để duyệt concept hoặc bảng màu; không coi đó là model chơi được.
- Nếu dùng dịch vụ image-to-3D riêng, phải kiểm tra gói miễn phí, quyền sử dụng/xuất file và chất lượng kết quả. Model thường vẫn cần dọn mesh, chỉnh pivot, tối ưu và làm animation.
- Hướng ưu tiên miễn phí: tháp dựng từ module/hình khối riêng, sinh vật lấy bộ có animation và giấy phép phù hợp. Chưa tạo ảnh hay dùng dịch vụ AI bên ngoài trong bước này.
