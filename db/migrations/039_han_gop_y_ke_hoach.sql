-- Thời gian nhận góp ý kế hoạch tuần đến (giờ:phút ngày/tháng/năm). Hết hạn thì không nhận góp ý mới.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
ALTER TABLE ke_hoach_tuan ADD COLUMN han_gop_y timestamptz;
GRANT UPDATE (han_gop_y) ON ke_hoach_tuan TO qldt_app;
RESET ROLE;
