-- 045 – Điểm gốc tách 2 phần: Nền nếp + Học tập (yêu cầu người dùng 15/12/2026). diem_goc = tổng hai phần (giữ để tính điểm như cũ).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
ALTER TABLE nam_hoc
  ADD COLUMN diem_goc_nn numeric NOT NULL DEFAULT 0 CHECK (scale(diem_goc_nn) <= 2 AND diem_goc_nn > -100000 AND diem_goc_nn < 100000),
  ADD COLUMN diem_goc_ht numeric NOT NULL DEFAULT 0 CHECK (scale(diem_goc_ht) <= 2 AND diem_goc_ht > -100000 AND diem_goc_ht < 100000);
ALTER TABLE nam_hoc NO FORCE ROW LEVEL SECURITY;
UPDATE nam_hoc SET diem_goc_nn = diem_goc WHERE diem_goc <> 0;
ALTER TABLE nam_hoc FORCE ROW LEVEL SECURITY;
GRANT UPDATE (diem_goc_nn, diem_goc_ht) ON nam_hoc TO qldt_app;
RESET ROLE;
