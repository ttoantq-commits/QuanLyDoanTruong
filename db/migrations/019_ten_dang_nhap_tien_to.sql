-- 019 – Tên đăng nhập gắn mã trường: <mã trường viết thường>.<tên>, ví dụ c3mq.nguyenvanan.
-- Đổi tên các tài khoản cũ chưa có tiền tố (bỏ qua nếu trùng tên đã có).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nguoi_dung NO FORCE ROW LEVEL SECURITY;
UPDATE nguoi_dung n
   SET ten_dang_nhap = left(lower(t.ma) || '.' || n.ten_dang_nhap, 50)
  FROM truong t
 WHERE t.id = n.truong_id
   AND lower(n.ten_dang_nhap) NOT LIKE lower(t.ma) || '.%'
   AND NOT EXISTS (SELECT 1 FROM nguoi_dung k WHERE k.truong_id = n.truong_id
                     AND lower(k.ten_dang_nhap) = lower(t.ma) || '.' || lower(n.ten_dang_nhap));
ALTER TABLE nguoi_dung FORCE ROW LEVEL SECURITY;
RESET ROLE;
