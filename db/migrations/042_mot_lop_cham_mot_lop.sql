-- Một lớp cờ đỏ chỉ kiểm tra MỘT lớp trong một tuần (yêu cầu người dùng 15/12/2026).
-- Chặn ở CSDL bằng trigger (không sửa dữ liệu cũ); khóa advisory theo (tuần, lớp chấm) để hai giao dịch đồng thời không cùng lọt.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
CREATE OR REPLACE FUNCTION kt_mot_lop_cham() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.thu_hoi_luc IS NOT NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('phan_cong:' || NEW.tuan_id || ':' || NEW.lop_cham_id, 0));
  IF EXISTS (SELECT 1 FROM phan_cong WHERE tuan_id = NEW.tuan_id AND lop_cham_id = NEW.lop_cham_id
               AND thu_hoi_luc IS NULL AND id IS DISTINCT FROM NEW.id) THEN
    RAISE EXCEPTION 'Cờ đỏ một lớp chỉ được kiểm tra một lớp trong tuần.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tg_mot_lop_cham ON phan_cong;
CREATE TRIGGER tg_mot_lop_cham BEFORE INSERT OR UPDATE OF lop_cham_id, tuan_id, thu_hoi_luc ON phan_cong
  FOR EACH ROW EXECUTE FUNCTION kt_mot_lop_cham();
RESET ROLE;
