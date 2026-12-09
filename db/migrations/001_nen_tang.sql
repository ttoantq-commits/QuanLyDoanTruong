-- =====================================================================
-- 001 – NỀN TẢNG CSDL (theo G0_FINAL mục 7, đã điều chỉnh theo quyết định ngày 09/12/2026)
--   * Q7: dữ liệu WinForms là dữ liệu thử -> KHÔNG chuyển đổi: bỏ các bảng chuyen_doi_*, bỏ cột nguon/WINFORMS.
--   * Q15: tiêu chí do Đoàn trường tự nhập: STT, Tên, Nội dung, Điểm (âm/dương), Ghi chú.
-- Chạy bằng tài khoản quản trị PostgreSQL thông qua scripts/migrate.ts (đã tạo sẵn vai trò qldt_owner, qldt_app).
-- =====================================================================

CREATE SCHEMA qldt AUTHORIZATION qldt_owner;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA qldt;
REVOKE ALL ON SCHEMA qldt FROM PUBLIC;
GRANT USAGE ON SCHEMA qldt TO qldt_app;

SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

-- ---------- 1. Ngữ cảnh giao dịch ----------
CREATE FUNCTION app_truong_id() RETURNS bigint LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.truong_id', true), '')::bigint $$;
CREATE FUNCTION app_nguoi_dung_id() RETURNS bigint LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.nguoi_dung_id', true), '')::bigint $$;
-- che_do: TRUONG (người dùng của trường), HO_TRO (QTHT được trường cấp quyền, chỉ xem),
--         HE_THONG (QTHT quản lý trường và tài khoản QTT)
CREATE FUNCTION app_che_do() RETURNS text LANGUAGE sql STABLE
AS $$ SELECT COALESCE(NULLIF(current_setting('app.che_do', true), ''), 'KHONG_RO') $$;
CREATE FUNCTION app_qtht_id() RETURNS bigint LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.qtht_id', true), '')::bigint $$;

-- ---------- 2. Bảng toàn hệ thống ----------
CREATE TABLE truong (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ma          text NOT NULL CHECK (ma ~ '^[A-Za-z0-9_-]{2,30}$'),
  ten         text NOT NULL CHECK (length(btrim(ten)) > 0),
  trang_thai  text NOT NULL DEFAULT 'HOAT_DONG' CHECK (trang_thai IN ('HOAT_DONG','TAM_KHOA','NGUNG_HOAT_DONG')),
  la_gia_lap  boolean NOT NULL DEFAULT false,
  tao_luc     timestamptz NOT NULL DEFAULT now(),
  sua_luc     timestamptz
);
CREATE UNIQUE INDEX truong_ma_uq ON truong (lower(ma));

CREATE TABLE quan_tri_he_thong (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten_dang_nhap text NOT NULL CHECK (ten_dang_nhap ~ '^[A-Za-z0-9._-]{3,50}$'),
  ho_ten        text NOT NULL,
  mat_khau_bam  text NOT NULL,
  kich_hoat     boolean NOT NULL DEFAULT true,
  phai_doi_mk   boolean NOT NULL DEFAULT false,
  phien_ban     integer NOT NULL DEFAULT 1,
  tao_luc       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX qtht_ten_uq ON quan_tri_he_thong (lower(ten_dang_nhap));

CREATE TABLE nhat_ky_he_thong (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  qtht_id   bigint REFERENCES quan_tri_he_thong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  truong_id bigint REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  hanh_dong text NOT NULL,
  chi_tiet  jsonb,
  ip        inet,
  luc       timestamptz NOT NULL DEFAULT now()
);

-- ---------- 3. Tài khoản của trường ----------
CREATE TABLE nguoi_dung (
  truong_id     bigint NOT NULL REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten_dang_nhap text NOT NULL CHECK (ten_dang_nhap ~ '^[A-Za-z0-9._-]{3,50}$'),
  ho_ten        text NOT NULL CHECK (length(btrim(ho_ten)) > 0),
  mat_khau_bam  text NOT NULL,
  kich_hoat     boolean NOT NULL DEFAULT true,
  phai_doi_mk   boolean NOT NULL DEFAULT true,
  phien_ban     integer NOT NULL DEFAULT 1,
  tao_luc       timestamptz NOT NULL DEFAULT now(),
  sua_luc       timestamptz,
  UNIQUE (truong_id, id)
);
CREATE UNIQUE INDEX nguoi_dung_ten_uq ON nguoi_dung (truong_id, lower(ten_dang_nhap));

-- ---------- 4. Năm học, tổ chức, tuần, lớp ----------
CREATE TABLE nam_hoc (
  truong_id   bigint NOT NULL REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten         text NOT NULL CHECK (ten ~ '^\d{4}-\d{4}$'),
  tu_ngay     date NOT NULL,
  den_ngay    date NOT NULL,
  hien_tai    boolean NOT NULL DEFAULT false,
  che_do_cham text NOT NULL DEFAULT 'NHAP_TONG' CHECK (che_do_cham IN ('NHAP_TONG','THEO_TIEU_CHI')),
  CHECK (tu_ngay < den_ngay),
  UNIQUE (truong_id, id)
);
CREATE UNIQUE INDEX nam_hoc_ten_uq ON nam_hoc (truong_id, ten);
CREATE UNIQUE INDEX nam_hoc_hien_tai_uq ON nam_hoc (truong_id) WHERE hien_tai;

CREATE TABLE to_chuc (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten_don_vi  text NOT NULL,
  cap_tren    text,
  lanh_dao    jsonb,
  dia_danh    text,
  logo        bytea CHECK (logo IS NULL OR octet_length(logo) <= 2*1024*1024),
  logo_mime   text CHECK (logo_mime IS NULL OR logo_mime IN ('image/png','image/jpeg')),
  UNIQUE (truong_id, nam_hoc_id),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE tuan (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  so_tuan     integer NOT NULL CHECK (so_tuan BETWEEN 1 AND 60),
  ten         text NOT NULL,
  tu_ngay     date NOT NULL,
  den_ngay    date NOT NULL,
  trang_thai  text NOT NULL DEFAULT 'MO' CHECK (trang_thai IN ('MO','DA_CHOT')),
  da_huy      boolean NOT NULL DEFAULT false,
  CHECK (tu_ngay <= den_ngay),
  UNIQUE (truong_id, nam_hoc_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  EXCLUDE USING gist (nam_hoc_id WITH =, daterange(tu_ngay, den_ngay, '[]') WITH &&) WHERE (NOT da_huy)
);
CREATE UNIQUE INDEX tuan_so_uq ON tuan (nam_hoc_id, so_tuan) WHERE NOT da_huy;

CREATE TABLE lop (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten         text NOT NULL CHECK (length(btrim(ten)) > 0),
  khoi        smallint CHECK (khoi BETWEEN 1 AND 12),
  si_so       smallint CHECK (si_so IS NULL OR si_so >= 0),
  dang_dung   boolean NOT NULL DEFAULT true,
  UNIQUE (truong_id, nam_hoc_id, id),
  UNIQUE (truong_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX lop_ten_uq ON lop (nam_hoc_id, lower(ten));

-- ---------- 5. Vai trò trong trường ----------
CREATE TABLE vai_tro_nguoi_dung (
  truong_id     bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nguoi_dung_id bigint NOT NULL,
  vai_tro       text NOT NULL CHECK (vai_tro IN ('QUAN_TRI_TRUONG','PHU_TRACH','DOAN_TRUONG','CO_DO','GVCN','BGH')),
  lop_id        bigint,
  cap_luc       timestamptz NOT NULL DEFAULT now(),
  thu_hoi_luc   timestamptz,
  CHECK ((vai_tro = 'GVCN') = (lop_id IS NOT NULL)),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, lop_id) REFERENCES lop (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX vtnd_uq ON vai_tro_nguoi_dung (nguoi_dung_id, vai_tro, lop_id) NULLS NOT DISTINCT WHERE thu_hoi_luc IS NULL;
CREATE UNIQUE INDEX vtnd_gvcn_lop_uq ON vai_tro_nguoi_dung (lop_id) WHERE vai_tro = 'GVCN' AND thu_hoi_luc IS NULL;

CREATE TABLE co_do (
  truong_id     bigint NOT NULL,
  nam_hoc_id    bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lop_id        bigint NOT NULL,
  ho_ten        text NOT NULL CHECK (length(btrim(ho_ten)) > 0),
  nguoi_dung_id bigint,
  dang_dung     boolean NOT NULL DEFAULT true,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id) REFERENCES lop (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX co_do_nd_lop_uq ON co_do (lop_id, nguoi_dung_id) WHERE nguoi_dung_id IS NOT NULL;

-- ---------- 6. Phân công, đợt ----------
CREATE TABLE phan_cong (
  truong_id       bigint NOT NULL,
  nam_hoc_id      bigint NOT NULL,
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id         bigint NOT NULL,
  lop_cham_id     bigint NOT NULL,
  lop_bi_cham_id  bigint NOT NULL,
  loai            text NOT NULL CHECK (loai IN ('XOAY_VONG','SUA_TAY','BO_SUNG')),
  ly_do           text,
  nguoi_cap_id    bigint,
  cap_luc         timestamptz NOT NULL DEFAULT now(),
  thu_hoi_luc     timestamptz,
  CHECK (lop_cham_id <> lop_bi_cham_id),
  CHECK (loai NOT IN ('SUA_TAY','BO_SUNG') OR (ly_do IS NOT NULL AND length(btrim(ly_do)) > 0)),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id)        REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_cham_id)    REFERENCES lop  (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_bi_cham_id) REFERENCES lop  (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_cap_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX phan_cong_uq ON phan_cong (tuan_id, lop_cham_id, lop_bi_cham_id) WHERE thu_hoi_luc IS NULL;
CREATE INDEX phan_cong_bi_cham_ix ON phan_cong (tuan_id, lop_bi_cham_id) WHERE thu_hoi_luc IS NULL;

CREATE TABLE dot_thi_dua (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten         text NOT NULL CHECK (length(btrim(ten)) > 0),
  trang_thai  text NOT NULL DEFAULT 'MO' CHECK (trang_thai IN ('MO','DA_CHOT')),
  da_huy      boolean NOT NULL DEFAULT false,
  UNIQUE (truong_id, nam_hoc_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX dot_ten_uq ON dot_thi_dua (nam_hoc_id, lower(ten)) WHERE NOT da_huy;

CREATE TABLE dot_tuan (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  dot_id      bigint NOT NULL,
  tuan_id     bigint NOT NULL,
  PRIMARY KEY (dot_id, tuan_id),
  FOREIGN KEY (truong_id, nam_hoc_id, dot_id)  REFERENCES dot_thi_dua (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan        (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX dot_tuan_mot_dot_uq ON dot_tuan (tuan_id);   -- Q9: một tuần chỉ thuộc một đợt

-- ---------- 7. Ngưỡng, tiêu chí (Q15) ----------
CREATE TABLE nguong_diem (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  che_do_cham text NOT NULL CHECK (che_do_cham IN ('NHAP_TONG','THEO_TIEU_CHI')),
  toi_thieu   numeric CHECK (toi_thieu IS NULL OR scale(toi_thieu) <= 2),
  toi_da      numeric CHECK (toi_da IS NULL OR scale(toi_da) <= 2),
  sua_boi_id  bigint,
  sua_luc     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (nam_hoc_id, che_do_cham),
  CHECK (toi_thieu IS NULL OR toi_da IS NULL OR toi_thieu <= toi_da),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, sua_boi_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- Tiêu chí do Đoàn trường tự nhập cho từng năm học: STT, Tên, Nội dung, Điểm (âm = trừ, dương = cộng), Ghi chú.
-- Tiêu chí đã được dùng để chấm thì không xóa, chỉ ngừng dùng; điểm lúc chấm được chụp lại ở diem_tuan_chi_tiet.
CREATE TABLE tieu_chi (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stt         integer NOT NULL CHECK (stt BETWEEN 1 AND 9999),
  ten         text NOT NULL CHECK (length(btrim(ten)) > 0),
  noi_dung    text,
  diem        numeric NOT NULL CHECK (scale(diem) <= 2 AND diem > -10000 AND diem < 10000),
  ghi_chu     text,
  dang_dung   boolean NOT NULL DEFAULT true,
  tao_luc     timestamptz NOT NULL DEFAULT now(),
  sua_luc     timestamptz,
  UNIQUE (truong_id, id),
  UNIQUE (truong_id, nam_hoc_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX tieu_chi_stt_uq ON tieu_chi (nam_hoc_id, stt) WHERE dang_dung;

-- ---------- 8. Điểm tuần ----------
-- Chưa nhập = không có dòng hiệu lực. Điểm 0 = dòng CO_DIEM, diem = 0. Không chấm = dòng KHONG_CHAM + lý do.
CREATE TABLE diem_tuan (
  truong_id     bigint NOT NULL,
  nam_hoc_id    bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id       bigint NOT NULL,
  lop_id        bigint NOT NULL,
  tinh_trang    text NOT NULL CHECK (tinh_trang IN ('CO_DIEM','KHONG_CHAM')),
  diem          numeric CHECK (diem > -100000 AND diem < 100000 AND scale(diem) <= 2),
  ly_do_khong_cham text,
  uu_diem       text,
  han_che       text,
  xac_nhan_ngoai_nguong boolean NOT NULL DEFAULT false,
  nguong_luc_xac_nhan  jsonb,
  nguoi_nhap_id bigint NOT NULL,
  nhap_luc      timestamptz NOT NULL DEFAULT now(),
  sua_luc       timestamptz,
  huy_luc       timestamptz,
  huy_boi_id    bigint,
  CHECK ( (tinh_trang = 'CO_DIEM'    AND diem IS NOT NULL AND ly_do_khong_cham IS NULL)
       OR (tinh_trang = 'KHONG_CHAM' AND diem IS NULL AND ly_do_khong_cham IS NOT NULL
                                     AND length(btrim(ly_do_khong_cham)) > 0) ),
  CHECK ((huy_luc IS NULL) = (huy_boi_id IS NULL)),
  UNIQUE (truong_id, id),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id)  REFERENCES lop  (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_nhap_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, huy_boi_id)    REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX diem_tuan_hieu_luc_uq ON diem_tuan (tuan_id, lop_id) WHERE huy_luc IS NULL;
CREATE INDEX diem_tuan_lop_ix ON diem_tuan (lop_id, tuan_id) WHERE huy_luc IS NULL;

CREATE TABLE diem_tuan_chi_tiet (
  truong_id     bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  diem_tuan_id  bigint NOT NULL,
  tieu_chi_id   bigint NOT NULL,
  so_lan        integer NOT NULL CHECK (so_lan > 0),
  diem_chup     numeric NOT NULL,      -- điểm tiêu chí lúc chấm; sửa tiêu chí sau không đổi lịch sử
  ten_chup      text NOT NULL,
  UNIQUE (diem_tuan_id, tieu_chi_id),
  FOREIGN KEY (truong_id, diem_tuan_id) REFERENCES diem_tuan (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, tieu_chi_id)  REFERENCES tieu_chi  (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- ---------- 9. Kết quả có phiên bản (chỉ thêm) ----------
CREATE TABLE ket_qua_tuan_phien_ban (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id     bigint NOT NULL,
  phien_ban   integer NOT NULL CHECK (phien_ban >= 1),
  chot_luc    timestamptz NOT NULL DEFAULT now(),
  chot_boi_id bigint NOT NULL,
  chot_vai_tro text NOT NULL CHECK (chot_vai_tro IN ('PHU_TRACH','DOAN_TRUONG')),
  hien_hanh   boolean NOT NULL DEFAULT true,
  bi_thay_luc timestamptz,
  UNIQUE (tuan_id, phien_ban),
  UNIQUE (truong_id, id),
  CHECK (hien_hanh = (bi_thay_luc IS NULL)),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, chot_boi_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX kqtpb_hien_hanh_uq ON ket_qua_tuan_phien_ban (tuan_id) WHERE hien_hanh;

CREATE TABLE ket_qua_tuan (
  truong_id     bigint NOT NULL,
  phien_ban_id  bigint NOT NULL,
  lop_id        bigint NOT NULL,
  ten_lop_chup  text NOT NULL,
  tinh_trang    text NOT NULL CHECK (tinh_trang IN ('CO_DIEM','KHONG_CHAM')),
  diem          numeric,
  thu_hang      integer CHECK (thu_hang IS NULL OR thu_hang >= 1),
  PRIMARY KEY (phien_ban_id, lop_id),
  CHECK ((tinh_trang = 'CO_DIEM') = (diem IS NOT NULL)),
  CHECK (tinh_trang = 'CO_DIEM' OR thu_hang IS NULL),
  FOREIGN KEY (truong_id, phien_ban_id) REFERENCES ket_qua_tuan_phien_ban (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, lop_id) REFERENCES lop (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE ket_qua_dot_phien_ban (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dot_id      bigint NOT NULL,
  phien_ban   integer NOT NULL CHECK (phien_ban >= 1),
  chot_luc    timestamptz NOT NULL DEFAULT now(),
  chot_boi_id bigint NOT NULL,
  chot_vai_tro text NOT NULL CHECK (chot_vai_tro IN ('PHU_TRACH','DOAN_TRUONG')),
  hien_hanh   boolean NOT NULL DEFAULT true,
  bi_thay_luc timestamptz,
  UNIQUE (dot_id, phien_ban),
  UNIQUE (truong_id, id),
  CHECK (hien_hanh = (bi_thay_luc IS NULL)),
  FOREIGN KEY (truong_id, nam_hoc_id, dot_id) REFERENCES dot_thi_dua (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, chot_boi_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX kqdpb_hien_hanh_uq ON ket_qua_dot_phien_ban (dot_id) WHERE hien_hanh;

CREATE TABLE ket_qua_dot (
  truong_id        bigint NOT NULL,
  phien_ban_id     bigint NOT NULL,
  lop_id           bigint NOT NULL,
  ten_lop_chup     text NOT NULL,
  so_tuan_trong_dot integer NOT NULL CHECK (so_tuan_trong_dot >= 0),
  so_tuan_tinh     integer NOT NULL CHECK (so_tuan_tinh >= 0),
  so_tuan_khong_cham integer NOT NULL DEFAULT 0 CHECK (so_tuan_khong_cham >= 0),
  diem_trung_binh  numeric(9,2),
  thu_hang         integer CHECK (thu_hang IS NULL OR thu_hang >= 1),
  PRIMARY KEY (phien_ban_id, lop_id),
  CHECK (so_tuan_tinh + so_tuan_khong_cham <= so_tuan_trong_dot),
  CHECK (diem_trung_binh IS NULL OR so_tuan_tinh > 0),
  CHECK (thu_hang IS NULL OR diem_trung_binh IS NOT NULL),
  FOREIGN KEY (truong_id, phien_ban_id) REFERENCES ket_qua_dot_phien_ban (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, lop_id) REFERENCES lop (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- ---------- 10. Mở chốt ----------
CREATE TABLE mo_chot (
  truong_id        bigint NOT NULL,
  nam_hoc_id       bigint NOT NULL,
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  loai             text NOT NULL CHECK (loai IN ('TUAN','DOT')),
  tuan_id          bigint,
  dot_id           bigint,
  phien_ban_bi_thay_tuan_id bigint,
  phien_ban_bi_thay_dot_id  bigint,
  ly_do            text NOT NULL CHECK (length(btrim(ly_do)) >= 5),
  nguoi_de_nghi_id bigint NOT NULL,
  vai_tro_de_nghi  text NOT NULL CHECK (vai_tro_de_nghi IN ('PHU_TRACH','DOAN_TRUONG')),
  de_nghi_luc      timestamptz NOT NULL DEFAULT now(),
  nguoi_xac_nhan_id bigint,
  vai_tro_xac_nhan text CHECK (vai_tro_xac_nhan IN ('PHU_TRACH','DOAN_TRUONG')),
  xac_nhan_luc     timestamptz,
  trang_thai       text NOT NULL DEFAULT 'CHO_XAC_NHAN' CHECK (trang_thai IN ('CHO_XAC_NHAN','DA_MO','TU_CHOI','RUT_LAI')),
  ghi_chu_xu_ly    text,
  CHECK ((loai = 'TUAN' AND tuan_id IS NOT NULL AND dot_id IS NULL AND phien_ban_bi_thay_tuan_id IS NOT NULL AND phien_ban_bi_thay_dot_id IS NULL)
      OR (loai = 'DOT'  AND dot_id IS NOT NULL AND tuan_id IS NULL AND phien_ban_bi_thay_dot_id IS NOT NULL AND phien_ban_bi_thay_tuan_id IS NULL)),
  CHECK (trang_thai NOT IN ('DA_MO','TU_CHOI') OR (nguoi_xac_nhan_id IS NOT NULL AND vai_tro_xac_nhan IS NOT NULL AND xac_nhan_luc IS NOT NULL)),
  CHECK (vai_tro_xac_nhan IS NULL OR vai_tro_xac_nhan <> vai_tro_de_nghi),
  CHECK (nguoi_xac_nhan_id IS NULL OR nguoi_xac_nhan_id <> nguoi_de_nghi_id),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, dot_id) REFERENCES dot_thi_dua (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, phien_ban_bi_thay_tuan_id) REFERENCES ket_qua_tuan_phien_ban (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, phien_ban_bi_thay_dot_id) REFERENCES ket_qua_dot_phien_ban (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_de_nghi_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_xac_nhan_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX mo_chot_cho_tuan_uq ON mo_chot (tuan_id) WHERE trang_thai = 'CHO_XAC_NHAN' AND loai = 'TUAN';
CREATE UNIQUE INDEX mo_chot_cho_dot_uq  ON mo_chot (dot_id)  WHERE trang_thai = 'CHO_XAC_NHAN' AND loai = 'DOT';

-- ---------- 11. Phản hồi, ghi chú ----------
CREATE TABLE phan_hoi (
  truong_id     bigint NOT NULL,
  nam_hoc_id    bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id       bigint,
  dot_id        bigint,
  lop_id        bigint NOT NULL,
  noi_dung      text NOT NULL CHECK (length(btrim(noi_dung)) > 0),
  nguoi_gui_id  bigint NOT NULL,
  vai_tro_gui   text NOT NULL CHECK (vai_tro_gui IN ('GVCN','BGH')),
  gui_luc       timestamptz NOT NULL DEFAULT now(),
  gui_sau_chot  boolean NOT NULL DEFAULT false,
  trang_thai    text NOT NULL DEFAULT 'MOI' CHECK (trang_thai IN ('MOI','DANG_XU_LY','DA_XU_LY','KHONG_CHAP_NHAN')),
  tra_loi       text,
  nguoi_xu_ly_id bigint,
  xu_ly_luc     timestamptz,
  CHECK (num_nonnulls(tuan_id, dot_id) = 1),
  CHECK (trang_thai NOT IN ('DA_XU_LY','KHONG_CHAP_NHAN') OR (tra_loi IS NOT NULL AND nguoi_xu_ly_id IS NOT NULL AND xu_ly_luc IS NOT NULL)),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, dot_id) REFERENCES dot_thi_dua (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id) REFERENCES lop (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_gui_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_xu_ly_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX phan_hoi_tuan_ix ON phan_hoi (tuan_id, trang_thai) WHERE tuan_id IS NOT NULL;
CREATE INDEX phan_hoi_dot_ix  ON phan_hoi (dot_id, trang_thai)  WHERE dot_id IS NOT NULL;

CREATE TABLE ghi_chu_bao_cao (
  truong_id   bigint NOT NULL,
  nam_hoc_id  bigint NOT NULL,
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id     bigint,
  dot_id      bigint,
  lop_id      bigint NOT NULL,
  noi_dung    text,
  CHECK (num_nonnulls(tuan_id, dot_id) = 1),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, dot_id) REFERENCES dot_thi_dua (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, lop_id) REFERENCES lop (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX ghi_chu_tuan_uq ON ghi_chu_bao_cao (tuan_id, lop_id) WHERE tuan_id IS NOT NULL;
CREATE UNIQUE INDEX ghi_chu_dot_uq  ON ghi_chu_bao_cao (dot_id, lop_id)  WHERE dot_id IS NOT NULL;

-- ---------- 12. Nhật ký, quyền hỗ trợ, phiên, đăng nhập sai ----------
CREATE TABLE lich_su_thay_doi (
  truong_id    bigint NOT NULL REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bang         text NOT NULL,
  ban_ghi_id   bigint,
  hanh_dong    text NOT NULL CHECK (hanh_dong IN ('THEM','SUA','HUY','KHONG_CHAM','XAC_NHAN_NGOAI_NGUONG','CHOT',
                                  'DE_NGHI_MO_CHOT','XAC_NHAN_MO_CHOT','TU_CHOI_MO_CHOT','RUT_DE_NGHI_MO_CHOT',
                                  'PHAN_HOI','XU_LY_PHAN_HOI','DOI_QUYEN','KHOA_TAI_KHOAN','MO_KHOA_TAI_KHOAN',
                                  'DAT_LAI_MAT_KHAU','DOI_MAT_KHAU','DANG_NHAP','DANG_NHAP_SAI','DANG_XUAT',
                                  'XUAT_DU_LIEU','TRUY_CAP_HO_TRO')),
  gia_tri_cu   jsonb,
  gia_tri_moi  jsonb,
  ly_do        text,
  nguoi_id     bigint,
  qtht_id      bigint,
  vai_tro      text,
  ho_ten_chup  text,
  luc          timestamptz NOT NULL DEFAULT now(),
  ip           inet
);
CREATE INDEX lstd_tra_cuu_ix ON lich_su_thay_doi (truong_id, bang, ban_ghi_id, luc DESC);
CREATE INDEX lstd_thoi_gian_ix ON lich_su_thay_doi (truong_id, luc DESC);

CREATE TABLE cap_quyen_ho_tro (
  truong_id    bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  qtht_id      bigint NOT NULL REFERENCES quan_tri_he_thong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  cap_boi_id   bigint NOT NULL,
  pham_vi      text NOT NULL CHECK (pham_vi IN ('CAU_HINH_CHI_XEM','DIEM_CHI_XEM')),
  ly_do        text NOT NULL,
  tu_luc       timestamptz NOT NULL DEFAULT now(),
  den_luc      timestamptz NOT NULL,
  thu_hoi_luc  timestamptz,
  CHECK (den_luc > tu_luc AND den_luc <= tu_luc + interval '7 days'),
  FOREIGN KEY (truong_id, cap_boi_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX cqht_hieu_luc_ix ON cap_quyen_ho_tro (truong_id, qtht_id) WHERE thu_hoi_luc IS NULL;

-- Phiên đăng nhập: chỉ lưu SHA-256 của mã phiên. Không bật RLS (không chứa dữ liệu nghiệp vụ).
CREATE TABLE phien_dang_nhap (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ma_bam_token bytea NOT NULL UNIQUE,
  truong_id    bigint REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  nguoi_dung_id bigint,
  qtht_id      bigint REFERENCES quan_tri_he_thong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  phien_ban_tk integer NOT NULL,
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  hoat_dong_luc timestamptz NOT NULL DEFAULT now(),
  het_han_luc  timestamptz NOT NULL,
  thu_hoi_luc  timestamptz,
  ip           inet,
  thiet_bi     text,
  CHECK ((nguoi_dung_id IS NOT NULL AND truong_id IS NOT NULL AND qtht_id IS NULL)
      OR (qtht_id IS NOT NULL AND nguoi_dung_id IS NULL AND truong_id IS NULL)),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX pdn_nguoi_dung_ix ON phien_dang_nhap (nguoi_dung_id) WHERE thu_hoi_luc IS NULL;
CREATE INDEX pdn_qtht_ix ON phien_dang_nhap (qtht_id) WHERE thu_hoi_luc IS NULL;

CREATE TABLE dang_nhap_sai (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  truong_ma  text,
  ten_dang_nhap text NOT NULL,
  ip         inet,
  luc        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dns_tra_cuu_ix ON dang_nhap_sai (lower(coalesce(truong_ma,'')), lower(ten_dang_nhap), luc DESC);
CREATE INDEX dns_ip_ix ON dang_nhap_sai (ip, luc DESC);

-- ---------- 13. Trigger ----------
-- 13.1 Không cho đổi truong_id/nam_hoc_id
CREATE FUNCTION tg_khong_doi_pham_vi() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.truong_id IS DISTINCT FROM OLD.truong_id THEN
    RAISE EXCEPTION 'Không được đổi truong_id' USING ERRCODE = 'check_violation';
  END IF;
  IF to_jsonb(NEW) ? 'nam_hoc_id' AND (to_jsonb(NEW)->>'nam_hoc_id') IS DISTINCT FROM (to_jsonb(OLD)->>'nam_hoc_id') THEN
    RAISE EXCEPTION 'Không được đổi nam_hoc_id' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- 13.2 Không ghi điểm khi tuần đã chốt
CREATE FUNCTION tg_diem_tuan_kiem_tra_chot() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_tt text;
BEGIN
  SELECT trang_thai INTO v_tt FROM tuan WHERE id = NEW.tuan_id FOR SHARE;
  IF v_tt = 'DA_CHOT' THEN
    RAISE EXCEPTION 'Tuần đã chốt, không được nhập hoặc sửa điểm' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.huy_luc IS NOT NULL THEN
    RAISE EXCEPTION 'Dòng điểm đã hủy không được sửa; tạo dòng mới' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- 13.3 Bảng chỉ thêm
CREATE FUNCTION tg_chi_them() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Bảng % chỉ được thêm, không sửa/xóa', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE FUNCTION tg_phien_ban_chi_thay_the() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xóa phiên bản kết quả' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT (OLD.hien_hanh AND NOT NEW.hien_hanh AND NEW.bi_thay_luc IS NOT NULL
          AND (to_jsonb(NEW) - 'hien_hanh' - 'bi_thay_luc') = (to_jsonb(OLD) - 'hien_hanh' - 'bi_thay_luc')) THEN
    RAISE EXCEPTION 'Phiên bản kết quả chỉ được đánh dấu bị thay thế' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;

-- 13.4 Một tuần chỉ thuộc một đợt: báo rõ tên tuần và tên đợt
CREATE FUNCTION tg_dot_tuan_bao_trung() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_dot text; v_tuan text;
BEGIN
  SELECT d.ten, t.ten INTO v_dot, v_tuan
    FROM dot_tuan dt JOIN dot_thi_dua d ON d.id = dt.dot_id JOIN tuan t ON t.id = dt.tuan_id
   WHERE dt.tuan_id = NEW.tuan_id AND dt.dot_id <> NEW.dot_id;
  IF FOUND THEN
    RAISE EXCEPTION '% đã thuộc %', v_tuan, v_dot USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END $$;

-- 13.5 Phản hồi: GVCN chỉ gửi cho lớp mình; tự gắn nhãn gửi sau chốt
CREATE FUNCTION tg_phan_hoi_kiem_tra() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.vai_tro_gui = 'GVCN' AND NOT EXISTS (
       SELECT 1 FROM vai_tro_nguoi_dung v
        WHERE v.nguoi_dung_id = NEW.nguoi_gui_id AND v.vai_tro = 'GVCN'
          AND v.lop_id = NEW.lop_id AND v.thu_hoi_luc IS NULL) THEN
    RAISE EXCEPTION 'GVCN chỉ gửi phản hồi cho lớp mình phụ trách' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.vai_tro_gui = 'BGH' AND NOT EXISTS (
       SELECT 1 FROM vai_tro_nguoi_dung v
        WHERE v.nguoi_dung_id = NEW.nguoi_gui_id AND v.vai_tro = 'BGH' AND v.thu_hoi_luc IS NULL) THEN
    RAISE EXCEPTION 'Người gửi không có vai trò BGH' USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW.gui_sau_chot := CASE WHEN NEW.tuan_id IS NOT NULL
                           THEN (SELECT trang_thai = 'DA_CHOT' FROM tuan WHERE id = NEW.tuan_id)
                           ELSE (SELECT trang_thai = 'DA_CHOT' FROM dot_thi_dua WHERE id = NEW.dot_id) END;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['nguoi_dung','nam_hoc','to_chuc','tuan','lop','vai_tro_nguoi_dung','co_do','phan_cong',
     'dot_thi_dua','dot_tuan','nguong_diem','tieu_chi','diem_tuan','diem_tuan_chi_tiet',
     'ket_qua_tuan_phien_ban','ket_qua_dot_phien_ban','mo_chot','phan_hoi','ghi_chu_bao_cao','cap_quyen_ho_tro'] LOOP
    EXECUTE format('CREATE TRIGGER a_khong_doi_pham_vi BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION tg_khong_doi_pham_vi()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['ket_qua_tuan','ket_qua_dot','lich_su_thay_doi','nhat_ky_he_thong'] LOOP
    EXECUTE format('CREATE TRIGGER z_chi_them BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION tg_chi_them()', t);
  END LOOP;
END $$;
CREATE TRIGGER d_bao_trung   BEFORE INSERT ON dot_tuan FOR EACH ROW EXECUTE FUNCTION tg_dot_tuan_bao_trung();
CREATE TRIGGER c_kiem_tra_chot BEFORE INSERT OR UPDATE ON diem_tuan FOR EACH ROW EXECUTE FUNCTION tg_diem_tuan_kiem_tra_chot();
CREATE TRIGGER c_chi_thay_the BEFORE UPDATE OR DELETE ON ket_qua_tuan_phien_ban FOR EACH ROW EXECUTE FUNCTION tg_phien_ban_chi_thay_the();
CREATE TRIGGER c_chi_thay_the BEFORE UPDATE OR DELETE ON ket_qua_dot_phien_ban  FOR EACH ROW EXECUTE FUNCTION tg_phien_ban_chi_thay_the();
CREATE TRIGGER c_kiem_tra BEFORE INSERT ON phan_hoi FOR EACH ROW EXECUTE FUNCTION tg_phan_hoi_kiem_tra();

-- ---------- 14. Row-Level Security ----------
CREATE FUNCTION ho_tro_hop_le(p_can_diem boolean) RETURNS boolean LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM cap_quyen_ho_tro g
                  WHERE g.truong_id = app_truong_id() AND g.qtht_id = app_qtht_id()
                    AND g.thu_hoi_luc IS NULL AND now() >= g.tu_luc AND now() < g.den_luc
                    AND (NOT p_can_diem OR g.pham_vi = 'DIEM_CHI_XEM'))
$$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['nguoi_dung','nam_hoc','to_chuc','tuan','lop','vai_tro_nguoi_dung','co_do','phan_cong',
     'dot_thi_dua','dot_tuan','nguong_diem','tieu_chi','diem_tuan','diem_tuan_chi_tiet',
     'ket_qua_tuan_phien_ban','ket_qua_tuan','ket_qua_dot_phien_ban','ket_qua_dot','mo_chot','phan_hoi',
     'ghi_chu_bao_cao','lich_su_thay_doi','cap_quyen_ho_tro'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app
      USING (truong_id = app_truong_id()
             AND (app_che_do() = 'TRUONG'
                  OR (app_che_do() = 'HO_TRO' AND ho_tro_hop_le(%L))))$p$,
      t, t = ANY (ARRAY['diem_tuan','diem_tuan_chi_tiet','ket_qua_tuan_phien_ban','ket_qua_tuan','ket_qua_dot_phien_ban',
                        'ket_qua_dot','mo_chot','phan_hoi','ghi_chu_bao_cao','lich_su_thay_doi']));
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app
      WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')
      WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;
DROP POLICY p_doc ON cap_quyen_ho_tro;
CREATE POLICY p_doc ON cap_quyen_ho_tro FOR SELECT TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() IN ('TRUONG','HO_TRO'));

-- QTHT (chế độ HE_THONG, đã đặt app.truong_id = trường đang thao tác) quản lý tài khoản QTT của trường đó:
-- chỉ được đọc/thêm/sửa tài khoản và vai trò, không đọc được dữ liệu nghiệp vụ nào khác.
CREATE POLICY p_he_thong_doc  ON nguoi_dung FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG');
CREATE POLICY p_he_thong_them ON nguoi_dung FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG');
CREATE POLICY p_he_thong_sua  ON nguoi_dung FOR UPDATE TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG')
  WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG');
CREATE POLICY p_he_thong_doc  ON vai_tro_nguoi_dung FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG');
CREATE POLICY p_he_thong_them ON vai_tro_nguoi_dung FOR INSERT TO qldt_app
  WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG' AND vai_tro = 'QUAN_TRI_TRUONG');
CREATE POLICY p_he_thong_them ON lich_su_thay_doi FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'HE_THONG');

-- ---------- 15. Quyền của tài khoản ứng dụng ----------
GRANT SELECT, INSERT ON truong TO qldt_app;
GRANT UPDATE (ten, trang_thai, la_gia_lap, sua_luc) ON truong TO qldt_app;
GRANT SELECT, INSERT ON nguoi_dung, nam_hoc, to_chuc, tuan, lop, vai_tro_nguoi_dung, co_do, phan_cong, dot_thi_dua,
      dot_tuan, nguong_diem, tieu_chi, diem_tuan, diem_tuan_chi_tiet, ket_qua_tuan_phien_ban, ket_qua_tuan,
      ket_qua_dot_phien_ban, ket_qua_dot, mo_chot, phan_hoi, ghi_chu_bao_cao, lich_su_thay_doi, cap_quyen_ho_tro TO qldt_app;
GRANT UPDATE (ho_ten, mat_khau_bam, kich_hoat, phai_doi_mk, phien_ban, sua_luc) ON nguoi_dung TO qldt_app;
GRANT UPDATE (tu_ngay, den_ngay, hien_tai, che_do_cham) ON nam_hoc TO qldt_app;
GRANT UPDATE (ten_don_vi, cap_tren, lanh_dao, dia_danh, logo, logo_mime) ON to_chuc TO qldt_app;
GRANT UPDATE (ten, tu_ngay, den_ngay, trang_thai, da_huy) ON tuan TO qldt_app;
GRANT UPDATE (ten, khoi, si_so, dang_dung) ON lop TO qldt_app;
GRANT UPDATE (thu_hoi_luc) ON vai_tro_nguoi_dung, phan_cong, cap_quyen_ho_tro TO qldt_app;
GRANT UPDATE (ho_ten, nguoi_dung_id, dang_dung) ON co_do TO qldt_app;
GRANT UPDATE (ten, trang_thai, da_huy) ON dot_thi_dua TO qldt_app;
GRANT UPDATE (toi_thieu, toi_da, sua_boi_id, sua_luc) ON nguong_diem TO qldt_app;
GRANT UPDATE (stt, ten, noi_dung, diem, ghi_chu, dang_dung, sua_luc) ON tieu_chi TO qldt_app;
GRANT UPDATE (tinh_trang, diem, ly_do_khong_cham, uu_diem, han_che, xac_nhan_ngoai_nguong,
              nguong_luc_xac_nhan, nguoi_nhap_id, sua_luc, huy_luc, huy_boi_id) ON diem_tuan TO qldt_app;
GRANT UPDATE (hien_hanh, bi_thay_luc) ON ket_qua_tuan_phien_ban, ket_qua_dot_phien_ban TO qldt_app;
GRANT UPDATE (nguoi_xac_nhan_id, vai_tro_xac_nhan, xac_nhan_luc, trang_thai, ghi_chu_xu_ly) ON mo_chot TO qldt_app;
GRANT UPDATE (trang_thai, tra_loi, nguoi_xu_ly_id, xu_ly_luc) ON phan_hoi TO qldt_app;
GRANT UPDATE (noi_dung) ON ghi_chu_bao_cao TO qldt_app;
-- Bảng hệ thống không chứa dữ liệu nghiệp vụ của trường
GRANT SELECT, INSERT ON quan_tri_he_thong TO qldt_app;
GRANT UPDATE (ho_ten, mat_khau_bam, kich_hoat, phai_doi_mk, phien_ban) ON quan_tri_he_thong TO qldt_app;
GRANT SELECT, INSERT ON nhat_ky_he_thong, dang_nhap_sai TO qldt_app;
GRANT SELECT, INSERT ON phien_dang_nhap TO qldt_app;
GRANT UPDATE (hoat_dong_luc, thu_hoi_luc) ON phien_dang_nhap TO qldt_app;
-- Không cấp DELETE, TRUNCATE cho qldt_app trên bất kỳ bảng nào.

RESET ROLE;
