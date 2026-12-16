# Smart Waste AI — implementation progress

This file tracks the AI, backend, database, and frontend integration work. The API contract remains `docs/API_CONTRACT.md`.

## Decisions

| ID | Decision | Status |
| --- | --- | --- |
| D1 | Keep seven YOLO detection classes and use seven separate waste categories with the same keys. Use material-inspired UI colors and class-specific guides. A no-detection image returns HTTP 422 with `detail: "Không phát hiện loại rác phù hợp"`. | APPROVED by Member 1 on 2026-11-19. B3 uses the highest-confidence detection as the primary object. |

The YOLO class order is fixed: `banana-peel`, `glass`, `metal`, `orange-peel`, `paper`, `plastic`, `styrofoam`.

## Tasks

| ID | Task | Priority | Dependencies | Status | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| A1 | Align dataset and training configuration | P0 | None | DONE | Seven class IDs and all three split paths match the local Roboflow export. |
| A2 | Train and evaluate YOLOv8s | P0 | A1 | DONE | 100 epochs complete; `best.pt` has seven classes; validation and test metrics recorded below; inference returns pixel boxes. |
| B1 | Backend configuration and image storage | P0 | None | DONE | Environment configuration loads without hard-coded secrets; stored images have safe names and working URLs. |
| DB1 | MySQL connection | P0 | None | DONE | Existing schema can be queried; failed writes roll back without dropping data. |
| DB2 | Category and guide data | P0 | D1, DB1 | DONE | Seven approved category keys, names, colors, and guides agree across seed data, backend, frontend, and API documentation. |
| B2 | Inference and detection normalization | P0 | A2, B1, D1 | DONE | All seven labels, confidence values, pixel boxes, processed image, and no-detection behavior follow the approved rules. |
| B3 | `POST /api/predict` | P0 | B1, B2, DB1, DB2 | DONE | Upload, inference, storage, DB transaction, and response follow the API contract. |
| B4 | History list and detail | P1 | DB1, B3 | DONE | Filtering, search, sorting, pagination, and detail match the API contract and frontend fields. |
| B5 | Dashboard stats | P1 | DB1, DB2 | DONE | Counts, average confidence, category distribution, and seven-day series match the API contract. |
| I1 | Frontend Live API integration | P1 | B3, B4, B5, D1 | DONE | Detection, history, and dashboard work with real API data; only directly related frontend files are changed after review. |
| Q1 | End-to-end verification and operating docs | P1 | I1 | DONE | An upload produces a detection, stored images, a history entry, and updated dashboard statistics. |
| O1 | Repeatable dataset audit | P2 | A1 | TODO (optional) | A read-only check reports split counts, class IDs, and invalid labels. |
| O2 | API operational hardening | P2 | B3, B4, B5 | TODO (optional) | Failure paths avoid orphaned files and partial database writes. |
| U1 | Choose another image and clear current result | P1 | I1 | DONE | Result screen can open the file picker directly or clear only its local display state; saved history remains untouched. |
| U2 | Delete one history scan | P1 | B4, U1 | DONE | A confirmed delete removes one scan, its detected objects, and its stored images; History and Dashboard refresh. |

## A2 model result — 2026-11-19

- Dataset: Roboflow export v1, 2,723 train / 628 validation / 616 test images; seven detection classes unchanged.
- Training: YOLOv8s, 100 epochs, image size 640, automatic batch sizing, `workers=0` on Windows; Ultralytics 8.4.215 and PyTorch 2.7.1+cu118.
- Best checkpoint: `runs/detect/smart_waste_yolo-2/weights/best.pt`; deployment copy: `backend/weights/best.pt`. Both have SHA-256 `1C5A8D4D8B78B203D13164575968DB8003AFB3522A35CD1B4B1DCBAE5BF6F5B7`.
- Validation of `best.pt`: precision 0.748, recall 0.782, mAP50 0.809, mAP50–95 0.573 (628 images, 728 objects).
- Independent test split: precision 0.783, recall 0.769, mAP50 0.814, mAP50–95 0.607 (616 images, 683 objects).
- Sample inference: one test image loaded successfully; `best.pt` reported all seven class names and a pixel `xyxy` bounding box.
- Limitation: class `glass` has test recall 0.560 and mAP50–95 0.330, lower than the other classes. No additional training decision has been made.
- Training outputs and model weights are ignored by Git. No commit or push has been made.

## B1 storage result — 2026-11-19

- `backend/app/config.py` loads `backend/.env` through the existing `python-dotenv` dependency, resolves `YOLO_MODEL_PATH` relative to `backend/`, and validates `CONFIDENCE_THRESHOLD` within `[0, 1]`.
- `backend/app/storage.py` accepts verified JPEG, PNG, and WEBP images, limits original uploads to 10 MB, writes UUID filenames under `uploads/originals` or `uploads/predictions`, and exposes their `/uploads/...` paths. The caller can delete a saved file when a later step fails.
- `backend/app/main.py` uses the same storage root for `StaticFiles` and exposes settings and storage on `app.state` for later routers.
- Checks passed: image validation, unique filenames, URL paths, deletion, configuration defaults/overrides, `GET /health`, and HTTP retrieval of a stored PNG through `/uploads`.
- Full public URLs will be generated from the incoming request by the future prediction router; no `/api/predict` endpoint or category mapping was added in B1.

## DB1 result — 2026-11-19

- MySQL80 is running and port 3306 is reachable. The owner created local `backend/.env` without sharing the password in chat.
- `backend/app/config.py` reads the existing `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` variables. The password is excluded from the settings representation.
- `backend/app/db.py` builds a MySQL SQLAlchemy engine with `utf8mb4`, supplies sessions with commit/rollback handling, and checks the three existing tables through read-only queries. This module does not execute DDL or seed data.
- With the owner's approval, the existing `database/schema.sql` was executed unchanged to create `smart_waste_db` and its three tables. `seed_data.sql` was not executed.
- Verified with an in-memory database: URL password handling, commit, rollback, missing-table detection, and FastAPI import. Verified on MySQL: authentication, read-only queries against all three tables, and the detected-objects foreign key. All three tables currently have zero rows.

## D1 and DB2 result — 2026-11-19

- Member 1 approved seven separate waste categories, one per YOLO class, and selected material-inspired UI colors and class-specific treatment guides. The exact values are listed in `docs/API_CONTRACT.md` section 3.
- `database/seed_data.sql` was updated and applied to the existing MySQL database without DROP or DELETE; seven category rows were verified against backend mapping and `ai_training/data.yaml`.
- Frontend category constants, mock category examples, related guide/result text, and the API Contract category list were synchronized. The detection page now displays the API's 422 `detail` message. Endpoint names, HTTP methods, and successful response field structure were not changed.
- An image with no detected class above the confidence threshold will return HTTP 422 with `{ "detail": "Không phát hiện loại rác phù hợp" }` when B3 is implemented.
- Frontend build/lint remains unverified because npm could not remove partially installed `node_modules` directories on Windows (`EPERM`).

## B2 inference result — 2026-11-19

- `backend/app/inference.py` lazily loads the trained YOLOv8s checkpoint, verifies its seven class names and order, and runs inference on image bytes. EXIF orientation is normalized before prediction so pixel boxes match the processed image.
- Detections contain the original YOLO label, matching category key, confidence, pixel `xyxy` box, and category treatment guide. An annotated JPEG is returned in memory for the future prediction endpoint to store.
- A valid image with no detection above the configured threshold raises `NoDetectionError` with the approved Vietnamese message. B3 will map it to HTTP 422.
- Verified against a real 640×640 test image: one detection, valid class/category, confidence and bounded pixel coordinates, and a readable processed JPEG of the same size. A blank image raised `NoDetectionError`. `git diff --check` passed.
- No endpoint, database, or frontend behavior changed in this task. The `torchvision.io` extension warning remains, but inference completed successfully.

## B3 prediction endpoint result — 2026-11-19

- `POST /api/predict` accepts multipart JPEG, PNG, and WEBP files up to 10 MB, runs YOLO, saves original and annotated images, and writes one `detections` row plus every bounding box in `detected_objects` within one database transaction. The highest-confidence box supplies the primary fields.
- The response follows the existing contract, including absolute image URLs, timestamp, all prediction fields, and HTTP 422 for no detection. Failed requests remove any files saved before the failure.
- A real 640×640 test image returned 200 with one `banana-peel` detection; both image URLs served successfully. MySQL contains one detection and one detected object from this test. Unsupported MIME and a blank image returned 422. `python-multipart` was installed in the local venv because it was already declared in `backend/requirements.txt` but missing there.
- No Frontend, schema, or API Contract changes were needed. The Frontend build remains unverified due the previously observed npm `EPERM` issue.

## B4 history result — 2026-11-19

- `GET /api/history` reads the existing MySQL detections with category filtering, literal substring label search, stable sorting, and pagination. `GET /api/history/{id}` returns the prediction-shaped detail with every stored object and its pixel box; missing IDs return 404.
- Verified with the B3 database record: category and search matches/nonmatches, pagination, all three accepted sort values, detail content, invalid query 422, and missing detail 404. Ordering across multiple records remains to be verified when more real scans exist.
- No Frontend, database schema, or API Contract changes. During I1, the Frontend history modal should fetch `/api/history/{id}` on selection because list items intentionally omit `predictions` as specified by the contract.

## B5 dashboard result — 2026-11-19

- `GET /api/dashboard/stats` aggregates persisted detections for total scans, average confidence as a percentage, today's scans, seven category counts and percentages, and the last seven calendar days including today. Category names and colors come from the existing MySQL seed rows.
- Verified against the one B3 test scan: 200 response, one total/today scan, 90.7% average confidence, seven categories with counts summing to one, and seven daily points. The empty-database path handles zero totals in code but was not run against an empty MySQL database to preserve existing data.
- No Frontend, schema, or API Contract changes. I1 should update the stale `5 Nhóm rác chính` heading in `frontend/src/pages/DashboardPage.tsx` to seven categories and fetch history detail for its modal.

## I1 integration progress — 2026-11-19

- Frontend history detail service now converts the existing prediction-shaped detail response into the `HistoryItem` expected by the modal. Selecting a history row fetches `/api/history/{id}`; closing or selecting another row prevents stale responses from replacing the active item.
- The Dashboard heading now says seven waste categories. Detection, history list, and dashboard API calls already matched the live backend routes, so they were not rewritten.
- The incomplete `node_modules` tree caused Windows `EPERM` during npm install. It was moved aside, dependencies were restored with `npm.cmd ci --no-audit --no-fund`, and the old tree was removed after verification. `npm.cmd run build` passes; `npm.cmd run lint` passes with four existing warnings. Browser-level live API verification remains for Q1.

## Q1 end-to-end verification — 2026-11-19

- An actual dataset test image was uploaded through the FastAPI multipart endpoint. The scan returned image URLs and one bounding box, both images were served, the scan appeared under filtered history, detail returned its box, and dashboard total increased from 1 to 2. MySQL retains the two verification scans.
- `frontend/src/services/api.ts` now allows 120 seconds for the prediction POST because the first model load exceeded the previous 30-second timeout. Other API timeouts remain unchanged.
- README now documents PowerShell startup, MySQL/model prerequisites, and switching the Frontend from Demo to Live FastAPI. Frontend production build and `git diff --check` pass. A browser click-through was not performed; the API flow was exercised with FastAPI TestClient and the Frontend was compile-checked.
- Follow-up live HTTP verification used running Vite on port 5173 and Uvicorn on port 8000: Vite served the app, the browser-origin CORS preflight passed, a multipart upload returned scan ID 3 and served both images, History returned the scan and its box, and Dashboard total increased from 2 to 3. Browser tab automation was unavailable because its access host was unavailable; no visual click-through claim is made.

## Multi-object result display — 2026-11-19

- Detection result and history detail now show every returned prediction with its own label, category, confidence, treatment guide, and pixel box. Primary fields and API responses are unchanged.
- Frontend build and lint pass (four existing lint warnings); `git diff --check` passes.
- Dataset label audit found 393 train, 65 validation, and 53 test images with multiple boxes, but zero images with two different class IDs. A read-only synthetic side-by-side banana-peel/metal image produced both labels at confidence above 0.9; real mixed-material photos remain unverified.

## U1 result and U2 proposal — 2026-11-19

- The result screen now has separate `Chọn ảnh mới` and `Xóa khỏi màn hình` actions. Choosing opens a JPEG/PNG/WEBP file picker directly; clearing removes only the current browser view. Both modes preserve any saved history. Frontend production build and `git diff --check` pass.
- U2 proposal at this stage: `DELETE /api/history/{id}` returns `204 No Content` on success and `404 {"detail":"Detection not found"}` for an unknown ID. Delete the MySQL detection (existing foreign key cascades to detected_objects), then remove only its two files under the configured uploads directory. Frontend provides a per-card Delete action with an explicit confirmation and refreshes History/Dashboard data. No database schema change is needed; no existing scan is deleted during implementation tests. Approval and implementation are recorded below.

## U2 deletion result — 2026-11-20

- Member 1 approved the proposed endpoint and deletion of both stored image files. The API Contract now documents `DELETE /api/history/{id}` with 204 and 404 responses.
- Each History card has a Delete button. The browser confirms that the scan, objects, and both saved images will be removed. Mock mode removes the in-memory item; Live mode calls the API, then refreshes the page or moves back one page when the last item was deleted.
- Backend deletes the MySQL detection in a transaction (the existing foreign key cascades to detected objects), then removes only generated files under the expected upload folders. Unsafe stored URLs are skipped, and file cleanup errors are logged.
- Test created and deleted only temporary scan ID 21: response 204 with empty body, child row gone, both files gone, dashboard count 21 to 20, and subsequent detail/delete returned 404. Existing scans were not deleted. Frontend build, lint, Python compile, and `git diff --check` passed; lint retained three unrelated warnings.

## Detection quick samples — 2026-11-20

- Replaced four unrelated remote Unsplash photos with local copies of four labeled images from the existing Roboflow test split: plastic bottle, paper envelope, metal can, and banana peel. The original dataset files were not changed.
- All four JPEGs passed image validation and were included under `dist/samples` in the Frontend production build. Build, lint, and `git diff --check` passed; lint retained three unrelated warnings.
- The current Python environment raised `RuntimeError: operator torchvision::nms does not exist` during attempted fresh model validation. The selected images are visually relevant and match dataset label files, but this turn did not verify each image's live YOLO prediction.

## Dataset v2 và camera nhà máy — bắt đầu 2026-12-12

Quyết định của chủ dự án: có thể thay bộ nhãn cũ; bản v2 dự kiến gồm 8 detection classes theo thứ tự `plastic`, `paper`, `cardboard`, `beverage_carton`, `metal`, `glass`, `styrofoam`, `food_scraps`. Ba kiểu nhựa được gộp vào `plastic`. Giữ nguyên export Roboflow v1 và checkpoint `backend/weights/best.pt` để so sánh/rollback. Chưa cập nhật app, API Contract hay MySQL khi model v2 chưa qua đánh giá.

| Task | Trạng thái | Điều kiện hoàn thành |
| --- | --- | --- |
| V2-D1 Kiểm kê dữ liệu cũ và chuẩn hóa 8 nhãn | IN PROGRESS | Manifest có số ảnh/box theo split; giữ test tách biệt; ghi ngoại lệ nhãn |
| V2-D2 Chọn và tải dữ liệu nhà máy | IN PROGRESS | Nguồn, quyền sử dụng, mapping và ảnh/nhãn được kiểm tra; không tải gói quá lớn nếu có thể chọn tập con |
| V2-D3 Bổ sung giấy, thủy tinh, xốp và rác thực phẩm đa dạng | TODO | Có dữ liệu đủ cho từng class; không biến vật thể khác thành background do thiếu nhãn |
| V2-Q1 Đánh giá chất lượng dataset | TODO | Không file lỗi, box ngoài ảnh, ảnh trùng qua split hoặc class không có mẫu; kiểm tra ảnh mẫu thủ công |
| V2-M1 Train YOLOv8s trên dataset v2 | BLOCKED bởi V2-D2/D3/Q1 | Checkpoint mới tách riêng; ghi cấu hình, thời gian và metrics từng class |
| V2-M2 Kiểm tra thực tế và so sánh với model cũ | BLOCKED bởi V2-M1 | Đánh giá cùng tập cũ đã ánh xạ và video camera độc lập; không tự thay model đang chạy nếu giảm chất lượng |
| V2-I1 Tích hợp Backend, MySQL, API Contract, Frontend | BLOCKED bởi V2-M2 | Không DROP; giữ lịch sử cũ; cập nhật category key/màu/hướng dẫn đồng bộ và kiểm tra end-to-end |

Đã kiểm tra trực tiếp: bản v1 có 2.723 train, 628 val, 616 test ảnh. Script `ai_training/build_dataset_v2.py` tạo bản dẫn xuất riêng dưới `ai_training/dataset/v2` (bị Git ignore), kiểm tra YOLO box, ảnh đọc được, class mapping, ảnh trùng bằng SHA-256 và ưu tiên test/val khi gặp trùng split. Ở bản v1 có **hai cặp ảnh trùng byte nhưng nhãn mâu thuẫn trong train**: ảnh `metal-129` là lon kim loại nhưng một bản ghi `glass`; ảnh `plastic-414` là hộp nhựa nhưng một bản ghi `glass`. Đã xem ảnh gốc, cấu hình loại hai bản gán `glass` sai ở v2; không sửa dataset v1. Bản dẫn xuất hiện có 2.721 train, 628 val, 616 test ảnh, nhưng `cardboard` và `beverage_carton` vẫn bằng 0 nên **chưa đủ để train 8 class**.

Nguồn bổ sung đầu tiên: [SortWaste](https://sortwaste.di.ubi.pt/), ảnh camera nhìn xuống dây chuyền. ZIP đầy đủ khoảng 12,4 GB, nhưng máy chủ hỗ trợ HTTP Range. `fetch_sortwaste_subset.py` đã chọn cố định 250 train, 50 val, 50 test frame; bước đọc nhãn chỉ tải 5,8 MB và dự kiến thêm 4.377 box nhựa, 1.371 hộp nhiều lớp, 208 bìa carton, 156 kim loại. Ảnh được tải cục bộ vào thư mục ignored; cần xác minh lại nguồn giấy phép trước khi tái phân phối ảnh. Các nguồn Roboflow [waste conveyor](https://universe.roboflow.com/purdue-university-ojtm4/waste-conveyor) và [food waste detection](https://universe.roboflow.com/food-1b74y/food-waste-detection-jghxg) ghi CC BY 4.0 nhưng API tải export từ terminal trả 401 khi chưa có khóa truy cập. Việc này không làm mất file hiện có hoặc phát sinh chi phí.

### Cập nhật V2-D2 — 2026-12-12

- Đã tải đủ 350 frame SortWaste được chọn (250 train, 50 val, 50 test), chỉ nhận khoảng 692 MB dữ liệu ảnh qua HTTP Range; SHA/CRC của mỗi member được kiểm tra khi tải. Bản ZIP đầy đủ 12,4 GB không được lưu vào máy.
- Nguồn SortWaste chỉ có hai chuỗi video trong các split. Để giảm rò rỉ thời gian, bản v2 bỏ frame train/val nằm trong khoảng 50 số frame so với split ưu tiên cao hơn (test > val > train). Có 36 frame bị loại vì điều kiện này. Các split vẫn cùng bối cảnh/video, nên mAP trên bộ này **không đại diện độc lập** cho camera mới; cần test thêm video riêng.
- Dataset v2 tạm thời có **4.279 ảnh**: train 2.938, val 675, test 666. Train có đủ cả 8 class: plastic 3.093 box, paper 468, cardboard 114, beverage_carton 824, metal 461, glass 352, styrofoam 474, food_scraps 1.246. Manifest nằm ở `ai_training/dataset/v2/manifest.json` (bị Git ignore).
- SortWaste công bố công khai để nghiên cứu nhưng trang chính thức và repo không ghi rõ license tái phân phối ảnh; chỉ dùng cục bộ, không commit/push ảnh. Hai nguồn Roboflow đã yêu cầu người dùng tải bản YOLOv8 ZIP qua trang web có đăng nhập. Chưa train hoặc thay checkpoint chạy thật trước khi nhập, kiểm tra và gộp hai nguồn này.

### Cập nhật V2-D3/Q1/M1 — 2026-12-12

- Đã nhận và kiểm tra CRC toàn bộ hai ZIP do chủ dự án tải: Food Waste Detection v11 (7.622 ảnh export, 32 nhãn gốc) và Waste Conveyor v1 (1.088 ảnh export, 5 nhãn gốc). Mỗi ảnh train gốc có khoảng ba biến thể tăng cường; `import_roboflow_v2.py` chọn tối đa một biến thể để tránh đếm trùng.
- Food v11 có ảnh trái cây nguyên vẹn chụp như hàng hóa. Loại toàn ảnh có `Apple`, `Pear`, `Orange`, `Tomato`, `Potato` hoặc `Other-waste`; 26 nhãn thức ăn thừa, vỏ, lõi, xương, vỏ trứng... được ánh xạ sang `food_scraps`. Chỉ chọn ảnh có box hợp lệ. Tách Food theo chuỗi video/ngày chụp thay vì split Roboflow vì các frame cùng chuỗi nằm ở cả ba split gốc; tập dẫn xuất có 1.200 train, 310 val, 307 test. Kiểm tra các nhóm cảnh không giao nhau giữa split. Một cặp dHash gần nhau thuộc hai ngày quay khác nhau đã được xem bằng mắt và là hai khay/đồ vật khác nhau.
- Waste Conveyor có frame lân cận của cùng hai video trong cả train/val/test Roboflow. Dùng tối đa một biến thể của mỗi 459 ảnh gốc **chỉ trong train**; không báo cáo điểm test từ nguồn này. Một ảnh nhãn rỗng bị loại khi build.
- Dataset v2 hợp nhất có **6.554 ảnh**: train 4.596, val 985, test 973. Số box train theo thứ tự 8 class: plastic 3.612, paper 574, cardboard 222, beverage_carton 824, metal 564, glass 790, styrofoam 474, food_scraps 5.728. Không có ảnh trùng byte giữa các split; 36 frame SortWaste sát nhau giữa split bị loại. `ai_training/train.py --data ai_training/dataset/v2/data.yaml --check-only` đạt.
- Đã bắt đầu train **YOLOv8s mới** từ checkpoint nền `yolov8s.pt`, 100 epochs, tên run `smart_waste_yolo_v2_8class`. Chưa có metrics, chưa thay `backend/weights/best.pt`, Backend/Frontend/MySQL/API Contract. Sau train cần đánh giá val/test từng class và video webcam riêng trước khi tích hợp.

Lệnh tái tạo trên máy có hai ZIP ở `ai_training/dataset/incoming/` và bản v1 ở `../dataset.v1i.yolov8` (chỉ chạy import/build khi chưa có thư mục output; script không ghi đè dữ liệu):

```powershell
.\backend\venv\python.exe ai_training\fetch_sortwaste_subset.py
.\backend\venv\python.exe ai_training\import_roboflow_v2.py
.\backend\venv\python.exe ai_training\build_dataset_v2.py
.\backend\venv\python.exe ai_training\train.py --data ai_training\dataset\v2\data.yaml --check-only
.\backend\venv\python.exe ai_training\train.py --data ai_training\dataset\v2\data.yaml --epochs 100 --name smart_waste_yolo_v2_8class --weights yolov8s.pt
.\backend\venv\python.exe ai_training\evaluate_v2.py --weights runs\detect\smart_waste_yolo_v2_8class\weights\best.pt
```

Nguồn/đầu ra lớn nằm trong `ai_training/dataset/` và `runs/`, đều bị Git ignore. Không chạy lại train khi run hiện tại chưa kết thúc. `best.pt` của Backend vẫn là bản 7 class cho đến khi đánh giá xong và cập nhật đồng bộ ứng dụng.

Theo dõi run hiện tại: epoch 1 hoàn thành trong 381 giây, validation mAP@50 = 0,257 và mAP@50–95 = 0,138. Đây là kết quả khởi đầu khi đầu nhận diện 8 class còn mới, **không phải kết quả cuối**. Tiến độ nằm trong `runs/detect/smart_waste_yolo_v2_8class/results.csv`; quá trình 100 epoch dự kiến kéo dài nhiều giờ trên RTX 4050 laptop. Việc train phải kết thúc và `best.pt` mới được đánh giá trên test trước khi dùng trong ứng dụng.

### Kết quả train và test v2 — 2026-12-13

- Run YOLOv8s 8 class kết thúc thành công 100/100 epoch. Checkpoint tốt nhất nằm ở `runs/detect/smart_waste_yolo_v2_8class/weights/best.pt`; validation tốt nhất tại epoch 59: mAP@50 = 0,615, mAP@50–95 = 0,430. Epoch 100 thấp hơn (0,604 và 0,415), vì vậy không dùng `last.pt`.
- `ai_training/evaluate_v2.py` đã đánh giá `best.pt` trên 973 ảnh test tách riêng: precision 0,654; recall 0,608; mAP@50 0,648; mAP@50–95 0,443. Báo cáo chi tiết tại `runs/detect/smart_waste_yolo_v2_test/metrics_summary.json`.
- mAP@50 test theo class: plastic 0,761; paper 0,842; cardboard **0,241**; beverage_carton 0,636; metal 0,634; glass 0,677; styrofoam 0,891; food_scraps **0,502**. Recall cardboard chỉ 0,217; food_scraps 0,414; glass 0,489. Chất lượng không đồng đều, cần cải thiện trước khi thay checkpoint chạy thật.
- Thử trực tiếp trên ảnh hộp nhựa trong `D:\Download\vn-11134207-7r98o-lqkmh0961po776.jpg`: model cũ đoán `styrofoam` 0,706; v2 đoán sai một vùng logo nhỏ là `beverage_carton` 0,514 và không phát hiện cả hộp nhựa ở ngưỡng 0,25. Bốn ảnh mẫu trong Frontend: v2 đúng `food_scraps`, `metal`, `paper`, `plastic` tương ứng, nhưng chai nhựa chỉ 0,368 (dưới ngưỡng API mặc định 0,5). Đây là kiểm tra định tính nhỏ, không chứng minh chất lượng tổng quát.
- **Quyết định triển khai:** chưa thay `backend/weights/best.pt`, chưa đổi category trong Backend/MySQL/Frontend/API Contract. Cần bổ sung ảnh cardboard và nhựa hộp trong bối cảnh gần camera mục tiêu, rà nhãn Food/SortWaste, sau đó fine-tune tiếp checkpoint v2 và đánh giá lại. Giữ lịch sử dữ liệu và model 7 class hiện hành.

### So sánh công bằng hơn trên cùng bộ test cũ — 2026-12-13

Đã chạy lại checkpoint cũ trên chính 616 ảnh test Roboflow v1; kết quả khớp báo cáo trước: P 0,782; R 0,770; mAP@50 0,812; mAP@50–95 0,607. Tạo tập đánh giá dẫn xuất bằng hard link tới **đúng 616 ảnh đó**, chỉ ánh xạ banana-peel/orange-peel thành food_scraps theo taxonomy v2, rồi chạy checkpoint mới: P 0,798; R 0,751; mAP@50 0,795; mAP@50–95 0,568. Hai con số tổng không hoàn toàn so trực tiếp được vì model cũ có 7 class, model mới có 6 class xuất hiện trong bộ test đã gộp nhãn.

| Class chung | mAP@50 cũ | mAP@50 v2 | Recall cũ | Recall v2 |
| --- | ---: | ---: | ---: | ---: |
| glass | 0,726 | 0,677 | 0,560 | 0,467 |
| metal | 0,736 | 0,712 | 0,717 | 0,759 |
| paper | 0,880 | 0,843 | 0,845 | 0,845 |
| plastic | 0,717 | 0,745 | 0,636 | 0,670 |
| styrofoam | 0,859 | 0,890 | 0,879 | 0,879 |

Trung bình mAP@50 riêng năm class chung giảm nhẹ khoảng 0,784 → 0,773. Nhãn food_scraps v2 trên 616 ảnh cũ đạt mAP@50 0,906, nhưng không được đặt ngang như một class tương đương hoàn toàn với hai nhãn banana-peel/orange-peel cũ. Báo cáo máy: `runs/detect/smart_waste_old_test_recheck/metrics_summary.json` và `runs/detect/smart_waste_v2_on_old_test/metrics_summary.json`. Bộ test v2 973 ảnh còn gồm cảnh băng chuyền và thức ăn thừa khó hơn nên mAP@50 0,648 của nó không thể so trực tiếp với 0,812 của bộ test v1.
