-- 032 – Quản trị hệ thống đăng nhập bằng email (mật khẩu hoặc Google) ngay ở trang đăng nhập chung; quên mật khẩu qua email.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE quan_tri_he_thong ADD COLUMN email text
  CHECK (email IS NULL OR (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254));
CREATE UNIQUE INDEX qtht_email_uq ON quan_tri_he_thong (lower(email));

-- Hai tài khoản quản trị hệ thống theo yêu cầu chủ hệ thống; mật khẩu mặc định phải đổi ở lần đăng nhập đầu.
INSERT INTO quan_tri_he_thong (ten_dang_nhap, ho_ten, email, mat_khau_bam, phai_doi_mk)
SELECT v.ten, 'Quản trị hệ thống', v.email,
       '$argon2id$v=19$m=19456,t=2,p=1$kU7z5sOCjzRkP35FlU0XVg$4Ix3jI2BGgXjfS4KXJUEpM3jiiYnxqQ9BE7E90hNksg', true
  FROM (VALUES ('ttoan.tq', 'ttoan.tq@gmail.com'), ('manhtoan.tq', 'manhtoan.tq@gmail.com')) v(ten, email)
 WHERE NOT EXISTS (SELECT 1 FROM quan_tri_he_thong q WHERE lower(q.ten_dang_nhap) = v.ten OR lower(q.email) = v.email);

CREATE TABLE dat_lai_mk_qtht (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ma_bam_token bytea NOT NULL UNIQUE,
  qtht_id      bigint NOT NULL REFERENCES quan_tri_he_thong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  email        text NOT NULL,
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  het_han_luc  timestamptz NOT NULL,
  dung_luc     timestamptz,
  ip           inet
);
CREATE INDEX dlmk_qtht_ix ON dat_lai_mk_qtht (qtht_id, tao_luc);
GRANT SELECT, INSERT ON dat_lai_mk_qtht TO qldt_app;
GRANT UPDATE (dung_luc) ON dat_lai_mk_qtht TO qldt_app;
RESET ROLE;
