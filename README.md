# Thi đua Đoàn trường

Nền tảng Web quản lý chấm điểm, chốt kết quả và xếp hạng thi đua lớp của Đoàn trường.
Ưu tiên điện thoại, cài được dạng PWA, giao diện tiếng Việt, **nhiều trường dùng chung một hệ thống nhưng dữ liệu tách biệt hoàn toàn**.

Đặc tả gốc: G0_FINAL (đã duyệt 09/12/2026). Điều chỉnh sau duyệt:
- Q7: dữ liệu WinForms (ThiDuaDB) là dữ liệu thử → **không chuyển đổi**, đã bỏ toàn bộ phần chuyển đổi khỏi CSDL.
- Q15: tiêu chí do Đoàn trường tự nhập cho từng năm học: **STT, Tên tiêu chí, Nội dung tiêu chí, Điểm (âm hoặc dương), Ghi chú** (bảng `tieu_chi`).

## Công nghệ

| Thành phần | Lựa chọn | Lý do |
|---|---|---|
| Ứng dụng | Next.js 16 + TypeScript (giao diện và máy chủ trong một dự án) | Một mã nguồn cho điện thoại và máy tính, chạy trên một máy chủ |
| CSDL | PostgreSQL 16, Row-Level Security | Cách ly từng trường ngay trong CSDL; điểm dạng `numeric`, đúng 2 chữ số thập phân |
| Mật khẩu | Argon2id | Băm chậm, có muối |
| Phiên | Lưu ở máy chủ, cookie HttpOnly | Khóa tài khoản/trường có hiệu lực ngay |
| Chạy | Docker Compose (máy chủ trường, sau này VPS) hoặc chạy thẳng trên Windows để thử | |

## Cấu trúc thư mục

```
db/migrations/        Cấu trúc CSDL (chạy bằng npm run db:migrate)
scripts/              Lệnh quản trị: migrate, tạo QTHT, dữ liệu mẫu
src/lib/db/           Lớp truy cập CSDL – mọi truy vấn đặt ngữ cảnh trường
src/lib/services/     Nghiệp vụ (không phụ thuộc giao diện, có kiểm thử)
src/app/              Giao diện và hành động máy chủ
tests/                Kiểm thử tự động (cần PostgreSQL)
```

## Chạy thử trên máy Windows (không cần Docker)

1. Cài **Node.js** bản LTS: https://nodejs.org (bấm Next đến hết).
2. Cài **PostgreSQL 16**: https://www.postgresql.org/download/windows/ → *Download the installer*.
   Khi cài, đặt mật khẩu cho tài khoản `postgres` (chỉ chữ và số) và **ghi lại**. Cổng để mặc định 5432.
3. Tải mã nguồn (nút *Code → Download ZIP* trên GitHub), giải nén.
4. Bấm đúp **`chay-thu.bat`**. Lần đầu nó hỏi mật khẩu `postgres`, rồi tự cài, tạo CSDL, tạo dữ liệu mẫu và chạy.
5. Mở http://localhost:3000

## Chạy bằng Docker (máy chủ trường)

```bash
cp .env.docker.example .env      # rồi sửa 2 mật khẩu
docker compose up -d --build
docker compose exec app node scripts/tao-qtht.js <ten_dang_nhap> "<Họ tên>" <mat_khau>
# (tùy chọn, chỉ để thử) docker compose exec app node scripts/du-lieu-mau.js
```

## Tài khoản mẫu (chỉ khi chạy `du-lieu-mau`)

| Trang | Mã trường | Tên đăng nhập | Mật khẩu |
|---|---|---|---|
| http://localhost:3000/he-thong/dang-nhap (Quản trị hệ thống) | — | `admin` | `matkhau123` |
| http://localhost:3000/dang-nhap | `MINHQUANG` hoặc `GIALAP` | `qtt`, `phutrach`, `doantruong`, `codo1`, `bgh` | `matkhau123` |

## Lệnh cho người phát triển

```bash
npm run db:migrate   # tạo/cập nhật CSDL theo .env
npm run dev          # chạy chế độ phát triển
npm test             # kiểm thử (tự tạo CSDL qldt_kiem_thu; cần postgres/postgres@localhost hoặc TEST_DATABASE_ADMIN_URL)
npm run typecheck && npm run lint
```

## Tiến độ G1

- [x] **Module 1 – Nền tảng**: đăng nhập nhiều trường, Quản trị hệ thống (trường, tài khoản QTT), Quản trị trường (tài khoản, vai trò), đổi mật khẩu, khóa tạm khi sai nhiều lần, nhật ký, cách ly dữ liệu, PWA cơ bản
- [ ] Module 2 – Khai báo năm học: năm học, lớp, tuần, đội cờ đỏ, đợt, ngưỡng điểm, tiêu chí
- [ ] Module 3 – Phân công cờ đỏ và nhập điểm tuần
- [ ] Module 4 – Chốt / mở chốt, xếp hạng tuần và đợt
- [ ] Module 5 – Phản hồi GVCN/BGH, báo cáo, xuất Excel/PDF
