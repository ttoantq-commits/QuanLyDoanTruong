#!/bin/sh
# Cập nhật cấu trúc CSDL (chỉ chạy phần chưa chạy) rồi khởi động ứng dụng.
set -e
node scripts/migrate.js
exec node server.js
