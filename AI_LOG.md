# Nhật Ký Dùng AI

| Việc | Công cụ | AI làm gì | Bạn phải sửa gì |
| :--- | :--- | :--- | :--- |
| Viết thuật toán luật chơi của game | Antigravity (Gemini) | Viết `pathfinder.js` tìm đường ô trống nối ra biên | Hoàn thiện các logic còn thiếu khi AI chỉ thực hiện phần tổng quát chưa thực hiện logic luật chơi từ tìm màu dưới lên trên |
| Viết logic khay nhận các ô | Antigravity (Gemini) | Viết `gameEngine.js` xử lý chèn nhóm màu và kiểm tra Thắng/Thua | Đảm bảo xử lý **trùng 3 màu trước khi xét Thua** để đảm bảo luôn nhận 3 ô cùng màu trách lỗi thua vì khay đã đầy ở ô thứ 7 dù ô này màu trùng với các ô đầu |
| Viết Level Solver & Unit Test | Antigravity (Gemini) | Viết thuật toán kiểm tra màn (`solver.js`) và bộ test trong `run-tests.mjs` | Kiểm tra lại các testcase, độ chính xác ngẫu nhiên của level solver |
| Thiết kế 5 màn chơi 7 cột | Antigravity (Gemini) | Sinh 5 cấu hình màn từ `3×7` đến `7×7` | Chạy `solve-levels.mjs` cân bằng lại các màn chơi, giải thủ công lại từng màn và đảm bảo cả 5 màn đều giải được 100%   |
| Thiết kế giao diện & responsive | Antigravity (Gemini) | Cải thiện giao diện web và các hiệu ứng | Bỏ các chi tiết thừa, tối ưu vị trí, layout và tối ưu hiển thị Mobile |
| Xây dựng công cụ "Tạo màn chơi" | Antigravity (Gemini) | Viết `editor.js` vẽ lưới 7 cột và nhập/xuất JSON | Hoàn thiện giao diện cuối cùng và kiểm tra thủ công công cụ có hoạt động chính xác  |
| Thêm Khối Ẩn (?) và Khóa & Chìa - các khối thử thách bổ sung cho màn chơi | Antigravity (Gemini) | Bổ sung cơ chế `?` ~ khối ẩn, `k`~ khối chìa khoà, `L` ~ khối ổ khoá vào Engine, Solver, Editor | Kiểm chứng bằng unit test (lật `?` không tốn ô khay, Khóa chỉ mở sau khi lấy Chìa) |
