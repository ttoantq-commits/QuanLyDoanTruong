// Tổ chức Đoàn và cán sự lớp: gán chức vụ cho giáo viên hoặc học sinh.
// Tên chức vụ tự đặt theo người giữ: giáo viên → "Bí thư chi đoàn Giáo viên", học sinh → "Bí thư chi đoàn lớp 10A2", "Lớp trưởng lớp 10A2".
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { soSanhHoTen } from "@/lib/dinh-dang";

export const CHUC_VU = ["BI_THU", "PHO_BI_THU", "UV_BTV", "UV_BCH", "BI_THU_CD", "PHO_BI_THU_CD", "LOP_TRUONG", "LOP_PHO"] as const;
export type ChucVu = (typeof CHUC_VU)[number];
export const NHAN_CHUC_VU: Record<ChucVu, string> = {
  BI_THU: "Bí thư Đoàn trường", PHO_BI_THU: "Phó Bí thư Đoàn trường", UV_BTV: "UV BTV Đoàn trường", UV_BCH: "UV BCH Đoàn trường",
  BI_THU_CD: "Bí thư chi đoàn", PHO_BI_THU_CD: "Phó Bí thư chi đoàn", LOP_TRUONG: "Lớp trưởng", LOP_PHO: "Lớp phó",
};
/** Chức vụ chỉ dành cho học sinh. */
export const CHI_HOC_SINH: ChucVu[] = ["LOP_TRUONG", "LOP_PHO"];
export const SUA_TCD: VaiTro[] = ["DOAN_TRUONG", "PHU_TRACH", "QUAN_TRI_TRUONG"];

export function tenChucVu(cv: ChucVu, tenLop: string | null): string {
  if (cv === "BI_THU_CD" || cv === "PHO_BI_THU_CD") return `${NHAN_CHUC_VU[cv]} ${tenLop ? `lớp ${tenLop}` : "Giáo viên"}`;
  if (cv === "LOP_TRUONG" || cv === "LOP_PHO") return `${NHAN_CHUC_VU[cv]} lớp ${tenLop ?? "?"}`;
  return NHAN_CHUC_VU[cv];
}

export type ThanhVienDoan = {
  loai: "GV" | "HS"; nguoiId: string; hoTen: string; tenLop: string | null;
  chucVu: ChucVu[]; tenChucVu: string[];
};

function namHoc(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}

/** Ai được xem trang Tổ chức Đoàn. */
export const XEM_TCD: VaiTro[] = [...SUA_TCD, "BGH", "GVCN", "CO_DO", "CAN_BO_LOP"];
/** Chức vụ cấp Đoàn trường (ai cũng thấy). */
export const CAP_TRUONG: ChucVu[] = ["BI_THU", "PHO_BI_THU", "UV_BTV", "UV_BCH"];

/**
 * Phạm vi xem: null = cả trường (Đoàn trường, Phụ trách, Quản trị, BGH).
 * GVCN, cờ đỏ, cán bộ lớp chỉ thấy lớp mình: lớp chủ nhiệm / lớp của vai trò / lớp của học sinh gắn với tài khoản.
 */
export async function lopCuaToi(p: PhienTruong): Promise<Set<string> | null> {
  if (p.vaiTro.some((v) => (["DOAN_TRUONG", "PHU_TRACH", "QUAN_TRI_TRUONG", "BGH"] as VaiTro[]).includes(v.vaiTro))) return null;
  const ds = new Set(p.vaiTro.filter((v) => v.lopId).map((v) => v.lopId!));
  if (p.namHoc) {
    const r = await giaoDich(nguCanh(p), (c) => c.query(
      `SELECT lop_id FROM hoc_sinh WHERE nam_hoc_id = $1 AND nguoi_dung_id = $2
       UNION SELECT lop_id FROM co_do WHERE nam_hoc_id = $1 AND nguoi_dung_id = $2 AND dang_dung`, [p.namHoc!.id, p.nguoiDung.id]));
    for (const x of r.rows) ds.add(String(x.lop_id));
  }
  return ds;
}

export async function danhSachToChucDoan(p: PhienTruong): Promise<ThanhVienDoan[]> {
  batBuocVaiTro(p, ...XEM_TCD);
  const nh = namHoc(p);
  const pham = await lopCuaToi(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT cv.chuc_vu, cv.giao_vien_id, cv.hoc_sinh_id, coalesce(g.ho_ten, h.ho_ten) AS ho_ten, l.ten AS ten_lop,
              l.khoi, length(l.ten) AS dai, h.lop_id
         FROM chuc_vu_doan cv
         LEFT JOIN giao_vien g ON g.id = cv.giao_vien_id
         LEFT JOIN hoc_sinh h ON h.id = cv.hoc_sinh_id
         LEFT JOIN lop l ON l.id = h.lop_id
        WHERE cv.nam_hoc_id = $1`, [nh.id]);
    const theoNguoi = new Map<string, ThanhVienDoan & { khoi: number | null; dai: number }>();
    for (const x of r.rows) {
      // Lớp khác: chỉ thấy chức vụ cấp Đoàn trường.
      if (pham && !CAP_TRUONG.includes(x.chuc_vu) && !(x.lop_id && pham.has(String(x.lop_id)))) continue;
      const loai: "GV" | "HS" = x.giao_vien_id ? "GV" : "HS";
      const nguoiId = String(x.giao_vien_id ?? x.hoc_sinh_id);
      const k = `${loai}:${nguoiId}`;
      const tv: ThanhVienDoan & { khoi: number | null; dai: number } = theoNguoi.get(k) ?? { loai, nguoiId, hoTen: x.ho_ten, tenLop: x.ten_lop, chucVu: [] as ChucVu[], tenChucVu: [] as string[], khoi: x.khoi, dai: x.dai };
      tv.chucVu.push(x.chuc_vu);
      theoNguoi.set(k, tv);
    }
    const hang = (t: ThanhVienDoan) => Math.min(...t.chucVu.map((cv) => CHUC_VU.indexOf(cv)));
    return [...theoNguoi.values()]
      .map((t) => {
        t.chucVu.sort((a, b) => CHUC_VU.indexOf(a) - CHUC_VU.indexOf(b));
        t.tenChucVu = t.chucVu.map((cv) => tenChucVu(cv, t.tenLop));
        return t;
      })
      .sort((a, b) => hang(a) - hang(b) || (a.loai === b.loai ? 0 : a.loai === "GV" ? -1 : 1)
        || (a.khoi ?? 99) - (b.khoi ?? 99) || a.dai - b.dai || (a.tenLop ?? "").localeCompare(b.tenLop ?? "") || soSanhHoTen(a.hoTen, b.hoTen))
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map(({ khoi: _k, dai: _d, ...t }) => t);
  });
}

/** Đặt toàn bộ chức vụ của một người (thay cho chức vụ cũ). Danh sách rỗng = bỏ khỏi tổ chức. */
export async function luuChucVu(p: PhienTruong, v: { loai: "GV" | "HS"; nguoiId: string; chucVu: string[] }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_TCD);
  const nh = namHoc(p);
  const id = kiemTra(ID, v.nguoiId);
  const ds = [...new Set(v.chucVu)];
  for (const cv of ds) if (!CHUC_VU.includes(cv as ChucVu)) throw new LoiNghiepVu("Chức vụ không hợp lệ.");
  if (v.loai === "GV" && ds.some((cv) => CHI_HOC_SINH.includes(cv as ChucVu))) throw new LoiNghiepVu("Lớp trưởng, lớp phó chỉ chọn cho học sinh.");
  const cot = v.loai === "GV" ? "giao_vien_id" : "hoc_sinh_id";
  const bang = v.loai === "GV" ? "giao_vien" : "hoc_sinh";
  await giaoDich(nguCanh(p), async (c) => {
    const ng = (await c.query(`SELECT ho_ten FROM ${bang} WHERE id = $1 AND nam_hoc_id = $2`, [id, nh.id])).rows[0];
    if (!ng) throw new LoiNghiepVu(v.loai === "GV" ? "Không tìm thấy giáo viên." : "Không tìm thấy học sinh.");
    const cu = (await c.query(`DELETE FROM chuc_vu_doan WHERE ${cot} = $1 RETURNING chuc_vu`, [id])).rows.map((x) => x.chuc_vu);
    for (const cv of ds) {
      await c.query(`INSERT INTO chuc_vu_doan (truong_id, nam_hoc_id, ${cot}, chuc_vu) VALUES ($1,$2,$3,$4)`, [p.truong.id, nh.id, id, cv]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "chuc_vu_doan", banGhiId: id, hanhDong: "SUA", cu: { hoTen: ng.ho_ten, chucVu: cu }, moi: { chucVu: ds } });
  });
}

// ---------- Danh sách gọn theo nhóm (bộ lọc trên trang Tổ chức Đoàn) ----------
export const NHOM_TCD = { bch: "BCH Đoàn trường", chidoan: "Chi đoàn", codo: "Cờ đỏ", cansu: "Cán sự lớp" } as const;
export type NhomTcd = keyof typeof NHOM_TCD;
export type DongTcd = { hoTen: string; chucVu: string; phu: string | null };

const NHAN_GON: Partial<Record<ChucVu, string>> = {
  BI_THU: "Bí thư Đoàn trường", PHO_BI_THU: "Phó Bí thư Đoàn trường", UV_BTV: "UVBTV", UV_BCH: "UVBCH",
  BI_THU_CD: "Bí thư Chi đoàn", PHO_BI_THU_CD: "Phó Bí thư Chi đoàn", LOP_TRUONG: "Lớp trưởng", LOP_PHO: "Lớp phó",
};

/** Danh sách đánh số theo nhóm: BCH (Bí thư → Phó → UVBTV → UVBCH), chi đoàn / cán sự (lớp tăng dần), cờ đỏ (lớp tăng dần). */
/** Danh sách đánh số theo nhóm, cả trường: BCH (Bí thư → Phó → UVBTV → UVBCH), chi đoàn / cán sự / cờ đỏ (lớp tăng dần › tên › họ). */
export async function danhSachTheoNhom(p: PhienTruong, nhom: NhomTcd): Promise<DongTcd[]> {
  batBuocVaiTro(p, ...XEM_TCD);
  const nh = namHoc(p);
  // USER RULE 15/12: danh sách theo nhóm hiện ĐẦY ĐỦ cả trường cho mọi người xem được trang (chỉ họ tên + chức vụ).
  if (nhom === "codo") {
    return giaoDich(nguCanh(p), async (c) => {
      const r = (await c.query(
        `SELECT c.ho_ten, c.lop_id, l.ten AS ten_lop, l.khoi, length(l.ten) AS dai FROM co_do c JOIN lop l ON l.id = c.lop_id
          WHERE c.nam_hoc_id = $1 AND c.dang_dung`, [nh.id])).rows;
      return r.sort((a, b) => (a.khoi ?? 99) - (b.khoi ?? 99) || a.dai - b.dai || a.ten_lop.localeCompare(b.ten_lop) || soSanhHoTen(a.ho_ten, b.ho_ten))
        .map((x) => ({ hoTen: x.ho_ten, chucVu: `Cờ đỏ lớp ${x.ten_lop}`, phu: null }));
    });
  }
  const chon: ChucVu[] = nhom === "bch" ? CAP_TRUONG : nhom === "chidoan" ? ["BI_THU_CD", "PHO_BI_THU_CD"] : ["LOP_TRUONG", "LOP_PHO"];
  return giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(
      `SELECT cv.chuc_vu, cv.giao_vien_id, coalesce(g.ho_ten, h.ho_ten) AS ho_ten, l.ten AS ten_lop, l.khoi, length(l.ten) AS dai, h.lop_id
         FROM chuc_vu_doan cv
         LEFT JOIN giao_vien g ON g.id = cv.giao_vien_id
         LEFT JOIN hoc_sinh h ON h.id = cv.hoc_sinh_id
         LEFT JOIN lop l ON l.id = h.lop_id
        WHERE cv.nam_hoc_id = $1 AND cv.chuc_vu = ANY($2::text[])`, [nh.id, chon])).rows;
    if (nhom === "bch") {
      // Mỗi người một dòng, chức vụ cao nhất; giáo viên trước học sinh cùng chức vụ.
      const m = new Map<string, (typeof r)[number]>();
      for (const x of r) {
        const k = `${x.giao_vien_id ? "GV" : "HS"}:${x.ho_ten}:${x.ten_lop ?? ""}`;
        const cu = m.get(k);
        if (!cu || chon.indexOf(x.chuc_vu) < chon.indexOf(cu.chuc_vu)) m.set(k, x);
      }
      return [...m.values()]
        .sort((a, b) => chon.indexOf(a.chuc_vu) - chon.indexOf(b.chuc_vu) || (a.giao_vien_id ? 0 : 1) - (b.giao_vien_id ? 0 : 1)
          || (a.khoi ?? 99) - (b.khoi ?? 99) || (a.dai ?? 0) - (b.dai ?? 0) || (a.ten_lop ?? "").localeCompare(b.ten_lop ?? "") || soSanhHoTen(a.ho_ten, b.ho_ten))
        .map((x) => ({ hoTen: x.ho_ten, chucVu: NHAN_GON[x.chuc_vu as ChucVu]!, phu: x.giao_vien_id ? "Giáo viên" : `Học sinh ${x.ten_lop ?? ""}`.trim() }));
    }
    // Chi đoàn / cán sự: theo lớp tăng dần (chi đoàn giáo viên cuối), trong lớp: Bí thư trước Phó / Lớp trưởng trước Lớp phó.
    return r.sort((a, b) => (a.ten_lop ? 0 : 1) - (b.ten_lop ? 0 : 1) || (a.khoi ?? 99) - (b.khoi ?? 99) || (a.dai ?? 0) - (b.dai ?? 0)
        || (a.ten_lop ?? "").localeCompare(b.ten_lop ?? "") || chon.indexOf(a.chuc_vu) - chon.indexOf(b.chuc_vu) || soSanhHoTen(a.ho_ten, b.ho_ten))
      .map((x) => ({ hoTen: x.ho_ten, chucVu: `${NHAN_GON[x.chuc_vu as ChucVu]} ${x.ten_lop ?? "Giáo viên"}`, phu: null }));
  });
}
