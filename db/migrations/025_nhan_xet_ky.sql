-- 025 – Nhận xét của báo cáo tổng hợp đợt / học kỳ / năm học (định dạng như báo cáo tuần).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE nhan_xet_ky (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  khoa         text NOT NULL CHECK (khoa ~ '^(DOT:[0-9]+|HK1|HK2|NAM)$'),
  noi_dung     text CHECK (length(noi_dung) <= 5000),
  uu_diem      text CHECK (length(uu_diem) <= 5000),
  han_che      text CHECK (length(han_che) <= 5000),
  chu_thich    text CHECK (length(chu_thich) <= 20000),
  tu_dong      jsonb,
  nguoi_sua_id bigint NOT NULL,
  sua_luc      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (truong_id, nam_hoc_id, khoa),
  FOREIGN KEY (truong_id, nam_hoc_id) REFERENCES nam_hoc (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_sua_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE nhan_xet_ky ENABLE ROW LEVEL SECURITY;
ALTER TABLE nhan_xet_ky FORCE ROW LEVEL SECURITY;
CREATE POLICY p_doc ON nhan_xet_ky FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_them ON nhan_xet_ky FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
CREATE POLICY p_sua ON nhan_xet_ky FOR UPDATE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
GRANT SELECT, INSERT ON nhan_xet_ky TO qldt_app;
GRANT UPDATE (noi_dung, uu_diem, han_che, chu_thich, tu_dong, nguoi_sua_id, sua_luc) ON nhan_xet_ky TO qldt_app;

RESET ROLE;
