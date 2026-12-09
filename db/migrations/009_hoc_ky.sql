-- 009 – Thời gian từng học kỳ trong năm học (mặc định: HK1 = 18 tuần đầu, HK2 = phần còn lại).
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE nam_hoc
  ADD COLUMN hk1_tu date, ADD COLUMN hk1_den date, ADD COLUMN hk2_tu date, ADD COLUMN hk2_den date,
  ADD CONSTRAINT nam_hoc_hoc_ky_ck CHECK (
    (hk1_tu IS NULL AND hk1_den IS NULL AND hk2_tu IS NULL AND hk2_den IS NULL)
    OR (tu_ngay <= hk1_tu AND hk1_tu <= hk1_den AND hk1_den < hk2_tu AND hk2_tu <= hk2_den AND hk2_den <= den_ngay));

-- Bảng có FORCE RLS: tạm tắt để điền dữ liệu cho mọi trường.
ALTER TABLE nam_hoc NO FORCE ROW LEVEL SECURITY;
UPDATE nam_hoc n SET hk1_tu = n.tu_ngay, hk1_den = w.t2 + 125, hk2_tu = w.t2 + 126, hk2_den = n.den_ngay
  FROM (SELECT id, CASE WHEN date_trunc('week', tu_ngay)::date < tu_ngay THEN date_trunc('week', tu_ngay)::date + 7
                        ELSE tu_ngay END AS t2 FROM nam_hoc) w
 WHERE w.id = n.id AND w.t2 + 126 <= n.den_ngay;
ALTER TABLE nam_hoc FORCE ROW LEVEL SECURITY;

GRANT UPDATE (hk1_tu, hk1_den, hk2_tu, hk2_den) ON nam_hoc TO qldt_app;

RESET ROLE;
