-- 035 – Tài khoản gắn với người thật (giáo viên / học sinh), nhiệm vụ có thời hạn, vai trò Cán bộ lớp.
-- * hoc_sinh.nguoi_dung_id: tài khoản của học sinh (giáo viên đã có giao_vien.nguoi_dung_id).
-- * nguoi_dung.mk_mac_dinh: tài khoản còn dùng mật khẩu mặc định của trường (<mã>@<năm tạo>) → xuất được
--   trong danh sách tài khoản; tự về false ngay khi mật khẩu đổi (trigger), không lưu mật khẩu dạng chữ.
-- * Vai trò CAN_BO_LOP (Bí thư chi đoàn / Lớp trưởng): chỉ xem lớp mình, cần lop_id như GVCN.
-- * nhiem_vu_nguoi: nhiệm vụ của một giáo viên / học sinh trong năm học, Từ ngày – Đến ngày; nhiệm vụ cấp quyền
--   thì trỏ tới dòng vai_tro_nguoi_dung tương ứng, hết hạn thì quyền không còn hiệu lực (lọc khi đọc phiên).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE hoc_sinh ADD COLUMN nguoi_dung_id bigint;
ALTER TABLE hoc_sinh ADD CONSTRAINT hoc_sinh_nguoi_dung_fk FOREIGN KEY (truong_id, nguoi_dung_id)
  REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX hoc_sinh_nd_uq ON hoc_sinh (nam_hoc_id, nguoi_dung_id) WHERE nguoi_dung_id IS NOT NULL;
CREATE UNIQUE INDEX giao_vien_nd_uq ON giao_vien (nam_hoc_id, nguoi_dung_id) WHERE nguoi_dung_id IS NOT NULL;
GRANT UPDATE (nguoi_dung_id) ON hoc_sinh TO qldt_app;

ALTER TABLE nguoi_dung ADD COLUMN mk_mac_dinh boolean NOT NULL DEFAULT false;
GRANT UPDATE (mk_mac_dinh) ON nguoi_dung TO qldt_app;

CREATE FUNCTION tg_bo_mk_mac_dinh() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.mat_khau_bam IS DISTINCT FROM OLD.mat_khau_bam AND NEW.mk_mac_dinh IS NOT DISTINCT FROM OLD.mk_mac_dinh THEN
    NEW.mk_mac_dinh := false;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER b_bo_mk_mac_dinh BEFORE UPDATE ON nguoi_dung FOR EACH ROW EXECUTE FUNCTION tg_bo_mk_mac_dinh();

ALTER TABLE vai_tro_nguoi_dung DROP CONSTRAINT vai_tro_nguoi_dung_vai_tro_check;
ALTER TABLE vai_tro_nguoi_dung ADD CONSTRAINT vai_tro_nguoi_dung_vai_tro_check
  CHECK (vai_tro IN ('QUAN_TRI_TRUONG','PHU_TRACH','DOAN_TRUONG','CO_DO','GVCN','BGH','CAN_BO_LOP'));
ALTER TABLE vai_tro_nguoi_dung DROP CONSTRAINT vai_tro_nguoi_dung_check;
ALTER TABLE vai_tro_nguoi_dung ADD CONSTRAINT vai_tro_nguoi_dung_check CHECK ((vai_tro IN ('GVCN','CAN_BO_LOP')) = (lop_id IS NOT NULL));

CREATE TABLE nhiem_vu_nguoi (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  giao_vien_id bigint,
  hoc_sinh_id  bigint,
  loai         text NOT NULL CHECK (loai IN ('CO_DO','GVCN','PHU_TRACH','DOAN_TRUONG','BGH','CAN_BO_LOP','QUAN_TRI_TRUONG','KHAC')),
  ten_khac     text CHECK (ten_khac IS NULL OR (length(btrim(ten_khac)) > 0 AND length(ten_khac) <= 200)),
  lop_id       bigint,
  tu_ngay      date,
  den_ngay     date,
  ghi_chu      text CHECK (ghi_chu IS NULL OR length(ghi_chu) <= 500),
  vai_tro_id   bigint REFERENCES vai_tro_nguoi_dung (id) ON DELETE SET NULL,
  tao_vai_tro  boolean NOT NULL DEFAULT false,   -- vai trò do chính nhiệm vụ này tạo (xóa nhiệm vụ thì thu hồi)
  co_do_id     bigint REFERENCES co_do (id) ON DELETE SET NULL,
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  CHECK ((giao_vien_id IS NULL) <> (hoc_sinh_id IS NULL)),
  CHECK ((loai = 'KHAC') = (ten_khac IS NOT NULL)),
  CHECK (tu_ngay IS NULL OR den_ngay IS NULL OR tu_ngay <= den_ngay),
  FOREIGN KEY (truong_id, nam_hoc_id, giao_vien_id) REFERENCES giao_vien (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, hoc_sinh_id)  REFERENCES hoc_sinh  (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, lop_id) REFERENCES lop (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX nvn_nh_ix ON nhiem_vu_nguoi (nam_hoc_id);
CREATE INDEX nvn_vt_ix ON nhiem_vu_nguoi (vai_tro_id);
CREATE TRIGGER a_khong_doi_pham_vi BEFORE UPDATE ON nhiem_vu_nguoi FOR EACH ROW EXECUTE FUNCTION tg_khong_doi_pham_vi();

ALTER TABLE nhiem_vu_nguoi ENABLE ROW LEVEL SECURITY;
ALTER TABLE nhiem_vu_nguoi FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON nhiem_vu_nguoi FOR SELECT TO qldt_app
  USING (truong_id = app_truong_id() AND (app_che_do() = 'TRUONG' OR (app_che_do() = 'HO_TRO' AND ho_tro_hop_le(false))));
CREATE POLICY p_them ON nhiem_vu_nguoi FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_sua ON nhiem_vu_nguoi FOR UPDATE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_xoa ON nhiem_vu_nguoi FOR DELETE TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');

GRANT SELECT, INSERT, DELETE ON nhiem_vu_nguoi TO qldt_app;
GRANT UPDATE (tu_ngay, den_ngay, ghi_chu, vai_tro_id, tao_vai_tro, co_do_id) ON nhiem_vu_nguoi TO qldt_app;

RESET ROLE;
