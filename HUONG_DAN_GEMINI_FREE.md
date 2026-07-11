# HƯỚNG DẪN DÙNG GEMINI FREE TRÊN VERCEL

## 1. Đưa đúng mã nguồn lên GitHub
- Mở thư mục này sau khi giải nén.
- Upload TOÀN BỘ file và thư mục bên trong lên repository GitHub.
- `index.html`, `app.js`, `vercel.json`, `package.json` và thư mục `api` phải nằm ngay ở gốc repository.
- Không để toàn bộ chúng nằm sâu thêm trong một thư mục con.

## 2. Tạo API key Gemini
- Mở Google AI Studio.
- Chọn Get API key hoặc API keys.
- Chọn Create API key.
- Sao chép khóa được tạo. Không đăng khóa lên GitHub hoặc gửi công khai.

## 3. Thêm biến môi trường trong Vercel
Trong project Vercel, bấm `Environment Variables` ở thanh bên trái.

Thêm biến bắt buộc:
- Name: `GEMINI_API_KEY`
- Value: khóa Gemini vừa sao chép
- Chọn Production, Preview, Development

Có thể thêm hai biến tùy chọn:
- `GEMINI_MODEL` = `gemini-2.5-flash`
- `GEMINI_FALLBACK_MODEL` = `gemini-2.5-flash-lite`

## 4. Deploy lại
- Vào `Deployments`.
- Mở dấu ba chấm của bản mới nhất.
- Chọn `Redeploy`.
- Chờ trạng thái `Ready`.

## 5. Kiểm tra
- Mở web và nhấn Ctrl + F5.
- Chọn một đề, nhập hoặc thu âm bài trả lời rồi nộp.
- Kết quả offline hiện trước; kết quả Gemini hiện sau.

## Lỗi thường gặp
- 404 ở trang chủ: file `index.html` không nằm ở gốc repository hoặc Root Directory của Vercel chọn sai.
- AI is not configured: thiếu `GEMINI_API_KEY` hoặc chưa Redeploy.
- 429/quota: đã chạm giới hạn miễn phí; đợi hạn mức được làm mới rồi thử lại.
- 403/API key invalid: khóa sai, bị xóa, hoặc project Google chưa cho phép dùng Gemini API.
