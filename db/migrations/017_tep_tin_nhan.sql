-- 017 – Ảnh / file đính kèm tin nhắn (lưu trong CSDL; ảnh đã nén ở trình duyệt, mỗi tệp ≤ 3 MB).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE tep_tin_nhan (
  truong_id   bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tin_nhan_id bigint NOT NULL REFERENCES tin_nhan (id) ON DELETE CASCADE,
  ten         text NOT NULL CHECK (length(ten) BETWEEN 1 AND 200),
  loai        text NOT NULL CHECK (length(loai) <= 100),
  kich_thuoc  int NOT NULL CHECK (kich_thuoc BETWEEN 1 AND 3145728),
  du_lieu     bytea NOT NULL,
  tao_luc     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tep_tin_nhan_tn_ix ON tep_tin_nhan (tin_nhan_id);
ALTER TABLE tep_tin_nhan ENABLE ROW LEVEL SECURITY;
ALTER TABLE tep_tin_nhan FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON tep_tin_nhan FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_them ON tep_tin_nhan FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
GRANT SELECT, INSERT ON tep_tin_nhan TO qldt_app;

RESET ROLE;
