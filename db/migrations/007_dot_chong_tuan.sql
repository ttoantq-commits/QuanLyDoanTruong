-- 007 – Cho phép các đợt thi đua dùng chung tuần (ví dụ Đợt 1 = tuần 1–10, Đợt 2 = tuần 1–20).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

DROP TRIGGER IF EXISTS d_bao_trung ON dot_tuan;
DROP FUNCTION IF EXISTS tg_dot_tuan_bao_trung();
DROP INDEX IF EXISTS dot_tuan_mot_dot_uq;
CREATE INDEX IF NOT EXISTS dot_tuan_tuan_ix ON dot_tuan (tuan_id);

RESET ROLE;
