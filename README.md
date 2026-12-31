# Bot Discord Scrim/Vote + Tự Xóa & Chuyển Tiếp Link

Đã **bỏ hoàn toàn** gacha và check-id cũ. Giữ nguyên 100% code Scrim / Vote gốc.

## Lệnh lọc & chuyển tiếp link
- `/setup-loc-link`: Chọn `kenh_nguon` và `kenh_dich` (+ tùy chọn `bo_qua_admin`). Khi có người gửi tin chứa link (`http://` hoặc `https://`) vào kênh nguồn, bot sẽ **xóa toàn bộ tin nhắn gốc** và chỉ chuyển tiếp **duy nhất link** sang kênh đích.
- `/ds-loc-link`: Xem các cặp kênh đang bật.
- `/tat-loc-link`: Tắt lọc link cho kênh nguồn.

## Quyền cần cấp cho bot
- Kênh nguồn: `View Channel`, `Read Message History`, `Manage Messages` (để xóa tin nhắn).
- Kênh đích: `View Channel`, `Send Messages`.
- Bật **Message Content Intent** trong Discord Developer Portal.
