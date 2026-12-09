-- 016 – Cờ đỏ gửi báo cáo tuần của lớp mình chấm; sau khi gửi GVCN lớp đó xem được.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE bao_cao_co_do (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  tuan_id      bigint NOT NULL,
  lop_id       bigint NOT NULL,          -- lớp bị chấm
  gui_luc      timestamptz,              -- NULL = đã thu hồi
  nguoi_gui_id bigint NOT NULL,
  PRIMARY KEY (tuan_id, lop_id),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id) REFERENCES lop (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_gui_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE bao_cao_co_do ENABLE ROW LEVEL SECURITY;
ALTER TABLE bao_cao_co_do FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON bao_cao_co_do FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_them ON bao_cao_co_do FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_sua ON bao_cao_co_do FOR UPDATE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
GRANT SELECT, INSERT ON bao_cao_co_do TO qldt_app;
GRANT UPDATE (gui_luc, nguoi_gui_id) ON bao_cao_co_do TO qldt_app;

RESET ROLE;
