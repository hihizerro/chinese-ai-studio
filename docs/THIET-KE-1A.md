# Chinese AI Studio: thiết kế giai đoạn 1A

Ngày: 29/12/2026. Trạng thái: đã duyệt và làm xong 1A kèm viết tay để tra từ; còn hai mục chưa kiểm chứng ở phần 8.

## 1. Quyết định đã chốt

| Câu hỏi | Trả lời | Hệ quả |
|---|---|---|
| Mục đích | Dùng cá nhân | Bỏ tài khoản, phân quyền, trang quản trị, giới hạn lượt |
| Ngân sách | 0 đồng | Không gọi AI hay dịch vụ giọng nói trả phí; không có máy chủ |
| Nghĩa Việt do AI dịch | Chấp nhận | Luôn kèm nhãn "Dịch máy, chưa xác minh" |

## 2. Phạm vi 1A

**Có:**
- Tra bằng chữ Hán giản/phồn thể, Pinyin (có dấu, không dấu, dạng số), tiếng Việt (có dấu, không dấu) và âm Hán Việt.
- Trang kết quả: chữ giản/phồn, Pinyin có dấu, Hán Việt, nghĩa Việt, từ loại, bộ thủ, số nét, cấp HSK, ví dụ, nguồn của từng phần.
- Nhập câu tiếng Trung: tách từ, phiên âm từng từ, bấm vào từ để tra.
- Nghe bằng giọng tiếng Trung có sẵn trên thiết bị.
- Lưu từ, ghi chú, lịch sử tra cứu; xuất/nhập file JSON.
- Cài như ứng dụng (PWA), dùng được khi mất mạng, giao diện sáng/tối.

- Viết tay để tra từ (chuyển từ 1B lên theo yêu cầu).
- Bút thuận: xem từng nét, tập viết, nhắc khi viết sai (thêm 31/12/2026 theo yêu cầu).

**Chưa có, và sẽ không đặt nút giả:** flashcard, dịch câu, camera, microphone, AI Tutor.

## 3. Kiến trúc

```
Lúc build (chạy trên máy bạn, một lần mỗi khi cập nhật dữ liệu)
  Nguồn dữ liệu gốc -> script ghép và kiểm tra -> file từ điển nén + bảng nguồn

Lúc chạy (hoàn toàn trong trình duyệt)
  Giao diện React  <->  Web Worker (giữ từ điển trong bộ nhớ, tìm và xếp hạng)
        |
        +-> IndexedDB: từ đã lưu, ghi chú, lịch sử, cài đặt
        +-> Service worker: lưu sẵn app và từ điển để dùng offline
        +-> Giọng đọc của thiết bị
```

Đề bài gốc yêu cầu PostgreSQL và FastAPI/Node.js. Bản này bỏ cả hai vì dùng cá nhân, 0 đồng và không cần thiết. Số đo trên CVDICT, chạy bằng Node trên máy phát triển:

| Phép đo | Kết quả |
|---|---|
| Kích thước từ điển nén | 3,8 MB (chỉ CVDICT); bản ghép đủ Hán Việt, tần suất, HSK là 4,8 MB |
| Dựng chỉ mục khi mở app | khoảng 0,3 giây |
| Một lần tra (trung vị) | 0,8 đến 11,3 ms |

Điện thoại sẽ chậm hơn và cần đo lại trên máy thật.

**Công nghệ:** Vite, React, TypeScript, Tailwind CSS, vite-plugin-pwa; Vitest cho logic, Playwright cho giao diện.

## 4. Nguồn dữ liệu

| Dữ liệu | Nguồn | Giấy phép | Đo được | Giới hạn |
|---|---|---|---|---|
| Từ, Pinyin, nghĩa Việt | CVDICT | CC BY-SA 4.0 | 122.597 mục | Phần lớn do GPT-4o dịch; cập nhật lần cuối 02/2025 |
| Hán Việt theo Pinyin | hanviet-pinyin-wordlist | MIT | Đủ âm cho mọi chữ ở 98,4% mục từ | Chỉ có chữ phồn thể; chưa đo độ chính xác |
| Tần suất, tách từ | jieba | MIT | Có ở 72,2% mục từ | Tần suất theo mặt chữ, không theo cách đọc |
| Từ loại | complete-hsk-vocabulary, dự phòng jieba | MIT | 11.470 từ HSK | jieba gán nhãn thô; chỉ hiện nhãn rõ nghĩa |
| Cấp HSK | complete-hsk-vocabulary | MIT | 99,7% số từ HSK có trong CVDICT | Có ba bộ nhãn old, new, newest; "newest" là đề cương 2026 do cộng đồng tổng hợp |
| Bộ thủ, số nét, tần suất từng cách đọc | Unihan 18.0 | Giấy phép Unicode | 14.546 chữ có bộ và số nét | Không dùng trường tiếng Việt: chỉ phủ 56,2% và lẫn âm Nôm |
| Bút thuận, nét chuẩn | Make Me a Hanzi | Arphic Public License | 9.574 chữ | Theo chuẩn đại lục; nét rút từ chữ bút lông nên app gọt phần nhấn bút |
| Câu ví dụ Trung–Việt | Tatoeba | CC BY 2.0 (xác nhận lại khi tích hợp) | 798 cặp, phủ 37,9% của 3.000 từ phổ biến | Rất ít; nhiều từ sẽ hiện "Chưa có ví dụ" |

Script build tạo file `NOTICE` ghi tên nguồn, phiên bản, ngày tải và giấy phép. App có trang "Nguồn dữ liệu" hiển thị cùng nội dung.

**Bảng hiệu chỉnh.** File `data/hieu-chinh.csv` ghi đè dữ liệu gốc khi sai hoặc thiếu, mỗi dòng có lý do. Hiện có 9 dòng, đối chiếu với Wiktionary. File `data/cach-doc.csv` chọn cách đọc mặc định cho 34 từ đa âm như 不是, 结果.

## 4b. Nhận diện chữ viết tay

Bản đầu dùng HanziLookupJS. Thư viện đó so nét theo đúng thứ tự, và coi mỗi răng cưa của nét viết chậm là một chỗ gập, nên với chữ người thật viết chỉ đúng 2–6%.
Từ 31/12/2026 app dùng bộ nhận diện riêng (`src/lib/net.ts`), chạy trong Web Worker:

1. Làm mượt nét, đưa chữ về cùng cỡ theo tâm và độ trải của mực.
2. Lọc còn 100 ứng viên bằng véc-tơ hướng nét 8×8×8, chiếu xuống 64 chiều (LDA). Bước này không phụ thuộc thứ tự và số nét.
3. Ghép từng nét với nét mẫu (thuật toán Hungary), có co giãn theo bố cục, thử gộp nét khi người viết dính hoặc tách nét.
4. Xếp hạng bằng trọng số đã học, cộng độ thông dụng và chữ đứng trước.

| Bộ chữ do người thật viết (Tegaki, 176 mẫu mỗi bộ) | HanziLookupJS | Bộ mới, đúng ngay chữ đầu | Có trong 12 gợi ý |
|---|---|---|---|
| Người học (có dùng khi tinh chỉnh) | 2,3% | 96,6% | 98,3% |
| Người bản ngữ (chỉ dùng để kiểm) | 5,7% | 98,3% | 99,4% |

Hai bộ này chỉ có 44 chữ khác nhau, nên coi là dấu hiệu tốt chứ chưa phải con số cho mọi chữ. Bảng điểm trên 3.361 chữ Tomoe có bóp méo in ra khi chạy `npm run hoc-nhan-dien`.

Phần bắt lỗi bút thuận (`src/lib/but-thuan.ts`), đo trên 967 chữ bóp méo như tay người viết: viết đúng không bị báo oan lần nào (viết rất ẩu thì 0,2%), đảo hai nét liền nhau bắt được 94%, viết ngược chiều 95%, dính hai nét 91%.

## 5. Mô hình dữ liệu

**Từ điển (chỉ đọc)**
- `MucTu`: id, giản thể, phồn thể, pinyin dạng số, danh sách nghĩa, tần suất, từ loại, cấp HSK theo từng phiên bản, cờ tên riêng.
- `ChuHan`: chữ, bộ thủ, số nét, danh sách cặp (pinyin, âm Hán Việt).
- `ViDu`: câu Trung, câu Việt, mã câu Tatoeba.

**Cá nhân (IndexedDB)**
- `TuDaLuu`: khóa (phồn thể + pinyin), ghi chú, ví dụ tự thêm, nhãn, ngày lưu.
- `LichSu`: nội dung tra, thời điểm.
- `CaiDat`: giản/phồn ưu tiên, cỡ chữ, sáng/tối, giọng, tốc độ đọc (lưu ở localStorage để không nháy giao diện khi mở).

Khóa của từ đã lưu không dùng id, để cập nhật từ điển không làm mất từ của bạn.

## 6. Quy tắc tra cứu

1. Chuẩn hóa Unicode, khoảng trắng và chữ hoa.
2. Có chữ Hán: tìm khớp nguyên từ; nếu không có thì tách từ và hiện từng từ.
3. Chữ Latin: tìm song song Pinyin, Hán Việt và tiếng Việt, rồi chia kết quả thành ba nhóm. App không đoán thay bạn, vì "ma" hay "hai" hợp lệ ở cả ba.
4. Có dấu thanh hoặc số thanh thì lọc đúng thanh; không có thì hiện mọi thanh.
5. Tiếng Việt khớp theo nguyên từ. Khớp chuỗi con khiến "hoc" ra 5.136 kết quả.
6. Xếp hạng: khớp trọn vẹn, rồi khớp phần đầu, rồi tần suất; tên riêng xếp sau.
7. Gộp các mục trùng chữ và cách đọc. Chữ nhiều cách đọc hiện từng cách đọc riêng, kèm nghĩa riêng.
8. Âm Hán Việt của từ ghép chọn theo Pinyin của từng chữ trong từ. Khi còn nhiều âm, hiện âm đầu và cho xem các âm khác.

**Phiên âm câu** dựa vào cách đọc của từ sau khi tách. Chữ đơn nhiều âm có thể sai, nên app đánh dấu và cho bấm để đổi. Pinyin hiển thị thanh gốc theo từ điển, có ghi chú biến điệu cho 不, 一 và hai thanh 3 liền nhau.

## 7. Giao diện

- **Trang tra cứu:** ô tìm lớn ở giữa, gợi ý khi gõ, lịch sử gần đây.
- **Trang chi tiết:** chữ Hán lớn; nút nghe, chép, lưu ngay bên cạnh; nghĩa kèm nhãn nguồn.
- **Trang câu:** từng từ có Pinyin phía trên, bấm để mở chi tiết.
- **Sổ tay:** tìm, lọc theo nhãn, sửa ghi chú, xuất/nhập.
- **Cài đặt và nguồn dữ liệu.**

Máy tính dùng thanh điều hướng bên trái, điện thoại dùng thanh dưới. Nếu thiết bị không có giọng tiếng Trung, nút nghe bị tắt và có hướng dẫn cài giọng.

## 8. Tiêu chí nghiệm thu 1A

- [x] `ni3 hao3`, `nǐ hǎo`, `ni hao`, `nihao`, `你好` đều ra 你好, nǐ hǎo, nhĩ hảo, xin chào.
- [x] `xin chào` và `xin chao` ra 你好, 您好 và các cách chào khác.
- [x] `shi` ra nhiều ứng viên, 是 đứng đầu, 时/事/使 nằm trong nhóm đầu.
- [x] 行, 长, 乐, 中 hiện đủ các cách đọc với âm Hán Việt tương ứng.
- [x] `học` tìm được 学 qua cả nghĩa Việt lẫn âm Hán Việt.
- [x] Nhập 我在银行工作: 银行 được phiên là yín háng, không phải yín xíng.
- [ ] Bấm nghe phát ra tiếng thật. Chưa nghe được vì máy phát triển không có giọng Trung; phần báo lỗi và chọn giọng đã kiểm thử.
- [x] Viết tay bằng chuột và cảm ứng giả lập: 十, 人, 中, 大, 国 đều được nhận ngay chữ đầu, kể cả viết chậm có răng cưa và sai thứ tự nét; bỏ nét, xóa, ghép nhiều chữ.
- [x] Bút thuận: nhắc đúng nét sai trên bảng viết và khi tập viết; tắt được trong Cài đặt.
- [ ] Viết tay và tốc độ tra trên điện thoại thật.
- [x] Lưu từ, đóng app, mở lại vẫn còn; xuất rồi nhập lại không mất hay trùng.
- [x] Ngắt mạng vẫn tra được và mở được sổ tay.
- [x] Không cuộn ngang ở 320, 375, 768, 1024, 1440 px.
- [x] Mỗi nghĩa dịch máy đều có nhãn.

## 9. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Trình duyệt, nhất là trên iOS, có thể xóa dữ liệu web lâu không dùng | Xin quyền lưu bền vững, hiện ngày sao lưu gần nhất, nhắc xuất JSON |
| Nghĩa hoặc âm Hán Việt sai | Bảng hiệu chỉnh; nhãn nguồn trên từng mục |
| Ít câu ví dụ | Cho tự thêm ví dụ; có thể bổ sung ví dụ do AI soạn sẵn lúc build, có nhãn riêng |
| Giọng đọc khác nhau giữa các máy | Liệt kê giọng thật tìm thấy, cho nghe thử |

## 10. Chi phí

Phát triển và chạy trên máy tính: 0 đồng. Để cài lên điện thoại, app cần một địa chỉ HTTPS; hosting tĩnh có gói miễn phí (Cloudflare Pages, GitHub Pages), hạn mức sẽ kiểm tra lại lúc triển khai. Không đưa gì lên mạng khi bạn chưa đồng ý.

## 11. Lộ trình điều chỉnh theo 0 đồng

| Giai đoạn | Nội dung | Cách làm miễn phí |
|---|---|---|
| 1B | Luyện nét, flashcard SRS | Hanzi Writer |
| 1B | Dịch câu | Bộ dịch có sẵn trong Chrome, hỗ trợ tiếng Trung và tiếng Việt: máy tính từ bản 138, Android từ bản 161. Chất lượng chưa thử; trình duyệt khác báo không hỗ trợ |
| 2 | Camera/OCR, nói thành chữ | OCR chạy trong trình duyệt; nhận giọng nói của trình duyệt. Cần khảo sát thêm |
| 2 | Đồng bộ thiết bị | Chuyển file JSON thay cho tài khoản |
| 3 | HSK, luyện nghe, kiểm tra, thống kê | Sinh bài từ dữ liệu có sẵn |
| 3 | AI Tutor | Nút chép câu hỏi soạn sẵn để dán vào ứng dụng AI bạn đang dùng |

**Bỏ khỏi kế hoạch:** đăng nhập, chấm điểm thanh điệu, quản trị nhà cung cấp AI.

## 12. Nguồn tham khảo

- CVDICT: https://github.com/ph0ngp/CVDICT
- hanviet-pinyin-wordlist: https://github.com/ph0ngp/hanviet-pinyin-wordlist
- jieba: https://github.com/fxsjy/jieba
- complete-hsk-vocabulary: https://github.com/drkameleon/complete-hsk-vocabulary
- Unihan: https://www.unicode.org/reports/tr38/
- Tatoeba: https://tatoeba.org/en/downloads
- Make Me a Hanzi: https://github.com/skishore/makemeahanzi
- Tomoe (mẫu huấn luyện): https://sourceforge.net/projects/zinnia/
- Tegaki (mẫu kiểm tra): https://github.com/tegaki/tegaki
- Hanzi Writer: https://github.com/chanind/hanzi-writer
- Bộ dịch trong Chrome: https://developer.chrome.com/docs/ai/translator-api
- Chính sách lưu trữ của WebKit: https://webkit.org/?p=14403
