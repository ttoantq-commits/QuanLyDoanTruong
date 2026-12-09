-- 008 – Giáo viên theo năm học, phân công GVCN / GV bộ môn cho lớp, chức vụ Đoàn và cán sự lớp (lớp trưởng, lớp phó).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE giao_vien (
  truong_id     bigint NOT NULL,
  nam_hoc_id    bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ho_ten        text NOT NULL CHECK (length(btrim(ho_ten)) > 0 AND length(ho_ten) <= 100),
  mon           text CHECK (mon IS NULL OR length(mon) <= 100),          -- môn dạy chính
  dien_thoai    text CHECK (dien_thoai IS NULL OR dien_thoai ~ '^[0-9+ .-]{8,15}$'),
  nguoi_dung_id bigint,                                                    -- tài khoản đăng nhập (nếu có)
  dang_dung     boolean NOT NULL DEFAULT true,
  UNIQUE (truong_id, nam_hoc_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX giao_vien_nh_ix ON giao_vien (nam_hoc_id);

CREATE TABLE phan_cong_gv (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lop_id       bigint NOT NULL,
  giao_vien_id bigint NOT NULL,
  loai         text NOT NULL CHECK (loai IN ('CHU_NHIEM','BO_MON')),
  mon          text CHECK (mon IS NULL OR length(mon) <= 100),
  CHECK (loai = 'BO_MON' OR mon IS NULL),
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id)       REFERENCES lop (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, giao_vien_id) REFERENCES giao_vien (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX pcgv_chu_nhiem_uq ON phan_cong_gv (lop_id) WHERE loai = 'CHU_NHIEM';
CREATE UNIQUE INDEX pcgv_bo_mon_uq ON phan_cong_gv (lop_id, giao_vien_id, coalesce(mon, '')) WHERE loai = 'BO_MON';
CREATE INDEX pcgv_gv_ix ON phan_cong_gv (giao_vien_id);

-- Chức vụ Đoàn: một người (giáo viên hoặc học sinh) có thể giữ nhiều chức vụ.
CREATE TABLE chuc_vu_doan (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  giao_vien_id bigint,
  hoc_sinh_id  bigint,
  chuc_vu      text NOT NULL CHECK (chuc_vu IN ('BI_THU','PHO_BI_THU','UV_BTV','UV_BCH','BI_THU_CD','PHO_BI_THU_CD','LOP_TRUONG','LOP_PHO')),
  CHECK ((giao_vien_id IS NULL) <> (hoc_sinh_id IS NULL)),
  CHECK (chuc_vu NOT IN ('LOP_TRUONG','LOP_PHO') OR hoc_sinh_id IS NOT NULL),   -- lớp trưởng / lớp phó chỉ là học sinh
  FOREIGN KEY (truong_id, nam_hoc_id, giao_vien_id) REFERENCES giao_vien (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, hoc_sinh_id)  REFERENCES hoc_sinh  (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX cvd_gv_uq ON chuc_vu_doan (giao_vien_id, chuc_vu) WHERE giao_vien_id IS NOT NULL;
CREATE UNIQUE INDEX cvd_hs_uq ON chuc_vu_doan (hoc_sinh_id, chuc_vu) WHERE hoc_sinh_id IS NOT NULL;
CREATE INDEX cvd_nh_ix ON chuc_vu_doan (nam_hoc_id);

CREATE TRIGGER a_khong_doi_pham_vi BEFORE UPDATE ON giao_vien FOR EACH ROW EXECUTE FUNCTION tg_khong_doi_pham_vi();

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['giao_vien','phan_cong_gv','chuc_vu_doan'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app
      USING (truong_id = app_truong_id() AND (app_che_do() = 'TRUONG' OR (app_che_do() = 'HO_TRO' AND ho_tro_hop_le(false))))$p$, t);
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_xoa ON %I FOR DELETE TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT ON giao_vien, phan_cong_gv, chuc_vu_doan TO qldt_app;
GRANT UPDATE (ho_ten, mon, dien_thoai, nguoi_dung_id, dang_dung) ON giao_vien TO qldt_app;
GRANT DELETE ON phan_cong_gv, chuc_vu_doan TO qldt_app;

RESET ROLE;
