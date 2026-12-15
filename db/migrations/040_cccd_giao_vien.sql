-- CCCD cho giáo viên (dùng làm tên đăng nhập mặc định, tránh nhầm người trùng tên).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
ALTER TABLE giao_vien ADD COLUMN IF NOT EXISTS cccd text CHECK (cccd IS NULL OR cccd ~ '^\d{12}$');
CREATE UNIQUE INDEX IF NOT EXISTS giao_vien_cccd_uq ON giao_vien (nam_hoc_id, cccd) WHERE cccd IS NOT NULL;
GRANT UPDATE (cccd) ON giao_vien TO qldt_app;
CREATE INDEX IF NOT EXISTS hoc_sinh_cccd_ix ON hoc_sinh (nam_hoc_id, cccd) WHERE cccd IS NOT NULL;
RESET ROLE;
