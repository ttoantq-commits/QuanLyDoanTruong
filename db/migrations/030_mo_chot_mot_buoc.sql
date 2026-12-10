-- 030 – Theo yêu cầu người dùng (10/12/2026): quản trị (Phụ trách thi đua, Đoàn trường, Quản trị trường)
-- tự chốt / mở chốt tuần, không cần người thứ hai xác nhận. Mở chốt vẫn bắt buộc lý do và ghi nhật ký.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE mo_chot DROP CONSTRAINT IF EXISTS mo_chot_check2;
ALTER TABLE mo_chot DROP CONSTRAINT IF EXISTS mo_chot_check3;
ALTER TABLE mo_chot DROP CONSTRAINT IF EXISTS mo_chot_vai_tro_de_nghi_check;
ALTER TABLE mo_chot DROP CONSTRAINT IF EXISTS mo_chot_vai_tro_xac_nhan_check;
ALTER TABLE mo_chot ADD CONSTRAINT mo_chot_vai_tro_de_nghi_check CHECK (vai_tro_de_nghi IN ('PHU_TRACH','DOAN_TRUONG','QUAN_TRI_TRUONG'));
ALTER TABLE mo_chot ADD CONSTRAINT mo_chot_vai_tro_xac_nhan_check CHECK (vai_tro_xac_nhan IN ('PHU_TRACH','DOAN_TRUONG','QUAN_TRI_TRUONG'));
ALTER TABLE ket_qua_tuan_phien_ban DROP CONSTRAINT IF EXISTS ket_qua_tuan_phien_ban_chot_vai_tro_check;
ALTER TABLE ket_qua_tuan_phien_ban ADD CONSTRAINT ket_qua_tuan_phien_ban_chot_vai_tro_check CHECK (chot_vai_tro IN ('PHU_TRACH','DOAN_TRUONG','QUAN_TRI_TRUONG'));

RESET ROLE;
