-- 003 – Điểm gốc mỗi tuần khi chấm theo tiêu chí.
-- Điểm tuần (THEO_TIEU_CHI) = điểm gốc + Σ (số lần × điểm tiêu chí). Mặc định 0.
-- Đổi điểm gốc không làm đổi điểm đã lưu (điểm tuần được lưu thành số).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nam_hoc ADD COLUMN diem_goc numeric NOT NULL DEFAULT 0
  CHECK (scale(diem_goc) <= 2 AND diem_goc > -100000 AND diem_goc < 100000);
GRANT UPDATE (diem_goc) ON nam_hoc TO qldt_app;

RESET ROLE;
