-- 012 – Ưu điểm / hạn chế chung của báo cáo tuần; kế hoạch tuần (Bí thư nhập) và góp ý kế hoạch.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nhan_xet_tuan
  ADD COLUMN uu_diem text CHECK (uu_diem IS NULL OR length(uu_diem) <= 5000),
  ADD COLUMN han_che text CHECK (han_che IS NULL OR length(han_che) <= 5000);
GRANT UPDATE (uu_diem, han_che) ON nhan_xet_tuan TO qldt_app;

CREATE TABLE ke_hoach_tuan (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  tuan_id      bigint NOT NULL PRIMARY KEY,
  noi_dung     text NOT NULL CHECK (length(noi_dung) <= 10000),
  nguoi_sua_id bigint NOT NULL,
  sua_luc      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_sua_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE gop_y_ke_hoach (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuan_id      bigint NOT NULL,
  nguoi_gui_id bigint NOT NULL,
  noi_dung     text NOT NULL CHECK (length(btrim(noi_dung)) > 0 AND length(noi_dung) <= 2000),
  gui_luc      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_gui_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX gop_y_tuan_ix ON gop_y_ke_hoach (tuan_id, id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ke_hoach_tuan','gop_y_ke_hoach'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT ON ke_hoach_tuan, gop_y_ke_hoach TO qldt_app;
GRANT UPDATE (noi_dung, nguoi_sua_id, sua_luc) ON ke_hoach_tuan TO qldt_app;

RESET ROLE;
