-- 027 – Nhập điểm tổng kết trực tiếp (các tuần đã tổng kết trên giấy): điểm này thay cho điểm tính từ ghi nhận.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE diem_tuan ADD COLUMN nhap_truc_tiep boolean NOT NULL DEFAULT false;

RESET ROLE;
