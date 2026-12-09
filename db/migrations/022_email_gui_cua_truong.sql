-- 022 – Mỗi trường tự khai báo Gmail riêng để hệ thống gửi thư (quên mật khẩu...).
-- Mật khẩu ứng dụng được mã hóa AES-256-GCM ở tầng ứng dụng trước khi lưu.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE email_gui (
  truong_id    bigint PRIMARY KEY REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  dia_chi      text NOT NULL CHECK (dia_chi ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(dia_chi) <= 254),
  ten_hien_thi text CHECK (length(ten_hien_thi) <= 200),
  mat_khau_mh  bytea NOT NULL,
  sua_luc      timestamptz NOT NULL DEFAULT now(),
  nguoi_sua_id bigint
);
GRANT SELECT, INSERT, UPDATE, DELETE ON email_gui TO qldt_app;

RESET ROLE;
