-- 015 – Chuông thông báo: thời điểm mỗi người xem thông báo lần cuối (thông báo được tính từ dữ liệu sẵn có).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE thong_bao_doc (
  truong_id     bigint NOT NULL,
  nguoi_dung_id bigint NOT NULL PRIMARY KEY,
  xem_luc       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE thong_bao_doc ENABLE ROW LEVEL SECURITY;
ALTER TABLE thong_bao_doc FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON thong_bao_doc FOR SELECT TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id());
CREATE POLICY p_them ON thong_bao_doc FOR INSERT TO qldt_app
  WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id());
CREATE POLICY p_sua ON thong_bao_doc FOR UPDATE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id())
  WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG' AND nguoi_dung_id = app_nguoi_dung_id());
GRANT SELECT, INSERT ON thong_bao_doc TO qldt_app;
GRANT UPDATE (xem_luc) ON thong_bao_doc TO qldt_app;

RESET ROLE;
