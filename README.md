# Drive Video Downloader

Tiện ích Chrome và Edge giúp tải hàng loạt video từ Google Drive vào một thư mục trên máy tính. Giao diện tiếng Việt, sử dụng phiên đăng nhập của trình duyệt.

**Quyền tải** · Tiện ích chỉ lưu tệp gốc khi Drive cho phép tải xuống. Nếu bạn chỉ có quyền xem và nút tải bị vô hiệu hóa, hãy liên hệ chủ tệp để xin quyền tải.

![Giao diện Drive Video với ô nhập link, nút chọn thư mục và bảng tiến độ](docs/preview.png)

## Cài đặt

1. Tải mã nguồn bằng **Code → Download ZIP** trên GitHub rồi giải nén, hoặc clone repo.
2. Trên máy tính, mở `chrome://extensions` hoặc `edge://extensions` và bật **Developer mode**.
3. Chọn **Load unpacked** rồi chọn thư mục [DriveVideo](DriveVideo/) chứa `manifest.json`. Giữ thư mục đó tại vị trí đã chọn.
4. Mở **Drive Video** từ menu tiện ích. Kiểm tra tài khoản đang đăng nhập bằng nút **Mở Drive**.

Bạn có thể dùng ngay tiện ích mà không cần cài Node.js hay chạy lệnh build.

## Tải video

Nếu đăng nhập nhiều Gmail, mở Drive bằng tài khoản có quyền tải và xem số sau `/u/` trong thanh địa chỉ. Ví dụ, với `/drive/u/1/`, chọn **Tài khoản 1** trong tiện ích. Bấm **Mở Drive** để kiểm tra lại. Chế độ **Theo link** giữ số tài khoản có trong từng link và dùng phiên mặc định nếu link không ghi số.

Dán tối đa 50 link tệp mỗi lượt. Tiện ích tự gộp các link trùng. Chọn thư mục đích, đặt số video tải đồng thời từ 1 đến 4 rồi nhấn **Bắt đầu tải**.

Giữ tab mở để theo dõi tiến độ. Bạn có thể dừng hàng đợi và thử lại từng tệp. Khi thử lại, video được tải từ đầu. Các tệp trùng tên trong thư mục được đánh số.

Xem [hướng dẫn sử dụng và xử lý lỗi](docs/huong-dan.md) nếu gặp thông báo về quyền tải, quét vi-rút hoặc quyền ghi tệp.

## Quyền riêng tư

Tiện ích yêu cầu quyền truy cập hai tên miền `drive.google.com` và `drive.usercontent.google.com`. Trình duyệt quản lý phiên đăng nhập. Tiện ích không yêu cầu xuất cookie, không lưu danh sách link sau khi đóng tab và không dùng máy chủ trung gian.

## Phát triển

| Thư mục | Nội dung |
| --- | --- |
| [DriveVideo/](DriveVideo/) | Tiện ích Manifest V3, giao diện và mã tải tệp |
| [docs/](docs/) | Hướng dẫn và ảnh giao diện |
| [tests/](tests/) | Kiểm thử logic tải tệp và giao diện trên Edge |

Chạy tại thư mục gốc bằng Node.js 24. Lệnh đầu tiên chạy được ngay với Node.js. Hai lệnh sau cài Playwright và chạy thử giao diện trên Microsoft Edge đã cài sẵn.

```sh
npm test
npm ci
npm run test:browser
```

Các bài kiểm thử mô phỏng phản hồi từ Drive, gồm lỗi thiếu quyền, trang đăng nhập và xác nhận tệp lớn. Kịch bản Edge dùng hồ sơ tạm, kiểm tra dữ liệu đã lưu bằng SHA-256 và ghi ảnh vào `tmp/`. Không cần tài khoản Google để chạy kiểm thử.
