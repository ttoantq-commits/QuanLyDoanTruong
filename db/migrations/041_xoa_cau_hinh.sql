-- Cho phép xóa mục cấu hình nhập nhầm (lớp, học sinh, cờ đỏ, barem, năm học chưa dùng).
-- Dịch vụ thử xóa; còn dữ liệu liên quan (khóa ngoại RESTRICT) thì chuyển sang Ngừng.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['lop','hoc_sinh','co_do','tieu_chi','nam_hoc','tuan','nguong_diem','dot_thi_dua','phan_cong'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'qldt' AND tablename = t AND policyname = 'p_xoa') THEN
      EXECUTE format($p$CREATE POLICY p_xoa ON %I FOR DELETE TO qldt_app USING (truong_id = app_truong_id() AND app_che_do() = 'TRUONG')$p$, t);
    END IF;
    EXECUTE format('GRANT DELETE ON %I TO qldt_app', t);
  END LOOP;
END $$;
RESET ROLE;
