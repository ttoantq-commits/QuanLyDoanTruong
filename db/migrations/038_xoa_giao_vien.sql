-- Cho phép xóa giáo viên chưa gắn với phân công / chức vụ / nhiệm vụ / tài khoản (dịch vụ kiểm tra trước khi xóa).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
GRANT DELETE ON giao_vien TO qldt_app;
RESET ROLE;
