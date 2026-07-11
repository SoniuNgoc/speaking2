# VSTEP Speaking cho Ngọc – Gemini Free trên Vercel

Bản này giữ nguyên nội dung của bản web gần nhất: 23 bộ đề, ngân hàng chủ đề, nền hồng, chọn Part tự do, ghi âm, đồng hồ, bản dịch/gợi ý ẩn, lịch sử, chấm offline và AI sửa chi tiết.

## AI đang dùng
- Gemini API qua Vercel Function.
- Biến bắt buộc: `GEMINI_API_KEY`.
- Mô hình mặc định: `gemini-2.5-flash`.
- Mô hình dự phòng: `gemini-2.5-flash-lite`.
- Không cần `OPENAI_API_KEY`.

## Cài đặt
Đọc file `HUONG_DAN_GEMINI_FREE.md`.

## Lưu ý
- Phần chấm offline vẫn hoạt động khi Gemini hết lượt hoặc mất kết nối.
- Web chỉ gửi đề bài, bản chép lời và số liệu luyện tập tới Gemini; bản ghi âm không được gửi trong phiên bản này.
- Không đưa API key vào GitHub, `app.js` hoặc `index.html`.
