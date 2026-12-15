-- 037 – Mẫu câu chữ báo cáo tuần của trường (học từ báo cáo tuần cũ dạng Word). Một mẫu cho mỗi trường.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE mau_bao_cao (
  truong_id    bigint PRIMARY KEY REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  noi_dung     jsonb NOT NULL,
  ten_tep      text CHECK (ten_tep IS NULL OR length(ten_tep) <= 300),
  nguon        text CHECK (nguon IS NULL OR length(nguon) <= 60000),   -- chữ đọc được từ file (để đối chiếu)
  nguoi_sua_id bigint,
  sua_luc      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (truong_id, nguoi_sua_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE mau_bao_cao ENABLE ROW LEVEL SECURITY;
ALTER TABLE mau_bao_cao FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON mau_bao_cao FOR SELECT TO qldt_app
  USING (truong_id = app_truong_id() AND (app_che_do() = 'TRUONG' OR (app_che_do() = 'HO_TRO' AND ho_tro_hop_le(false))));
CREATE POLICY p_them ON mau_bao_cao FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_sua ON mau_bao_cao FOR UPDATE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_xoa ON mau_bao_cao FOR DELETE TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
GRANT SELECT, INSERT, DELETE ON mau_bao_cao TO qldt_app;
GRANT UPDATE (noi_dung, ten_tep, nguon, nguoi_sua_id, sua_luc) ON mau_bao_cao TO qldt_app;

RESET ROLE;
