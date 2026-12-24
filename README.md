# Bot Discord Scrim + Tra Cứu ID & Ảnh Trang Cá Nhân Nghịch Thủy Hàn

Đã **xóa toàn bộ phần gacha** và giữ nguyên 100% code Scrim / Vote gốc.

## Lệnh mới
- `/dang-ky-id`: Lưu ID game (UID), tên nhân vật, server, bang hội, cấp, môn phái, trạng thái và **ảnh chụp Trang Cá Nhân trong game** (bot tự tải về `./data/profiles/` để không bị mất link).
- `/check-id`: Tra cứu bằng ID game, tên nhân vật hoặc `@tag Discord` để hiện ngay ảnh Trang Cá Nhân + thông tin.
- `/ds-id`: Xem danh sách các ID đã lưu trong server.
- `/xoa-id`: Xóa hồ sơ (chính chủ hoặc Admin).

## Cài đặt & chạy
```bash
npm install
node index.js
```
Giữ file `.env` có sẵn `TOKEN`, `CLIENT_ID` (và tùy chọn `ADMIN_IDS`).
