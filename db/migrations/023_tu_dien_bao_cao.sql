-- 023 – Báo cáo tuần tự điền: chú thích cuối báo cáo (họ tên – lớp) và bản tự động lần trước (để giữ dòng Đoàn tự nhập).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nhan_xet_tuan ADD COLUMN chu_thich text CHECK (length(chu_thich) <= 20000), ADD COLUMN tu_dong jsonb;
GRANT UPDATE (chu_thich, tu_dong) ON nhan_xet_tuan TO qldt_app;

RESET ROLE;
