-- 006 – Thông tin chi tiết học sinh (nhập từ file Excel): ngày sinh, giới tính, CCCD, địa chỉ, đoàn viên, chỗ ở, ghi chú.
-- CCCD là dữ liệu cá nhân nhạy cảm: ứng dụng chỉ trả về cho người quản lý danh sách (PT, ĐT, QTT, GVCN lớp đó).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE hoc_sinh
  ADD COLUMN ngay_sinh date,
  ADD COLUMN gioi_tinh text CHECK (gioi_tinh IS NULL OR gioi_tinh IN ('Nam','Nữ')),
  ADD COLUMN cccd      text CHECK (cccd IS NULL OR cccd ~ '^\d{9}$|^\d{12}$'),
  ADD COLUMN dia_chi   text CHECK (dia_chi IS NULL OR length(dia_chi) <= 300),
  ADD COLUMN doan_vien boolean,
  ADD COLUMN cho_o     text CHECK (cho_o IS NULL OR length(cho_o) <= 100),
  ADD COLUMN ghi_chu   text CHECK (ghi_chu IS NULL OR length(ghi_chu) <= 500);

GRANT UPDATE (ngay_sinh, gioi_tinh, cccd, dia_chi, doan_vien, cho_o, ghi_chu) ON hoc_sinh TO qldt_app;

RESET ROLE;
