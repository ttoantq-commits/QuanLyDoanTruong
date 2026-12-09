-- 026 – Xóa thông báo: xóa từng thông báo (thong_bao_an) hoặc xóa tất cả (thong_bao_doc.xoa_luc).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE thong_bao_doc ADD COLUMN xoa_luc timestamptz;
GRANT UPDATE (xoa_luc) ON thong_bao_doc TO qldt_app;

CREATE TABLE thong_bao_an (
  truong_id     bigint NOT NULL,
  nguoi_dung_id bigint NOT NULL,
  khoa          text   NOT NULL CHECK (length(khoa) <= 400),
  an_luc        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (nguoi_dung_id, khoa),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE thong_bao_an ENABLE ROW LEVEL SECURITY;
ALTER TABLE thong_bao_an FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON thong_bao_an FOR SELECT TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id());
CREATE POLICY p_them ON thong_bao_an FOR INSERT TO qldt_app
  WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id());
CREATE POLICY p_xoa ON thong_bao_an FOR DELETE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id());
GRANT SELECT, INSERT, DELETE ON thong_bao_an TO qldt_app;

RESET ROLE;
