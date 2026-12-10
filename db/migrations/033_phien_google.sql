-- 033 – Ghi cách đăng nhập của phiên. Phiên đăng nhập bằng Google không bị bắt đổi mật khẩu (mật khẩu chỉ dùng khi đăng nhập bằng mật khẩu).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
ALTER TABLE phien_dang_nhap ADD COLUMN qua_google boolean NOT NULL DEFAULT false;
RESET ROLE;
