-- 043 – Thứ tự xoay vòng mới (yêu cầu người dùng 15/12/2026): 10A1 › 10A2 › … › 11B1 › … › 12C6 › 10A1.
-- Tuần 1: mỗi lớp kiểm tra lớp liền sau; tuần 2 cách 2 lớp; … Không lớp nào tự kiểm tra.
-- Chỉ xoay lại các tuần CHƯA BẮT ĐẦU, chưa chốt, chưa khóa phân công và chưa sửa tay; tuần đã qua giữ nguyên.
SET ROLE qldt_owner;
SET search_path = qldt, pg_catalog;

ALTER TABLE tuan NO FORCE ROW LEVEL SECURITY;
ALTER TABLE lop NO FORCE ROW LEVEL SECURITY;
ALTER TABLE phan_cong NO FORCE ROW LEVEL SECURITY;

CREATE TEMP TABLE tuan_xoay ON COMMIT DROP AS
SELECT t.id, t.truong_id, t.nam_hoc_id, t.so_tuan,
       (SELECT p.nguoi_cap_id FROM phan_cong p WHERE p.tuan_id = t.id AND p.thu_hoi_luc IS NULL LIMIT 1) AS nguoi_cap_id
  FROM tuan t
 WHERE NOT t.da_huy AND t.trang_thai = 'MO' AND t.pc_khoa_luc IS NULL
   AND t.tu_ngay > (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
   AND EXISTS (SELECT 1 FROM phan_cong p WHERE p.tuan_id = t.id AND p.thu_hoi_luc IS NULL)
   AND NOT EXISTS (SELECT 1 FROM phan_cong p WHERE p.tuan_id = t.id AND p.thu_hoi_luc IS NULL AND p.loai <> 'XOAY_VONG');

UPDATE phan_cong p SET thu_hoi_luc = now() FROM tuan_xoay x WHERE p.tuan_id = x.id AND p.thu_hoi_luc IS NULL;

WITH l AS (
  SELECT l.id, l.nam_hoc_id, (row_number() OVER w) - 1 AS i, count(*) OVER (PARTITION BY l.nam_hoc_id) AS n
    FROM lop l WHERE l.dang_dung
  WINDOW w AS (PARTITION BY l.nam_hoc_id ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten)
)
INSERT INTO phan_cong (truong_id, nam_hoc_id, tuan_id, lop_cham_id, lop_bi_cham_id, loai, nguoi_cap_id)
SELECT x.truong_id, x.nam_hoc_id, x.id, a.id, b.id, 'XOAY_VONG', x.nguoi_cap_id
  FROM tuan_xoay x
  JOIN l a ON a.nam_hoc_id = x.nam_hoc_id AND a.n >= 2
  JOIN l b ON b.nam_hoc_id = x.nam_hoc_id
              AND b.i = (a.i + ((greatest(x.so_tuan, 1) - 1) % (a.n - 1)) + 1) % a.n;

ALTER TABLE phan_cong FORCE ROW LEVEL SECURITY;
ALTER TABLE lop FORCE ROW LEVEL SECURITY;
ALTER TABLE tuan FORCE ROW LEVEL SECURITY;
RESET ROLE;
