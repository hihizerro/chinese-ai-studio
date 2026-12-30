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

## Viết tay và bút thuận

- Bấm **Viết tay** cạnh ô tra. Viết sai thứ tự nét, dính nét hay hơi méo vẫn nhận ra; chữ đã có trong ô tra giúp đoán chữ kế tiếp.
- Viết sai bút thuận thì app chỉ ra nét sai, bấm **Xem mẫu** để xem cách viết. Tắt nhắc trong Cài đặt.
- Trong trang của mỗi từ, mục **Bút thuận** cho xem từng nét và tập viết; sai nét nào được nhắc ngay nét đó.

Bút thuận theo chuẩn Trung Quốc đại lục, có cho 9.574 chữ. Tất cả chạy trên máy, dùng được khi mất mạng.

## Tự thêm từ

Trong app: **Sổ tay › Thêm từ của bạn**, hoặc bấm **Thêm vào từ điển** khi tra một từ chưa có. Pinyin, Hán Việt và phồn thể
được điền sẵn, bạn chỉ cần gõ nghĩa. Từ đã có thì mở từ đó rồi bấm **Thêm nghĩa của bạn**. Các từ này nằm trên máy bạn và đi kèm tệp sao lưu.

Muốn từ có sẵn cho mọi máy thì thêm vào `data/bo-sung.csv` như bên dưới.

## Sửa dữ liệu

| Tệp | Dùng để |
|---|---|
| `data/hieu-chinh.csv` | Sửa âm Hán Việt của một chữ (theo Pinyin) hoặc cả từ |
| `data/cach-doc.csv` | Chọn cách đọc mặc định cho từ có nhiều cách đọc |
| `data/bo-sung.csv` | Thêm từ mà CVDICT thiếu. Để trống phồn thể, Pinyin thì máy tự suy; các nghĩa cách nhau bằng `/` |
| `data/wikipedia.tsv` | Tên riêng, thuật ngữ từ Wikipedia. Do `npm run loc-wikipedia` tạo, không sửa tay |

Nét chữ và bộ nhận diện chữ viết tay nằm trong `public/data/net.bin`, do `npm run hoc-nhan-dien` tạo (khoảng một phút, in kèm bảng điểm).

Sửa xong chạy `npm run ghep-tu-dien` rồi `npm run build`. Muốn tải bản mới của các nguồn, chạy `npm run tai-du-lieu` trước.

## Kiểm thử

- `npm test`: tra cứu, Pinyin, tách câu, nhận diện chữ viết tay và bút thuận trên dữ liệu thật.
- `npm run test:e2e`: thử giao diện bằng Microsoft Edge (cần `npm run build` trước).

## Giấy phép

Xem `NOTICE.md`. Dùng cá nhân thì không vướng gì. Nếu đưa app cho người khác dùng, lưu ý CVDICT và Wikipedia theo CC BY-SA 4.0,
dữ liệu nét chữ theo Arphic Public License.
