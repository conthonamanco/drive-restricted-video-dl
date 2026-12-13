# Drive Video Downloader 2.0.0

Tiện ích Chrome và Edge giúp tải hàng loạt video từ Google Drive vào một thư mục trên máy tính. Giao diện tiếng Việt, sử dụng phiên đăng nhập của trình duyệt.

## Có gì mới trong 2.0.0?

Tiện ích ưu tiên tải **tệp gốc**. Nếu Drive báo tài khoản thiếu quyền tải tệp gốc, tiện ích sẽ tự thử lưu **bản phát trực tuyến** mà tài khoản có quyền xem. Chế độ này chỉ áp dụng khi Drive trả về lý do thiếu quyền cụ thể. Các lỗi 403 khác vẫn có thể dừng lượt tải.

| Trường hợp | Kết quả dự kiến |
| --- | --- |
| Drive cho phép tải tệp gốc | Lưu tệp gốc vào thư mục đã chọn. |
| Chỉ có quyền xem và Drive cung cấp bản phát phù hợp | Tiện ích tự chọn một luồng video. Chất lượng và tên tệp có thể khác bản gốc. |
| Tài khoản không có quyền xem | Kiểm tra tài khoản hoặc xin chủ tệp cấp quyền. |
| Drive chưa xử lý xong video hoặc đã giới hạn lượt xem, tải | Thử lại sau. |

**Giới hạn chất lượng** · Tiện ích ưu tiên các định dạng quen thuộc theo thứ tự 1080p, 720p, 480p và 360p khi có. Bản 2.0.0 chưa ghép các luồng hình và tiếng riêng biệt, nên một số tệp có thể thiếu âm thanh. Nếu cần bản gốc để lưu trữ, hãy xin chủ tệp cấp quyền tải.

Chỉ lưu những video bạn có quyền sao chép. Quyền xem trên Drive không đồng nghĩa với sự cho phép của chủ sở hữu để lưu hoặc chia sẻ bản sao.

![Giao diện Drive Video với ô nhập link, nút chọn thư mục và bảng tiến độ](docs/preview.png)

## Cài đặt

1. Tải mã nguồn bằng **Code → Download ZIP** trên GitHub rồi giải nén, hoặc clone repo.
2. Trên máy tính, mở `chrome://extensions` hoặc `edge://extensions` và bật **Developer mode**.
3. Chọn **Load unpacked** rồi chọn thư mục [DriveVideo](DriveVideo/) chứa `manifest.json`. Giữ thư mục đó tại vị trí đã chọn.
4. Mở **Drive Video** từ menu tiện ích. Kiểm tra tài khoản đang đăng nhập bằng nút **Mở Drive**.

Nếu nâng cấp từ bản cũ, cập nhật thư mục đã cài, bấm **Tải lại** trên trang quản lý tiện ích và kiểm tra quyền truy cập mới bên dưới. Bạn không cần cài Node.js hay chạy lệnh build để sử dụng tiện ích.

## Tải video

1. **Chọn tài khoản.** Chế độ **Theo link** dùng số tài khoản trong từng link hoặc phiên mặc định nếu link không ghi số. Để dùng một tài khoản cho cả danh sách, chọn số tương ứng trên thanh địa chỉ Drive. Ví dụ, `/drive/u/1/` tương ứng với **Tài khoản 1**. Bấm **Mở Drive** để kiểm tra.
2. **Dán tối đa 50 link video khác nhau.** Tiện ích gộp link trùng và báo nếu cùng một tệp có nhiều số tài khoản. Khi đó, chọn một tài khoản cụ thể hoặc xóa link thừa. Tiện ích chưa hỗ trợ link thư mục.
3. **Chọn thư mục** và cho phép ghi tệp. Chọn từ 1 đến 4 video tải đồng thời, mặc định là 2. Nhấn **Bắt đầu tải** và giữ tab mở.
4. **Theo dõi tiến độ.** Khi có đủ thông tin, tiện ích hiển thị phần trăm, tốc độ và thời gian còn lại. Nếu Drive không thể quét vi-rút cho tệp lớn, chỉ xác nhận khi bạn tin tưởng nguồn tệp.

**Dừng tải** giữ lại các tệp đã hoàn tất. **Thử lại** tải lại từng video từ đầu. Tiện ích đánh số tệp trùng tên để tránh ghi đè. **Xóa danh sách** chỉ xóa hàng đợi trong tab.

## Quyền riêng tư

[Manifest V3](DriveVideo/manifest.json) khai báo ba phạm vi truy cập qua HTTPS.

| Tên miền | Mục đích |
| --- | --- |
| `drive.google.com` | Yêu cầu tệp và thông tin video bằng phiên Google trên trình duyệt. |
| `drive.usercontent.google.com` | Nhận nội dung tệp và xử lý xác nhận tải tệp lớn. |
| `*.googlevideo.com` | Nhận dữ liệu bản phát trực tuyến. Yêu cầu tới miền này không đính kèm cookie trình duyệt. |

Tiện ích không yêu cầu xuất cookie, không lưu danh sách link sau khi đóng tab và không dùng máy chủ trung gian của nhà phát triển.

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
