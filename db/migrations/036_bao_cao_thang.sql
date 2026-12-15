-- 036 – Báo cáo tháng: khóa kỳ 'THANG:YYYY-MM' (tuần thuộc tháng theo ngày Thứ 2 của tuần).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE bao_cao_gui DROP CONSTRAINT bao_cao_gui_khoa_check;
ALTER TABLE bao_cao_gui ADD CONSTRAINT bao_cao_gui_khoa_check CHECK (khoa ~ '^(DOT:[0-9]+|THANG:[0-9]{4}-[0-9]{2}|HK1|HK2|NAM)$');
ALTER TABLE nhan_xet_ky DROP CONSTRAINT nhan_xet_ky_khoa_check;
ALTER TABLE nhan_xet_ky ADD CONSTRAINT nhan_xet_ky_khoa_check CHECK (khoa ~ '^(DOT:[0-9]+|THANG:[0-9]{4}-[0-9]{2}|HK1|HK2|NAM)$');

RESET ROLE;
