# Smart Waste AI — tổng quan và cách vận hành

Tài liệu này mô tả trạng thái hiện có trong repository, phục vụ thành viên phát triển, người chạy demo và người cần hiểu luồng xử lý. Chi tiết chính xác của request/response nằm trong [API_CONTRACT.md](API_CONTRACT.md); tiến độ và kết quả kiểm thử trước đây nằm trong [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Hướng ứng dụng nhà máy (nguyên mẫu phần mềm)

Repository hiện có thêm một chương trình giám sát camera cục bộ trong `backend/live_monitor.py`. Nó nhận webcam laptop hoặc video file, chạy checkpoint YOLO bảy class, vẽ box và ID, đếm từng vật thể khi tâm box đi qua vạch ảo, hiển thị stream và thống kê tại `http://127.0.0.1:8765`. Báo cáo JSON và tùy chọn video có chú thích nằm trong `runs/live_monitor/`. Chương trình này chạy độc lập với FastAPI, MySQL và Expo; API Contract không thay đổi. Chưa có điều khiển thiết bị phân loại vật lý. Cách chạy, kết quả kiểm thử và các giới hạn được ghi tại [LIVE_MONITOR_PROGRESS.md](LIVE_MONITOR_PROGRESS.md).

## 1. Mục tiêu và phạm vi

Smart Waste AI nhận ảnh do người dùng tải lên, phát hiện vật thể rác bằng YOLOv8s, vẽ bounding box, gắn loại rác và hướng dẫn xử lý, lưu ảnh cùng kết quả, rồi hiển thị lịch sử và thống kê trên ứng dụng di động. Đây là hệ thống hỗ trợ nhận biết từ ảnh; dự đoán có thể sai, nhất là với vật liệu giống nhau hoặc ảnh khác phân bố dữ liệu huấn luyện.

Một ảnh có thể có nhiều vật thể. Hệ thống trả tất cả detection vượt ngưỡng; trường `primary_*` đại diện cho detection có confidence cao nhất. Confidence là điểm của từng detection, không phải xác suất phần còn lại thuộc các nhãn khác.

## 2. Thành phần và kiến trúc

| Thành phần | Công nghệ | Vai trò | Vị trí |
| --- | --- | --- | --- |
| Giao diện | React Native, Expo, TypeScript | Tải ảnh, hiển thị box/kết quả, lịch sử, dashboard, chế độ Mock/Live | `frontend/` |
| API | FastAPI | Nhận ảnh, gọi inference, trả REST API, phục vụ ảnh đã lưu | `backend/app/` |
| AI | Ultralytics YOLOv8s, Pillow | Huấn luyện, nạp checkpoint, phát hiện và chú thích ảnh | `ai_training/`, `backend/app/inference.py` |
| Cơ sở dữ liệu | MySQL, SQLAlchemy, PyMySQL | Lưu danh mục, lượt nhận diện và từng vật thể | `database/`, `backend/app/db.py` |
| Lưu ảnh | Thư mục cục bộ | Ảnh gốc và ảnh đã vẽ box | `backend/uploads/` |

Luồng dữ liệu:

```text
Điện thoại → Expo → POST /api/predict → FastAPI → YOLOv8s
                                       ├→ backend/uploads/originals/
                                       ├→ backend/uploads/predictions/
                                       └→ MySQL: detections + detected_objects
Điện thoại ← kết quả JSON + URL ảnh ← FastAPI
```

App Expo lưu địa chỉ Backend trong AsyncStorage; điện thoại thật dùng IP nội bộ của máy chạy FastAPI.

## 3. Dataset và mô hình

- Nguồn: Roboflow Universe, bản export v1 theo định dạng YOLOv8 Object Detection.
- Số ảnh: **3.967**; train **2.723**, validation **628**, test **616**. Theo thông tin dataset đã xác nhận trước đây, có **4.699 bounding boxes**.
- Dataset cục bộ dự kiến ở `D:\Learning\AI\dataset.v1i.yolov8`, nằm **ngoài** repository. `ai_training/train.py` tìm thư mục này qua đường dẫn tương đối từ `ai_training/`.
- Mỗi split có `images/` và `labels/`; cấu hình lớp nằm trong `ai_training/data.yaml`.

| ID | Detection class | Waste category key | Tên hiển thị |
| ---: | --- | --- | --- |
| 0 | `banana-peel` | `banana-peel` | Vỏ chuối |
| 1 | `glass` | `glass` | Thủy tinh |
| 2 | `metal` | `metal` | Kim loại |
| 3 | `orange-peel` | `orange-peel` | Vỏ cam |
| 4 | `paper` | `paper` | Giấy |
| 5 | `plastic` | `plastic` | Nhựa |
| 6 | `styrofoam` | `styrofoam` | Xốp EPS |

Hiện tại mỗi detection class ánh xạ **một-một** sang waste category cùng key; không gộp nhãn. Màu và hướng dẫn xử lý của bảy loại nằm trong `backend/app/categories.py`, `database/seed_data.sql`, `frontend/src/constants/wasteCategories.ts` và API Contract. Màu giao diện không phải quy định màu thùng rác tại mọi địa phương.

`train.py` khởi tạo `yolov8s.pt`, chạy **100 epochs**, kích thước ảnh **640**, batch tự điều chỉnh và `workers=0` cho Windows. Checkpoint huấn luyện tốt nhất được ghi vào `runs/detect/.../weights/best.pt`; bản dùng cho API cần nằm ở `backend/weights/best.pt` hoặc đường dẫn chỉ định bởi `YOLO_MODEL_PATH`. Training không tự động cập nhật bản triển khai.

Kết quả đã ghi nhận trong [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) cho checkpoint hiện tại:

| Tập đánh giá | Precision | Recall | mAP@50 | mAP@50–95 |
| --- | ---: | ---: | ---: | ---: |
| Validation, 628 ảnh | 0,748 | 0,782 | 0,809 | 0,573 |
| Test, 616 ảnh | 0,783 | 0,769 | 0,814 | 0,607 |

Đó là số liệu của lần huấn luyện được ghi nhận, không phải phép đo mới khi đọc tài liệu này. Lớp `glass` có test recall 0,560 và mAP@50–95 0,330, thấp hơn tổng thể.

## 4. Một lần nhận diện diễn ra như thế nào

1. Frontend gửi file vào trường multipart `file` của `POST /api/predict`.
2. Backend chỉ nhận JPEG, PNG hoặc WEBP, giới hạn **10 MB**, xác minh nội dung ảnh và lưu bản gốc bằng tên riêng.
3. `InferenceService` nạp `best.pt` khi cần, kiểm tra đủ bảy tên lớp đúng thứ tự, chuẩn hóa hướng ảnh EXIF, rồi gọi YOLO với `CONFIDENCE_THRESHOLD` (mặc định **0,5**).
4. Mỗi box hợp lệ được chuyển thành tọa độ pixel `[x_min, y_min, x_max, y_max]`, giữ nhãn YOLO, category key, confidence và hướng dẫn tương ứng. Backend tạo một ảnh JPEG có khung và nhãn.
5. Backend lưu ảnh đã chú thích, tạo một hàng trong `detections` và một hàng trong `detected_objects` cho mỗi box. Box có confidence cao nhất cung cấp `primary_label`, `primary_category`, `confidence` và `treatment_guide` cấp lượt.
6. API trả JSON chứa ID, thời gian, URL hai ảnh, thông tin chính và mảng `predictions`. Frontend có thể hiển thị ảnh backend đã vẽ, ảnh gốc hoặc Canvas Overlay.

Nếu không có box nào vượt ngưỡng, API trả **HTTP 422** với `detail: "Không phát hiện loại rác phù hợp"`; ảnh ngoài dataset vẫn được đưa qua mô hình. Nếu lưu/nhận diện thất bại trước khi ghi thành công, backend dọn các file đã lưu trong lần yêu cầu đó.

## 5. Cơ sở dữ liệu và lưu ảnh

`database/schema.sql` tạo database `smart_waste_db` và ba bảng bằng `CREATE ... IF NOT EXISTS`:

| Bảng | Nội dung |
| --- | --- |
| `waste_categories` | Bảy category key, tên, màu, hướng dẫn mặc định |
| `detections` | Một hàng cho mỗi ảnh được nhận diện thành công; hai URL ảnh, nhãn/category chính, confidence, thời gian, JSON dự đoán |
| `detected_objects` | Một hàng cho mỗi vật thể, gồm nhãn, category, confidence và bốn tọa độ box |

`detected_objects.detection_id` liên kết với `detections.id` và có `ON DELETE CASCADE`. `database/seed_data.sql` nạp/cập nhật bảy danh mục theo `category_key`; không tự chạy khi khởi động API. Ảnh được lưu ở `backend/uploads/originals/` và `backend/uploads/predictions/`, phục vụ qua `/uploads/...`. Database lưu **URL**, không lưu bytes ảnh. Các file upload và model là dữ liệu chạy cục bộ; khi chuyển sang máy khác phải chuẩn bị riêng.

## 6. REST API và chức năng giao diện

| API | Vai trò |
| --- | --- |
| `GET /` | Thông báo backend đang chạy |
| `GET /health` | Kiểm tra tiến trình API; không phải bài test toàn bộ MySQL/model |
| `POST /api/predict` | Nhận ảnh, dự đoán, lưu kết quả và trả các box |
| `GET /api/history` | Danh sách có phân trang, lọc category, tìm nhãn và sắp xếp |
| `GET /api/history/{id}` | Chi tiết một lượt và toàn bộ vật thể |
| `DELETE /api/history/{id}` | Xóa một lượt, các vật thể liên quan và hai file ảnh do hệ thống lưu; thành công trả 204 |
| `GET /api/dashboard/stats` | Tổng lượt, confidence trung bình, số lượt hôm nay, phân bố bảy category và chuỗi bảy ngày |

Swagger tương tác ở `http://127.0.0.1:8000/docs`. Cấu trúc field, ví dụ JSON và mã lỗi đầy đủ nằm trong [API_CONTRACT.md](API_CONTRACT.md); tài liệu tổng quan này không thay thế contract.

Frontend có hai chế độ. **Mock** tạo dữ liệu mẫu trong phiên ứng dụng, phù hợp xem giao diện khi backend chưa chạy. **Live FastAPI** gọi API thật và sử dụng MySQL/model/ảnh thật. Công tắc ở Header lưu lựa chọn trong AsyncStorage, vì vậy cần tự chuyển sang Live khi demo hệ thống end-to-end. Kết quả nhận diện có nút chọn ảnh khác hoặc xóa kết quả khỏi màn hình; thao tác xóa khỏi màn hình không xóa lịch sử. Lịch sử chỉ bị xóa khi người dùng xác nhận thao tác xóa riêng.

## 7. Chạy hệ thống trên Windows

### Chuẩn bị một lần

1. Có Python và Node.js phù hợp với dependencies trong `backend/requirements.txt` và `frontend/package.json`.
2. Cài thư viện Python trong môi trường `backend/venv`; cài Frontend bằng `npm.cmd ci` trong `frontend/`.
3. Khởi động MySQL, chạy `database/schema.sql`, rồi `database/seed_data.sql`. Không dùng DROP để thiết lập lại dữ liệu demo.
4. Tạo `backend/.env` từ `.env.example`, điền tài khoản MySQL **chỉ trên máy cá nhân**. Kiểm tra và thay mọi mật khẩu ví dụ trước khi chia sẻ file. Không commit `.env`.
5. Đặt checkpoint đã huấn luyện tại `backend/weights/best.pt`. Dataset chỉ cần cho huấn luyện hoặc đánh giá, không cần cho mỗi lần chạy API.

Các biến backend mà mã hiện đọc: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `YOLO_MODEL_PATH`, `CONFIDENCE_THRESHOLD`. `CONFIDENCE_THRESHOLD` phải nằm trong `[0, 1]`. Ứng dụng Expo lưu địa chỉ API và chế độ Mock/Live trong AsyncStorage.

### Mỗi lần demo

Mở **terminal 1** và giữ nó chạy:

```powershell
cd D:\Learning\AI\Smart-Waste-AI\backend
.\venv\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Chờ `Application startup complete`. Mở `http://127.0.0.1:8000/health`; phản hồi dự kiến có `"status":"ok"`. Dùng lệnh **không có `--reload`** nếu máy gặp lỗi subprocess hoặc DLL bị Windows Application Control chặn.

Mở **terminal 2** và giữ nó chạy:

```powershell
cd D:\Learning\AI\Smart-Waste-AI\frontend
npm.cmd start
```

Mở ứng dụng bằng Expo Go trên điện thoại và quét mã QR trong terminal. Chọn **Live FastAPI**, tải ảnh JPEG/PNG/WEBP tối đa 10 MB, xem box và hướng dẫn, sau đó kiểm tra Lịch sử và Dashboard. Lần dự đoán đầu có thể chậm vì model được nạp khi cần; Frontend cho yêu cầu dự đoán tối đa 120 giây. Dừng mỗi server bằng `Ctrl+C` trong terminal tương ứng.

## 8. Sự cố thường gặp

| Hiện tượng | Kiểm tra |
| --- | --- |
| Trình duyệt báo `ERR_CONNECTION_REFUSED` ở cổng 8000 | Backend chưa chạy hoặc đã thoát; xem terminal backend. `/health` kiểm tra tiến trình API. |
| Frontend mở được nhưng Lịch sử báo không tải được | Kiểm tra đang ở Live, backend còn chạy, MySQL chạy và thông tin `.env` đúng. |
| `Application Control policy has blocked this file` khi import SQLAlchemy | Windows chặn phần mở rộng `.pyd`; kiểm tra môi trường Python. SQLAlchemy hỗ trợ bản cài Python thuần không có C extension. |
| Thiếu `best.pt` | Kiểm tra `backend/weights/best.pt` hoặc `YOLO_MODEL_PATH`. Backend có thể khởi động nhưng yêu cầu dự đoán sẽ thất bại khi nạp model. |
| Dự đoán trả 422 | Có thể file sai định dạng, quá 10 MB, dữ liệu ảnh lỗi hoặc không có detection vượt ngưỡng; xem `detail` trong phản hồi. |
| npm báo `EPERM` với `node_modules` | Thường có tiến trình hoặc chính sách Windows đang giữ file; dừng Expo trước khi cài lại dependencies. |

## 9. Giới hạn và việc cần tiếp tục

- Dataset hiện không có ảnh gán nhãn chứa hai **class khác nhau** trong cùng ảnh theo bản audit đã ghi nhận, dù có ảnh nhiều box. Từng thử ảnh ghép để kiểm tra kỹ thuật multi-class; cần kiểm thử thêm ảnh thực tế nhiều loại rác.
- Trường hợp hộp nhựa trong suốt bị nhận thành `styrofoam` đã được người dùng quan sát. Nên đánh giá các ảnh khó và bổ sung dữ liệu phù hợp trước khi kết luận độ chính xác ngoài thực tế.
- `glass` có chỉ số test thấp hơn các lớp khác. Chưa có quyết định huấn luyện lại.
- Dashboard thống kê theo **primary category của mỗi lượt ảnh**, không đếm tất cả box như các lượt riêng.
- `GET /health` chỉ cho biết API đang phục vụ; kiểm tra end-to-end cần thử upload thật và xác nhận lịch sử, ảnh và thống kê.
- File `backend/.env.example` hiện có giá trị mật khẩu ví dụ trong repository. Cần thay bằng placeholder trước khi phân phối công khai và đổi thông tin đăng nhập nếu giá trị đó từng là mật khẩu thật. Không đưa mật khẩu vào tài liệu, slide hoặc commit mới.

## 10. Tệp tham khảo trong repository

- [README.md](../README.md): hướng dẫn khởi động ngắn.
- [API_CONTRACT.md](API_CONTRACT.md): endpoint, field và response chính thức.
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md): quyết định, task và kết quả kiểm thử đã ghi nhận.
- `ai_training/data.yaml`, `ai_training/train.py`: cấu hình dữ liệu và huấn luyện.
- `backend/app/inference.py`, `backend/app/predict.py`: suy luận và API dự đoán.
- `database/schema.sql`, `database/seed_data.sql`: schema và danh mục.
- `frontend/src/services/api.ts`: chế độ Mock/Live và các lời gọi API.
