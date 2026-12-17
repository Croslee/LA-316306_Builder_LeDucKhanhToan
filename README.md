# Color Match

Bản dựng lại cơ chế chính của game **Car Match – Traffic Puzzle**

---

### 1. Bạn chọn game nào, và vì sao?
- **Game đã chọn:** *Car Match – Traffic Puzzle* (Grand Games).
- **Lý do:** Cơ chế đủ đơn giản và dễ hiểu để xây dựng lại và dễ tinh chỉnh trong thời gian ngắn.

### 2. Bạn làm được gì, chưa làm được gì?
- **Đã làm được:**
  - Cơ chế chơi chính hoạt động đúng luật: chỉ chọn được các ô màu có đường trống thoát xuống dưới, gom đủ 3 ô cùng màu vào khay 7 ô để xóa, có đủ thắng, thua và chơi lại.
  - 5 màn chơi có độ khó tăng dần, mỗi màn được lưu thành 1 file dữ liệu riêng tách khỏi code (thêm màn mới không cần sửa code).
  - Thêm các yếu tố giải đố như tường gạch chắn đường, khối ẩn (`?`), và khối Khóa & Chìa.
  - Công cụ kiểm tra màn chơi giải được và giao diện tạo/chỉnh sửa màn chơi đơn giản ngay trên web.
- **Chưa làm được:**
  - Giao diện và âm thanh hiện tại đều tự tạo đơn giản bằng code, chưa có hình ảnh và hiệu ứng âm thanh trau chuốt như game thương mại.
  - Chưa có các tính năng hỗ trợ người chơi như nút đi lại (Undo) hay gợi ý nước đi.

### 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?
- **Cách tăng độ khó:** Giữ nguyên chiều rộng 7 cột giống khay ghép, mở rộng dần chiều cao của bàn chơi từ 3 hàng lên 7 hàng, tăng dần số lượng màu (từ 2 lên 6 màu) và đưa thêm tường gạch, khối ẩn (`?`), Khóa & Chìa để buộc người chơi phải tính toán thứ tự lấy ô từ dưới lên thay vì bấm ngẫu nhiên.
- *Chú thích:* **`RandWin%` của Level Solver** là tỉ lệ thắng khi máy tự bấm ngẫu nhiên các nước đi hợp lệ — số này càng nhỏ thì màn chơi càng khó, không thể bấm bừa để qua màn.

| Màn | Kích thước | Số ô / Màu | Điểm mới của màn | `RandWin%` |
| :---: | :---: | :---: | :--- | :---: |
| **Màn 1** | `3 × 7` | 9 ô / 2 màu | Màn làm quen, chỉ có 2 màu dễ ghép | **100%** |
| **Màn 2** | `4 × 7` | 18 ô / 3 màu | Tăng lên 3 màu xếp xen kẽ theo chiều dọc | **100%** |
| **Màn 3** | `5 × 7` | 21 ô / 4 màu | Thêm tường gạch chắn đường, bắt đầu có rủi ro đầy khay | **57.5%** |
| **Màn 4** | `6 × 7` | 27 ô / 5 màu | Thêm khối ẩn (`?`) và 1 cặp Khóa & Chìa | **11.5%** |
| **Màn 5** | `7 × 7` | 36 ô / 6 màu | Đầy đủ 6 màu, tường nhiều tầng, 4 khối ẩn và 2 Khóa | **0%** |

### 4. Nếu có thêm 1 tuần, bạn làm gì trước tiên?
1. Thêm các chức năng thử thách mới để tăng sự đa dạng cho các màn chơi sau.
2. Hoàn thiện các tài nguyên hình ảnh, âm thanh (asset) thay vì giao diện tự tạo bằng code như hiện tại.
3. Tăng tổng số màn chơi lên
4. Chuyển phiên bản demo web thành một file game Android (APK) hoàn chỉnh.

---
