-- 005 – Học sinh theo lớp và ghi nhận lỗi / việc tốt của từng học sinh (hoặc cả lớp).
-- Cờ đỏ chọn học sinh + chọn tiêu chí trong danh sách mẫu của Đoàn trường (điểm âm = lỗi, dương = việc tốt).
-- Điểm tuần của lớp (chấm theo tiêu chí) = điểm gốc + Σ điểm các ghi nhận còn hiệu lực trong tuần.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE hoc_sinh (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lop_id      bigint NOT NULL,
  stt         integer CHECK (stt IS NULL OR stt BETWEEN 1 AND 999),
  ho_ten      text NOT NULL CHECK (length(btrim(ho_ten)) > 0 AND length(ho_ten) <= 100),
  dang_dung   boolean NOT NULL DEFAULT true,
  UNIQUE (truong_id, nam_hoc_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id) REFERENCES lop (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX hoc_sinh_lop_ix ON hoc_sinh (lop_id);

CREATE TABLE ghi_nhan (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id      bigint NOT NULL,
  lop_id       bigint NOT NULL,
  hoc_sinh_id  bigint,                         -- NULL = ghi nhận cho cả lớp
  tieu_chi_id  bigint NOT NULL,
  diem_chup    numeric NOT NULL,               -- điểm tiêu chí lúc ghi; sửa tiêu chí sau không đổi
  ten_chup     text NOT NULL,
  ten_hs_chup  text,
  ngay         date NOT NULL,
  ghi_chu      text CHECK (ghi_chu IS NULL OR length(ghi_chu) <= 500),
  nguoi_ghi_id bigint NOT NULL,
  ghi_luc      timestamptz NOT NULL DEFAULT now(),
  huy_luc      timestamptz,
  huy_boi_id   bigint,
  CHECK ((huy_luc IS NULL) = (huy_boi_id IS NULL)),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id)     REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id)      REFERENCES lop  (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, hoc_sinh_id) REFERENCES hoc_sinh (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, tieu_chi_id) REFERENCES tieu_chi (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_ghi_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, huy_boi_id)   REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX ghi_nhan_tuan_lop_ix ON ghi_nhan (tuan_id, lop_id) WHERE huy_luc IS NULL;
CREATE INDEX ghi_nhan_hs_ix ON ghi_nhan (hoc_sinh_id) WHERE huy_luc IS NULL;

-- Không ghi / hủy ghi nhận khi tuần đã chốt; dòng đã hủy không sửa lại
CREATE FUNCTION tg_ghi_nhan_kiem_tra() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_tt text;
BEGIN
  SELECT trang_thai INTO v_tt FROM tuan WHERE id = NEW.tuan_id FOR SHARE;
  IF v_tt = 'DA_CHOT' THEN
    RAISE EXCEPTION 'Tuần đã chốt, không được ghi hoặc hủy ghi nhận' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.huy_luc IS NOT NULL THEN
    RAISE EXCEPTION 'Ghi nhận đã hủy không sửa được' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER c_kiem_tra BEFORE INSERT OR UPDATE ON ghi_nhan FOR EACH ROW EXECUTE FUNCTION tg_ghi_nhan_kiem_tra();
CREATE TRIGGER a_khong_doi_pham_vi BEFORE UPDATE ON hoc_sinh FOR EACH ROW EXECUTE FUNCTION tg_khong_doi_pham_vi();
CREATE TRIGGER a_khong_doi_pham_vi BEFORE UPDATE ON ghi_nhan FOR EACH ROW EXECUTE FUNCTION tg_khong_doi_pham_vi();

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['hoc_sinh','ghi_nhan'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app
      USING (truong_id = app_truong_id() AND (app_che_do() = 'TRUONG' OR (app_che_do() = 'HO_TRO' AND ho_tro_hop_le(%L))))$p$, t, t = 'ghi_nhan');
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT ON hoc_sinh, ghi_nhan TO qldt_app;
GRANT UPDATE (stt, ho_ten, dang_dung, lop_id) ON hoc_sinh TO qldt_app;
GRANT UPDATE (huy_luc, huy_boi_id) ON ghi_nhan TO qldt_app;

RESET ROLE;
