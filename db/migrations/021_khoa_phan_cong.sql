-- 021 – Khóa phân công từng tuần: đã khóa thì không phân công lại / sửa tay được (đến khi mở khóa).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE tuan ADD COLUMN pc_khoa_luc timestamptz, ADD COLUMN pc_khoa_boi bigint;
GRANT UPDATE (pc_khoa_luc, pc_khoa_boi) ON tuan TO qldt_app;

RESET ROLE;
