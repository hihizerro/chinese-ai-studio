# Chinese AI Studio

Từ điển Trung–Việt cá nhân, chạy hoàn toàn trong trình duyệt, không cần máy chủ và không tốn phí.

## Dùng ngay

https://hihizerro.github.io/chinese-ai-studio/

Mở được trên máy tính và điện thoại. Mỗi lần đẩy code lên nhánh `main`, GitHub tự kiểm thử, build và cập nhật link này.
Từ đã lưu nằm trong trình duyệt của từng máy. Muốn mang sang máy hoặc địa chỉ khác thì xuất tệp sao lưu rồi nhập lại.

## Chạy trên máy tính

```
npm install        # chỉ lần đầu
npm run build
npm start
```

Mở http://localhost:4173. Sau lần mở đầu tiên có thể bấm biểu tượng cài đặt trên thanh địa chỉ để dùng như ứng dụng.
Từ đã lưu gắn với địa chỉ này, nên hãy luôn dùng cùng một cổng và thỉnh thoảng bấm **Xuất tệp sao lưu** trong Sổ tay.

## Thử trên điện thoại

`npm start -- --host` rồi mở địa chỉ "Network" hiện ra bằng điện thoại cùng Wi-Fi. Tra từ và viết tay dùng được;
cài app và dùng khi mất mạng thì dùng link HTTPS ở trên. Lệnh này cho mọi thiết bị trong cùng mạng mở được app.

## Nghe phát âm

App dùng giọng tiếng Trung có sẵn trên thiết bị. Windows: Cài đặt › Thời gian & ngôn ngữ › Giọng nói › Thêm giọng nói ›
Tiếng Trung (Giản thể). Chưa có giọng thì nút Nghe bị tắt.

## Sửa dữ liệu

| Tệp | Dùng để |
|---|---|
| `data/hieu-chinh.csv` | Sửa âm Hán Việt của một chữ (theo Pinyin) hoặc cả từ |
| `data/cach-doc.csv` | Chọn cách đọc mặc định cho từ có nhiều cách đọc |

Sửa xong chạy `npm run ghep-tu-dien` rồi `npm run build`. Muốn tải bản mới của các nguồn, chạy `npm run tai-du-lieu` trước.

## Kiểm thử

- `npm test`: tra cứu, Pinyin, tách câu trên từ điển thật.
- `npm run test:e2e`: thử giao diện bằng Microsoft Edge (cần `npm run build` trước).

## Giấy phép

Xem `NOTICE.md`. Dùng cá nhân thì không vướng gì. Nếu đưa app cho người khác dùng, lưu ý HanziLookupJS theo GNU GPL
và CVDICT theo CC BY-SA 4.0.
