-- 002 – Cho phép bỏ tuần khỏi đợt (khi đợt chưa chốt) và giải phóng tuần khi hủy đợt.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

CREATE POLICY p_xoa ON dot_tuan FOR DELETE TO qldt_app
  USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG');
GRANT DELETE ON dot_tuan TO qldt_app;

CREATE FUNCTION tg_dot_tuan_chan_xoa_khi_chot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT trang_thai FROM dot_thi_dua WHERE id = OLD.dot_id) = 'DA_CHOT' THEN
    RAISE EXCEPTION 'Đợt đã chốt, không bỏ tuần được' USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER e_chan_xoa_khi_chot BEFORE DELETE ON dot_tuan FOR EACH ROW EXECUTE FUNCTION tg_dot_tuan_chan_xoa_khi_chot();

RESET ROLE;
