-- 011 – Nhận xét chung của báo cáo tuần; tin nhắn (nhóm cờ đỏ và chat riêng cờ đỏ ↔ quản trị).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE nhan_xet_tuan (
  truong_id    bigint NOT NULL,
  nam_hoc_id   bigint NOT NULL,
  tuan_id      bigint NOT NULL PRIMARY KEY,
  noi_dung     text NOT NULL CHECK (length(noi_dung) <= 5000),
  nguoi_sua_id bigint NOT NULL,
  sua_luc      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (truong_id, nam_hoc_id, tuan_id) REFERENCES tuan (truong_id, nam_hoc_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_sua_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- kenh NHOM_CO_DO: nhóm chung; RIENG: hội thoại riêng giữa một cờ đỏ (chu_de_id) và quản trị.
CREATE TABLE tin_nhan (
  truong_id    bigint NOT NULL,
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kenh         text NOT NULL CHECK (kenh IN ('NHOM_CO_DO','RIENG')),
  chu_de_id    bigint,
  nguoi_gui_id bigint NOT NULL,
  noi_dung     text NOT NULL CHECK (length(btrim(noi_dung)) > 0 AND length(noi_dung) <= 2000),
  gui_luc      timestamptz NOT NULL DEFAULT now(),
  CHECK ((kenh = 'RIENG') = (chu_de_id IS NOT NULL)),
  FOREIGN KEY (truong_id, chu_de_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_gui_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX tin_nhan_kenh_ix ON tin_nhan (truong_id, kenh, chu_de_id, id DESC);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['nhan_xet_tuan','tin_nhan'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT ON nhan_xet_tuan, tin_nhan TO qldt_app;
GRANT UPDATE (noi_dung, nguoi_sua_id, sua_luc) ON nhan_xet_tuan TO qldt_app;

RESET ROLE;
