-- 028 – Tùy chọn theo năm học: cờ đỏ vi phạm bị trừ điểm gấp đôi. Ghi nhận lưu cờ gap_doi để hiển thị rõ.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nam_hoc ADD COLUMN co_do_tru_gap_doi boolean NOT NULL DEFAULT false;
GRANT UPDATE (co_do_tru_gap_doi) ON nam_hoc TO qldt_app;

ALTER TABLE ghi_nhan ADD COLUMN gap_doi boolean NOT NULL DEFAULT false;

RESET ROLE;
