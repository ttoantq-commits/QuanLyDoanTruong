-- 034 – Xã/phường của trường (dưới tỉnh; không còn cấp huyện). Báo cáo dùng xã/phường làm địa danh.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
ALTER TABLE to_chuc ADD COLUMN xa_phuong text CHECK (xa_phuong IS NULL OR length(xa_phuong) <= 100);
GRANT UPDATE (xa_phuong) ON to_chuc TO qldt_app;
RESET ROLE;
