-- 031 – Một email Google chỉ gắn với một tài khoản trong toàn hệ thống (kể cả khác trường; RLS không che được chỉ mục duy nhất).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
CREATE UNIQUE INDEX xac_minh_email_email_uq ON xac_minh_email (email);
RESET ROLE;
