# 소리연습 · Studio Shadowing tiếng Hàn

Bản mã nguồn của phiên bản đang triển khai, commit 6bca18d.

## Chạy trên máy tính

1. Giải nén file ZIP, sau đó mở terminal tại thư mục `sori-shadowing`.
2. Nếu đã cài Python 3, chạy một trong các lệnh dưới đây.

Windows:

```powershell
py -m http.server 8000 --bind 127.0.0.1 --directory dist
```

macOS hoặc Linux:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

3. Mở http://127.0.0.1:8000. Khi thử ghi âm, cấp quyền micro cho trang.

Đây là website tĩnh. Có thể đưa toàn bộ nội dung thư mục `dist/` lên một dịch vụ lưu trữ web tĩnh. Dùng HTTPS khi lưu trữ để trình duyệt có thể cấp quyền micro. Quyền truy cập riêng tư cần được cấu hình ở dịch vụ lưu trữ.

## Các tệp chính

- `dist/index.html` và `dist/style.css` gồm giao diện và bố cục.
- `dist/app.js` và `dist/lessons.js` gồm trình phát, ghi âm, tiến độ và nội dung 14 ngày.
- `dist/study.js` và `dist/listening-data.js` gồm phần luyện nghe, dữ liệu từ vựng và chức năng ôn tập.
- `dist/audio/` có 84 tệp MP3 cho hội thoại tự biên soạn, tạo bằng Supertone Supertonic 3.

Tiến độ, trạng thái ôn từ và bản ghi được lưu riêng trong trình duyệt tại địa chỉ đang sử dụng. Các bài nghe bên ngoài mở tại trang nguồn và cần kết nối mạng.
