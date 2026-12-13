# Drive Video cho Chrome và Edge

Tiện ích chỉ tải bản gốc khi Google Drive cho phép tài khoản hiện tại tải xuống. Nếu chủ tệp đã tắt tải xuống, hãy đề nghị họ cấp quyền hoặc gửi bản sao. Tiện ích không lấy nội dung từ trình phát.

## Cài đặt một lần

1. Nếu dùng ZIP, giải nén toàn bộ vào một thư mục cố định. Tìm thư mục [DriveVideo](../DriveVideo/) nằm ở cấp gốc của dự án.
2. Trên máy tính, mở chrome://extensions hoặc edge://extensions trong thanh địa chỉ.
3. Bật **Chế độ dành cho nhà phát triển** (Developer mode), chọn **Tải tiện ích đã giải nén** (Load unpacked).
4. Chọn đúng thư mục **DriveVideo** chứa manifest.json. Giữ thư mục này ở nguyên vị trí sau khi cài.
5. Trong menu tiện ích của trình duyệt, chọn **Drive Video • Tải hàng loạt**. Mở trực tiếp index.html bằng cách nhấp đúp sẽ không cấp quyền kết nối với Drive.

## Tải video

1. Dùng nút **Mở Drive** để kiểm tra tài khoản và quyền tải. Nếu trang Drive của bạn có địa chỉ dạng `/drive/u/1/`, chọn **Tài khoản 1** để gửi yêu cầu cho cả danh sách bằng phiên đó. Kiểm tra lại số này sau khi đăng xuất hoặc đổi hồ sơ trình duyệt.
2. Sao chép đường liên kết của các tệp video từ Drive. Dán tối đa 50 link khác nhau mỗi lượt. Có thể phân cách bằng dấu phẩy hoặc xuống dòng. Không hỗ trợ link cả thư mục.
3. Chọn thư mục lưu có quyền ghi rồi chọn tải đồng thời từ 1 đến 4 video. Mặc định là 2.
4. Bấm **Bắt đầu tải** và giữ tab mở. Tệp trùng tên được đánh số. Khi Drive không cung cấp kích thước, công cụ hiển thị số byte đã nhận thay cho phần trăm.
5. Bấm tên hoặc mã tệp để mở bản gốc trên Drive. **Thử lại** sẽ tải lại từ đầu. **Xóa danh sách** chỉ xóa hàng đợi trong tab.

## Khi dùng nhiều tài khoản

Chế độ **Theo link** lấy số tài khoản từ `/file/u/1/d/…` hoặc `?authuser=1`. Khi không có số, Drive chọn phiên mặc định. Nếu cùng một tệp có hai số khác nhau, hãy chọn tài khoản cụ thể hoặc xóa link thừa. Số phiên chỉ là gợi ý gửi tới Drive. Hãy kiểm tra ảnh đại diện và địa chỉ Gmail trong Drive trước khi tải.

Đổi tài khoản sẽ giữ các mục đã hoàn tất. Những mục chưa xong có số tài khoản thay đổi sẽ trở về trạng thái sẵn sàng. Bấm **Bắt đầu tải** để thử lại. Nếu trang xác nhận tệp lớn trả về số tài khoản khác, tiện ích dừng mục đó.

## Khi có lỗi

- Nếu Drive yêu cầu xác nhận tệp lớn vì không quét được vi-rút, chỉ xác nhận nếu bạn tin tưởng nguồn. Nếu thông báo không được nhận diện, mở link gốc và kiểm tra trong Drive.
- Nếu gặp lỗi kết nối, kiểm tra đăng nhập, quyền tải và quyền truy cập trang của tiện ích. Với giới hạn lượt tải, thử lại sau.
- Lỗi 403 có thể có nhiều nguyên nhân. Nếu Drive không ghi rõ lý do, bấm vào tên tệp để kiểm tra tài khoản và nút **Tải xuống**. Khi chủ tệp đã tắt tải xuống, hãy xin quyền tải hoặc bản sao. Xem [hướng dẫn của Google về các lỗi tải xuống](https://support.google.com/drive/answer/2423534?hl=vi).
- Nếu gặp lỗi lưu, chọn một thư mục con có quyền ghi và kiểm tra dung lượng đĩa. Khi đóng tab đột ngột có thể còn tệp trống.
- Phần tải dùng đường dẫn tải web của Drive, có thể ngừng hoạt động nếu Google thay đổi cách chuyển hướng hoặc biểu mẫu xác nhận. Tiện ích không dùng API có khóa riêng.

## Quyền riêng tư

Trình duyệt tự gửi thông tin phiên phù hợp khi kết nối đến drive.google.com và drive.usercontent.google.com. Tiện ích có quyền truy cập hai tên miền đó, không yêu cầu quyền đọc cookie, không xuất cookie và không lưu danh sách link vào bộ nhớ lâu dài. Không nhập cookie, mật khẩu hay mã đăng nhập vào ô link. Gỡ tiện ích tại trang quản lý tiện ích nếu không cần sử dụng nữa.

[Tài liệu Chrome về cookie của tiện ích](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies) · [Tài liệu Google Drive về tải xuống](https://developers.google.com/workspace/drive/api/guides/manage-downloads)
