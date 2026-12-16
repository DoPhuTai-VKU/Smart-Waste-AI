# Tiến độ nguyên mẫu camera cho dây chuyền phân loại rác

Ngày cập nhật: 10/12/2026. Tài liệu này ghi việc đã làm và việc còn phải kiểm chứng. Tổng quan hệ thống ở [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md).

## Mục tiêu và lựa chọn

Thử bài toán nhà máy ở mức phần mềm: camera cố định nhìn xuống băng chuyền, YOLO nhận diện bảy loại rác, theo dõi box gần nhau giữa các frame, đếm khi tâm box vượt qua một vạch ảo. Trước mắt dùng webcam laptop hoặc file video. Không yêu cầu camera công nghiệp, cloud, dịch vụ trả phí hay mua phần cứng. iPhone có thể dùng để quay video rồi chép vào laptop làm đầu vào; truyền live từ iPhone chưa được triển khai.

## Đã làm

| Hạng mục | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Giữ nguyên model và bảy detection classes | Xong | `live_monitor.py` kiểm tra thứ tự class trong checkpoint trước khi xử lý |
| Ghép box cùng class giữa các frame, gán ID và đếm qua vạch | Xong ở mức nguyên mẫu | `backend/app/line_counter.py`; ba unit test đạt |
| Nguồn webcam hoặc video file | Đã viết, video đã chạy; webcam chưa thử trên thiết bị thật | `backend/live_monitor.py --source 0` hoặc đường dẫn video |
| Trang monitor cục bộ | Xong ở mức nguyên mẫu | Đã kiểm tra trang `/` và `/stats` trả HTTP 200; `/stream` trả frame JPEG |
| Ghi báo cáo và video chú thích tùy chọn | Xong | `runs/live_monitor/<timestamp>/summary.json`, `annotated.mp4` khi có `--record` |
| Tích hợp REST API, MySQL, ứng dụng Expo | Chưa làm | Chưa có quyết định về dữ liệu sự kiện, tải hệ thống và cách truy cập từ điện thoại |

Thử video ba frame tạo từ ảnh có sẵn: chạy hết ba frame, nhận diện hai vật thể trong frame cuối, ghi MP4 và JSON thành công. Tổng đếm bằng 0 là đúng cho video tĩnh vì không vật thể nào vượt vạch. FPS báo trong thử ngắn bao gồm thời gian khởi tạo model, không phải benchmark thực tế.

Kiểm thử thực tế: `python -m unittest discover -s tests -p test_line_counter.py -v` đạt 3/3; `live_monitor.py --no-server --record --max-frames 3` hoàn tất; thử HTTP `/`, `/stats` và một frame MJPEG `/stream` thành công. Chưa thử webcam vật lý trong môi trường này.

## Cách chạy trên VS Code, không cài thêm thư viện

### Demo model v2 ngày 13/12/2026

Checkpoint v2 8 class được thử riêng, chưa thay `backend/weights/best.pt` và chưa tích hợp vào FastAPI, MySQL hoặc Frontend. `backend/live_monitor.py` nhận thêm `--weights` để chọn checkpoint; không truyền tùy chọn này vẫn dùng model cũ 7 class.

Trang so sánh ảnh tĩnh nằm ở `runs/v2_preview/index.html` (thư mục `runs/` bị Git bỏ qua). Trang đặt ảnh gốc và v2 cạnh nhau ở ngưỡng confidence 0,25, gồm ảnh hộp nhựa người dùng gửi, bốn ảnh mẫu và hai frame từ bộ test băng chuyền. Trên ảnh hộp nhựa, v2 nhận nhầm logo thành `beverage_carton` với confidence khoảng 0,51 và bỏ sót hộp; đây là lỗi thực tế cần giữ lại khi đánh giá.

Chạy webcam v2 trong terminal VS Code:

```powershell
cd D:\Learning\AI\Smart-Waste-AI\backend
.\venv\python.exe live_monitor.py --source 0 --weights ..\runs\detect\smart_waste_yolo_v2_8class\weights\best.pt --confidence 0.25 --port 8766
```

Mở `http://127.0.0.1:8766` trên laptop. Chữ `v2 demo · 8 class` cho biết checkpoint mới đã nạp. Dừng bằng `Ctrl+C`. Nếu camera 0 không mở, đóng ứng dụng khác đang dùng webcam rồi thử `--source 1`. Chạy lại với `--confidence 0.5` để xem ảnh hưởng của ngưỡng; ngưỡng thấp có thể hiện nhiều box sai.

Phản hồi demo webcam: v2 đã nhận ra chai nhựa nhưng có lúc vẽ box gần phủ cả khung và không tăng số đếm khi chai di chuyển. Bộ đếm xét **tâm của cùng một box ID** đi qua vạch dọc; box bao cả camera có tâm gần như cố định. Monitor hiện vẽ chấm tròn ở tâm box và có tùy chọn `--max-box-area 0.6` để bỏ box có diện tích lớn hơn 60% frame khi demo. Ví dụ:

```powershell
.\venv\python.exe live_monitor.py --source 0 --weights ..\runs\detect\smart_waste_yolo_v2_8class\weights\best.pt --confidence 0.25 --max-box-area 0.6 --direction both --port 8766
```

Vạch vàng nằm ở giữa khung mặc định. Đặt chai bên trái vạch, giữ chai đủ xa camera để box gọn quanh chai, di chuyển chậm qua phải cho đến khi **tâm box** sang phải vạch; có thể làm ngược lại. Theo dõi ID trên nhãn box: nếu ID đổi hoặc box biến mất trước khi qua vạch, lần qua đó không được đếm. `filtered_large` cho biết bao nhiêu box quá lớn bị bỏ trong frame hiện tại. Lọc box chỉ là cách trình diễn và kiểm tra; nếu model vẫn vẽ sai hoặc mất box thì cần dữ liệu webcam đúng bối cảnh và huấn luyện/đánh giá lại, không thể sửa bằng bộ đếm. Bỏ tùy chọn này để xem dự đoán thô của model.

Đã thử xử lý một frame ảnh tĩnh bằng cả checkpoint v1 và v2: cả hai lần hoàn tất, mỗi lần có một detection ở ngưỡng 0,25. Ba unit test cho bộ đếm đều đạt. Phiên chạy tự động không mở được webcam 0 (`Cannot open camera/video: 0`), nên chưa xác minh tốc độ và chất lượng v2 trên webcam thật. Server thử nghiệm đã dừng; người dùng cần chạy lệnh webcam trên máy của mình để kiểm tra.

Mở repository trong VS Code, chọn **Terminal → New Terminal**, chạy:

```powershell
cd D:\Learning\AI\Smart-Waste-AI\backend
.\venv\python.exe live_monitor.py --source 0 --direction both
```

Mở `http://127.0.0.1:8765` trên **chính laptop**. Đặt vật thể ở một phía vạch vàng, di chuyển qua phía kia để xem số đếm. `Ctrl+C` trong terminal để dừng, sau đó mở `runs/live_monitor/<timestamp>/summary.json`. Nếu webcam không mở được, đóng Zoom/Teams/ứng dụng Camera đang dùng camera và thử `--source 1`.

Thử video có sẵn:

```powershell
.\venv\python.exe live_monitor.py --source "D:\duong-dan\video.mp4" --record
```

Mở trang monitor ngay khi lệnh bắt đầu; nếu video ngắn chạy xong trước khi mở, xem `summary.json` và `annotated.mp4` trong thư mục run mới nhất. `--direction right` chỉ đếm vật thể đi từ trái sang phải, `left` theo chiều ngược, mặc định `both`; `--line 0.6` chuyển vạch sang 60% chiều rộng ảnh; `--confidence 0.5` đổi ngưỡng cho lần thử. Chạy file không cần trang web bằng `--no-server`. Cổng 8765 chỉ bind `127.0.0.1`, nên điện thoại không truy cập trực tiếp.

## Giới hạn đã biết và bước tiếp

### Phản hồi thử webcam ngày 12/12/2026

Người dùng quan sát: đưa vỏ chai nhựa vào camera thì không có box, giấy có lúc bị gắn `styrofoam`, và khuôn mặt cũng có lúc bị gắn `styrofoam`. Đây là phản hồi thử thực tế, **chưa có video/frame lưu lại để đo confidence hoặc truy nguyên từng lỗi**.

Kiểm tra cấu hình cho thấy `backend/.env` đang đặt `CONFIDENCE_THRESHOLD=0.25`; monitor kế thừa giá trị này nếu không truyền `--confidence`. Chạy checkpoint hiện tại trên bốn ảnh mẫu nằm trong repository với ngưỡng 0,1 cho kết quả box chính: `banana-peel` 0,907; `metal` 0,968; `paper` 0,585; `plastic` trên ảnh chai nhựa 0,415. Đây là ảnh mẫu liên quan dataset, **không chứng minh** khả năng nhận diện với webcam. Tập train có 371 box `plastic`, so với tổng 2.723 ảnh train; dữ liệu kiểu chai/vỏ chai và điều kiện webcam có thể chưa đủ đa dạng. Cần kiểm tra ảnh thực mới biết nguyên nhân chính của mỗi trường hợp.

Không đổi ngưỡng mặc định một cách tùy tiện: nâng lên 0,5 có thể giảm box sai trên mặt nhưng cũng loại cả box chai nhựa mẫu 0,415; hạ ngưỡng có thể hiện thêm chai nhưng tăng báo sai. Model chỉ được huấn luyện bảy class rác, không có nhãn `unknown` hoặc lớp người; box trên mặt là false positive, không có nghĩa mặt là xốp.

Bước kiểm tra miễn phí: chạy monitor với `--record`, quay 10–20 giây mỗi trường hợp (chai, giấy, nền trống; tránh mặt nếu không muốn lưu dữ liệu cá nhân), lấy `annotated.mp4` và `summary.json` trong thư mục run mới nhất. Đối chiếu confidence, kích thước vật thể, ánh sáng và khoảng cách. Sau đó thu thập ảnh webcam được gán nhãn đúng cùng ảnh nền không có rác, đánh giá trên tập tách riêng trước khi quyết định huấn luyện lại. Không đưa ảnh âm tính vào dưới dạng class thứ tám.

- Bộ theo dõi hiện dùng khoảng cách tâm box và cùng class; vật thể đi sát nhau, che khuất, rung camera, đổi nhãn giữa frame hoặc mất box lâu có thể khiến ID/đếm sai. Không dùng số đếm này cho quyết định vận hành nhà máy khi chưa kiểm chứng trên video thực.
- Phải có chuyển động qua vạch; số vật thể đang thấy trong một frame khác với số vật thể đã đi qua vạch. Bảy class ngoài tập huấn luyện không được nhận diện.
- Model trên CPU có thể chậm; GPU có thể nhanh hơn nếu máy và PyTorch hỗ trợ. Cần đo FPS trên webcam/video thực và số lượng vật thể ở khung hình. Chưa đo chất lượng tracking/đếm bằng ground truth.
- Chưa có điều khiển băng chuyền hoặc cơ cấu phân loại vật lý. Chưa có phân quyền, lưu sự kiện vào MySQL hoặc kết nối app Expo; các mục đó cần thiết kế theo dữ liệu và quyền truy cập thực tế.
- Bước thực tế tiếp theo: quay một video ngắn 1–2 phút bằng webcam cố định, cho từng loại rác đi qua vạch theo thứ tự có ghi nhãn tay; so sánh bảng đếm tự động với số thật và lưu các ca sai để quyết định cải tiến tracker hoặc bổ sung dữ liệu.
