-- 014 – Đánh dấu báo cáo theo kỳ (đợt thi đua, học kỳ, năm học) đã gửi cho GVCN.
-- khoa: 'DOT:<id>' | 'HK1' | 'HK2' | 'NAM'. Báo cáo tuần dùng nhan_xet_tuan.gui_luc.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE bao_cao_gui (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  khoa         text NOT NULL CHECK (khoa ~ '^(DOT:[0-9]+|HK1|HK2|NAM)$'),
  gui_luc      timestamptz,
  nguoi_gui_id bigint NOT NULL,
  PRIMARY KEY (truong_id, nam_hoc_id, khoa),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_gui_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE bao_cao_gui ENABLE ROW LEVEL SECURITY;
ALTER TABLE bao_cao_gui FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON bao_cao_gui FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_them ON bao_cao_gui FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_sua ON bao_cao_gui FOR UPDATE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
GRANT SELECT, INSERT ON bao_cao_gui TO qldt_app;
GRANT UPDATE (gui_luc, nguoi_gui_id) ON bao_cao_gui TO qldt_app;

RESET ROLE;
