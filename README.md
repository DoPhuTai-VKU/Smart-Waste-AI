# 🌿 Smart Waste AI – Hệ thống Nhận diện và Phân loại Rác thải bằng Trí tuệ Nhân tạo

Đồ án chuyên ngành CNTT & AI gồm 2 thành viên:
* **Thành viên 1**: Phụ trách AI Model (YOLOv8), Dataset, Huấn luyện và Xây dựng Backend API (FastAPI + MySQL).
* **Thành viên 2**: Phụ trách **Mobile Frontend (React Native + Expo + TypeScript)** & Hệ thống giao tiếp API.

---

## 📱 Công nghệ Mobile Frontend (Thành viên 2)
* **Framework**: React Native + Expo (SDK 58)
* **Ngôn ngữ**: TypeScript
* **Điều hướng**: React Navigation (`@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`)
* **Camera & Thư viện ảnh**: `expo-camera`, `expo-image-picker`
* **Biểu đồ**: `react-native-gifted-charts` + `react-native-svg` (Donut Chart & Area Chart)
* **Icons**: `lucide-react-native`
* **Giao tiếp API**: Axios (hỗ trợ chuyển đổi nhanh giữa Demo Mock Mode và Live FastAPI)

---

## 📁 Cấu trúc Thư mục Toàn bộ Dự án

```text
Smart Waste AI/
├── 📂 frontend/        # Ứng dụng di động React Native Expo (Thành viên 2)
│   ├── assets/         # App icons, splash screens
│   ├── src/
│   │   ├── components/ # BoundingBoxCanvas, DetectionResultCard, StatCard, AppHeader, CategoryBadge
│   │   ├── constants/  # wasteCategories.ts (7 nhóm rác), colors.ts
│   │   ├── navigation/ # AppNavigator (Stack), BottomTabNavigator (Tabs)
│   │   ├── screens/    # DashboardScreen, DetectionScreen, CameraScreen, HistoryScreen, HistoryDetailScreen, GuideScreen
│   │   ├── services/   # api.ts (Axios + Mock switch), mockData.ts
│   │   └── types/      # navigation.ts, waste.ts
│   ├── app.json        # Cấu hình Expo, permissions Camera & Media Library
│   └── package.json
├── 📂 backend/         # Mã nguồn FastAPI, API nhận diện, kết nối MySQL (Thành viên 1)
│   ├── app/            # main.py, predict.py, history.py, dashboard.py, inference.py, storage.py
│   ├── weights/        # Chứa file mô hình YOLO (best.pt)
│   └── uploads/        # Lưu trữ ảnh gốc và ảnh đã detect Bounding Box
├── 📂 ai_training/     # Script huấn luyện YOLO & cấu hình dataset (Thành viên 1)
├── 📂 database/        # Script tạo CSDL MySQL (schema.sql, seed_data.sql)
└── 📂 docs/            # Tài liệu dự án & Đặc tả API (API_CONTRACT.md)
```

---

## 🚀 Hướng dẫn Khởi chạy Ứng dụng Di động (Frontend)

### 1. Khởi chạy ứng dụng:
```bash
# 1. Đi vào thư mục frontend
cd frontend

# 2. Cài đúng dependencies sau khi cập nhật repository
npm.cmd ci

# 3. Khởi chạy Expo Dev Server
npm.cmd start
```

### 2. Trải nghiệm trên thiết bị:
* **Điện thoại thật (Android / iOS)**: Cài ứng dụng **Expo Go** từ Google Play hoặc App Store, sau đó dùng camera/Expo Go quét mã QR hiển thị trên terminal.
* **Máy ảo Android**: Nhấn phím `a` trên terminal để mở máy ảo Android Studio.
* **Máy ảo iOS**: Nhấn phím `i` trên terminal (dành cho macOS).
* Phiên bản hiện tại dành cho Android và iOS; chưa cài dependencies để chạy bản Web Preview.

*(Ứng dụng có sẵn nút chuyển đổi linh hoạt giữa **Demo Mock API** và **Live FastAPI** kèm nút cài đặt IP Backend ngay trên Header)*.

Để dùng **Live FastAPI trên điện thoại thật**, cho điện thoại và máy chạy Backend cùng mạng nội bộ. Chạy Backend bằng `--host 0.0.0.0`, rồi chuyển Mock sang Live. Trong Expo Go chạy qua LAN, ứng dụng tự lấy IP máy tính từ địa chỉ máy chủ Expo và dùng cổng 8000; nếu không tự kết nối, nhấn nút **API** cạnh Mock/Live để nhập `http://IP_MAY_TINH:8000`. Có thể tìm IPv4 bằng `ipconfig` và thử `http://IP_MAY_TINH:8000/health` trên trình duyệt điện thoại. Địa chỉ và chế độ được lưu trên thiết bị. Camera hiện chụp ảnh để nhận diện; chưa chạy suy luận liên tục trên video.

---

## 🖥️ Hướng dẫn Khởi chạy Backend (Thành viên 1)
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
venv\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
👉 Swagger API Docs tại: `http://localhost:8000/docs`

---

## 📑 Tài liệu Đặc tả Kết nối API
Xem chi tiết quy chuẩn các Endpoint, tham số và định dạng JSON tại:  
👉 [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md)
