-- 029 – Đồng bộ kết quả thi đua sang Google Sheets (OAuth 2.0 theo từng trường, mục XV).
-- Chỉ thêm bảng mới; không sửa bảng cũ. Token Google được mã hóa AES-256-GCM ở tầng ứng dụng.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

-- Email Google đã xác minh của người dùng (bằng đăng nhập Google, không gửi thư).
CREATE TABLE xac_minh_email (
  truong_id     bigint NOT NULL,
  nguoi_dung_id bigint NOT NULL,
  email         text NOT NULL CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254),
  google_sub    text,
  khai_bao_luc  timestamptz NOT NULL DEFAULT now(),
  xac_minh_luc  timestamptz,
  PRIMARY KEY (nguoi_dung_id),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- Kết nối Google của trường (mỗi trường tối đa một kết nối đang dùng).
CREATE TABLE ket_noi_google (
  truong_id     bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nguoi_dung_id bigint NOT NULL,
  email         text NOT NULL,
  google_sub    text NOT NULL,
  refresh_mh    bytea,                    -- refresh token đã mã hóa; NULL sau khi ngắt
  pham_vi       text NOT NULL,
  trang_thai    text NOT NULL DEFAULT 'HOAT_DONG' CHECK (trang_thai IN ('HOAT_DONG','CAN_KET_NOI_LAI','DA_NGAT')),
  ket_noi_luc   timestamptz NOT NULL DEFAULT now(),
  kiem_tra_luc  timestamptz,
  ngat_luc      timestamptz,
  loi           text,
  UNIQUE (truong_id, id),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX ket_noi_google_dang_dung_uq ON ket_noi_google (truong_id) WHERE trang_thai <> 'DA_NGAT';

-- File Google Sheets của mỗi năm học (file cũ giữ lại khi đổi email: hien_hanh = false).
CREATE TABLE google_sheet (
  truong_id      bigint NOT NULL,
  nam_hoc_id     bigint NOT NULL,
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ket_noi_id     bigint NOT NULL,
  spreadsheet_id text NOT NULL,
  sheet_id       bigint NOT NULL,
  duong_dan      text NOT NULL,
  hien_hanh      boolean NOT NULL DEFAULT true,
  tao_luc        timestamptz NOT NULL DEFAULT now(),
  kiem_tra_luc   timestamptz,
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, ket_noi_id) REFERENCES ket_noi_google (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX google_sheet_hien_hanh_uq ON google_sheet (nam_hoc_id) WHERE hien_hanh;

-- Hàng đợi kiêm nhật ký đồng bộ.
CREATE TABLE dong_bo_sheet (
  truong_id     bigint NOT NULL,
  nam_hoc_id    bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id       bigint,                   -- NULL = đồng bộ toàn bộ
  loai          text NOT NULL CHECK (loai IN ('SAU_CHOT','DONG_BO_LAI','TOAN_BO','KET_NOI')),
  trang_thai    text NOT NULL DEFAULT 'CHUA' CHECK (trang_thai IN ('CHUA','DANG','THANH_CONG','THAT_BAI','CHO_LAI')),
  so_lop        integer, so_thanh_cong integer, so_that_bai integer,
  cau_truc      text,
  loi           text,
  lan_thu       integer NOT NULL DEFAULT 0,
  nguoi_tao_id  bigint,
  tao_luc       timestamptz NOT NULL DEFAULT now(),
  bat_dau_luc   timestamptz,
  xong_luc      timestamptz,
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX dong_bo_sheet_cho_ix ON dong_bo_sheet (truong_id) WHERE trang_thai IN ('CHUA','DANG','CHO_LAI');

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['xac_minh_email','ket_noi_google','google_sheet','dong_bo_sheet'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;
GRANT SELECT, INSERT ON xac_minh_email, ket_noi_google, google_sheet, dong_bo_sheet TO qldt_app;
GRANT UPDATE (email, google_sub, khai_bao_luc, xac_minh_luc) ON xac_minh_email TO qldt_app;
GRANT UPDATE (refresh_mh, pham_vi, trang_thai, kiem_tra_luc, ngat_luc, loi) ON ket_noi_google TO qldt_app;
GRANT UPDATE (hien_hanh, kiem_tra_luc) ON google_sheet TO qldt_app;
GRANT UPDATE (trang_thai, so_lop, so_thanh_cong, so_that_bai, cau_truc, loi, lan_thu, bat_dau_luc, xong_luc) ON dong_bo_sheet TO qldt_app;

-- Danh sách trường đang có yêu cầu đồng bộ tồn đọng, để lịch chạy hằng ngày biết vào trường nào.
-- Chỉ chứa mã trường, không có dữ liệu nghiệp vụ.
CREATE TABLE sheet_cho (
  truong_id  bigint PRIMARY KEY REFERENCES truong(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  cap_nhat_luc timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON sheet_cho TO qldt_app;

RESET ROLE;
