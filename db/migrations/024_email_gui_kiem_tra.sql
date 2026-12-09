-- 024 – Ghi lại lúc Gmail gửi thư được kiểm tra gửi thành công (hiện dấu tích xanh).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
ALTER TABLE email_gui ADD COLUMN da_kiem_tra_luc timestamptz;
RESET ROLE;
