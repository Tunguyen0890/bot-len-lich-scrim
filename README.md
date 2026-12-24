# Bot Discord Scrim + Gacha Giám/Kỳ Thưởng Thạch & Profile Card (V3)

## 1. Cài đặt
1. Giải nén tất cả vào thư mục bot của bạn (đảm bảo giữ `profileCard.js` và `assets/da_thien_thuong.png` cùng cấp với `index.js`).
2. Chạy:
   ```bash
   npm install
   ```
   *(Thư viện `@napi-rs/canvas` sẽ giúp vẽ ảnh **Thẻ Người Nghẹo `/profile`** nét căng giống mẫu. Nếu host chưa cài được thì bot vẫn tự fallback sang Embed đẹp mắt.)*
3. Trong `.env` (hoặc Environment Variables trên Render/Railway):
   - `TOKEN` — Bot token của bạn
   - `CLIENT_ID` — Application ID
   - `ADMIN_IDS` — (Tùy chọn) ID Discord admin cách nhau dấu phẩy (người có quyền `Administrator`, `ManageGuild` hoặc Chủ server tự động là Admin)
4. Chạy `node index.js`.

## 2. Lệnh Gacha & Profile mới
- `/profile [nguoi]` — Xem **Thẻ Người Nghẹo** (Avatar, LV + thanh XP, Điểm Nổi Tiếng, 6 ô chỉ số: Ngọc Hiện Có, Ngân Phiếu, **Đá Thiên Thưởng** kèm icon cục xanh gốc, Tổng Ngọc Đã Dùng, Đá Có Thể Tặng, Tổng Pull, **Top Hảo Cảm**, và danh sách `[UR01]–[UR05]`, `[SS03]–[SS24]` Tường Thụy sở hữu!)
- `/tangda nguoi:@user soluong:1` — Tặng **Đá Thiên Thưởng có thể tặng** cho bạn bè để tăng **Hảo Cảm** (hiện trên Top Hảo Cảm!)
- `/quay solan:<1|10|50> [loai: unbound|bound]` — Giám Thạch có **GIF quay đá động** & **ảnh gốc Tường Thụy Global**
- `/diemdanh`, `/vi`, `/pity`, `/tuido`, `/shop`, `/doi`, `/tyle`, `/bxh`
- **Admin Buff:** `/buff_vanngoc`, `/buff_da`, `/buff_rate`, `/reset_user`
