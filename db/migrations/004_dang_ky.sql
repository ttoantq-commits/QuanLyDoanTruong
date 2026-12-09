-- 004 – Tự đăng ký trường: người đăng ký (email hoặc Google) trở thành Quản trị trường đầu tiên.
-- Bảng ánh xạ email/Google → tài khoản trong trường. Mật khẩu vẫn nằm ở nguoi_dung (một nơi duy nhất).
-- Bảng không bật RLS vì phải tra trước khi biết trường (giống truong, phien_dang_nhap); chỉ chứa email + khóa.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE tai_khoan_chu (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254),
  google_sub    text UNIQUE CHECK (google_sub IS NULL OR length(google_sub) <= 255),
  truong_id     bigint NOT NULL REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  nguoi_dung_id bigint NOT NULL,
  ip            inet,
  tao_luc       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX tai_khoan_chu_email_uq ON tai_khoan_chu (lower(email));
CREATE INDEX tai_khoan_chu_ip_ix ON tai_khoan_chu (ip, tao_luc);

GRANT SELECT, INSERT ON tai_khoan_chu TO qldt_app;
GRANT UPDATE (google_sub) ON tai_khoan_chu TO qldt_app;


RESET ROLE;
