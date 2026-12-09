-- 018 – Quản trị giao nhiệm vụ (một hoặc nhiều dòng) cho nhóm người hoặc một người; người nhận đánh dấu đã xong.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE TABLE nhiem_vu (
  truong_id     bigint NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  noi_dung      text NOT NULL CHECK (length(btrim(noi_dung)) > 0 AND length(noi_dung) <= 4000),
  doi_tuong     text NOT NULL CHECK (doi_tuong IN ('TAT_CA','CO_DO','GVCN','BGH','NGUOI')),
  nguoi_nhan_id bigint,
  han           date,
  nguoi_giao_id bigint NOT NULL,
  giao_luc      timestamptz NOT NULL DEFAULT now(),
  huy_luc       timestamptz,
  CHECK ((doi_tuong = 'NGUOI') = (nguoi_nhan_id IS NOT NULL)),
  FOREIGN KEY (truong_id, nguoi_nhan_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (truong_id, nguoi_giao_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE TABLE nhiem_vu_xong (
  truong_id     bigint NOT NULL,
  nhiem_vu_id   bigint NOT NULL REFERENCES nhiem_vu (id) ON DELETE CASCADE,
  nguoi_dung_id bigint NOT NULL,
  xong_luc      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (nhiem_vu_id, nguoi_dung_id),
  FOREIGN KEY (truong_id, nguoi_dung_id) REFERENCES nguoi_dung (truong_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['nhiem_vu','nhiem_vu_xong'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_doc ON %I FOR SELECT TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_them ON %I FOR INSERT TO qldt_app WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_sua ON %I FOR UPDATE TO qldt_app
      USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG') WITH CHECK (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    EXECUTE format($p$CREATE POLICY p_xoa ON %I FOR DELETE TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
  END LOOP;
END $$;
GRANT SELECT, INSERT ON nhiem_vu, nhiem_vu_xong TO qldt_app;
GRANT UPDATE (huy_luc) ON nhiem_vu TO qldt_app;
GRANT DELETE ON nhiem_vu_xong TO qldt_app;

RESET ROLE;
