-- 013 – Đoàn trường "gửi" báo cáo tuần: trước khi gửi, GVCN chưa xem được báo cáo.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nhan_xet_tuan
  ADD COLUMN gui_luc timestamptz,
  ADD COLUMN nguoi_gui_id bigint,
  ADD FOREIGN KEY (truong_id, nguoi_gui_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT;
GRANT UPDATE (gui_luc, nguoi_gui_id) ON nhan_xet_tuan TO qldt_app;

RESET ROLE;
