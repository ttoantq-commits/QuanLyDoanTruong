-- 020 – Mỗi tài khoản có thể gắn một email (dùng để đăng nhập và lấy lại mật khẩu qua email).
-- Dùng lại bảng tai_khoan_chu (email → tài khoản), thêm mã đặt lại mật khẩu dùng một lần.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE UNIQUE INDEX tai_khoan_chu_nd_uq ON tai_khoan_chu (nguoi_dung_id);
GRANT UPDATE (email) ON tai_khoan_chu TO qldt_app;
GRANT DELETE ON tai_khoan_chu TO qldt_app;

CREATE TABLE dat_lai_mat_khau (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ma_bam_token  bytea NOT NULL UNIQUE,
  truong_id     bigint NOT NULL REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  nguoi_dung_id bigint NOT NULL,
  email         text NOT NULL,
  tao_luc       timestamptz NOT NULL DEFAULT now(),
  het_han_luc   timestamptz NOT NULL,
  dung_luc      timestamptz,
  ip            inet,
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX dlmk_nd_ix ON dat_lai_mat_khau (nguoi_dung_id, tao_luc);
CREATE INDEX dlmk_ip_ix ON dat_lai_mat_khau (ip, tao_luc);
GRANT SELECT, INSERT ON dat_lai_mat_khau TO qldt_app;
GRANT UPDATE (dung_luc) ON dat_lai_mat_khau TO qldt_app;

RESET ROLE;
