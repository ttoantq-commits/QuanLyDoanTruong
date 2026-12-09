-- 010 – Barem chia phần: Nền nếp (lỗi vi phạm, việc tốt) và Học tập (điểm cao, điểm kém, …).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE tieu_chi ADD COLUMN phan text NOT NULL DEFAULT 'NEN_NEP' CHECK (phan IN ('NEN_NEP','HOC_TAP'));
DROP INDEX tieu_chi_stt_uq;
CREATE UNIQUE INDEX tieu_chi_stt_uq ON tieu_chi (nam_hoc_id, phan, stt) WHERE dang_dung;   -- STT riêng cho từng phần
GRANT UPDATE (phan) ON tieu_chi TO qldt_app;

RESET ROLE;
