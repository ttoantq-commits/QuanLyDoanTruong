// Module 3: phân công cờ đỏ theo tuần và nhập điểm tuần (G0_FINAL 3.3, 3.4).
// - Phân công xoay vòng: lớp thứ i chấm lớp thứ (i + k) mod n, k = (số tuần mod (n − 1)) + 1, nên không lớp nào tự chấm mình.
// - Chưa nhập = không có dòng điểm hiệu lực. Điểm 0 là điểm thật. "Không chấm" bắt buộc có lý do.
// - Sửa điểm = hủy dòng cũ + thêm dòng mới, nên lịch sử còn nguyên. Tuần đã chốt thì CSDL từ chối ghi.
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import { DIEM } from "@/lib/services/nam-hoc";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { xepTheoTen } from "@/lib/dinh-dang";

const XEM: VaiTro[] = ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG", "BGH", "CO_DO"];
/** Vai trò được nhập điểm cho mọi lớp (không cần phân công). */
const NHAP_MOI_LOP: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG"];
const THU_TU_LOP = `l.khoi NULLS LAST, length(l.ten), l.ten`;
/** Thứ tự xoay vòng: 10A1, 10A2, …, 10A8, 11B1, …, 12C6 (vòng lại 10A1).
 *  Tuần 1: 10A1 kiểm tra 10A2, …, 12C6 kiểm tra 10A1; tuần 2: 10A1 kiểm tra 10A3, … */
const THU_TU_XOAY = THU_TU_LOP;
const LY_DO = z.string().trim().min(1, "Vui lòng nhập lý do.").max(500, "Lý do quá dài.");
const GHI_CHU = z.string().trim().max(2000, "Nội dung quá dài.");

/** Đổi chuỗi điểm (tối đa 2 chữ số thập phân) sang số nguyên phần trăm để cộng không sai số. */
export function sangXu(s: string): number {
  const am = s.startsWith("-");
  const [nguyen, le = ""] = s.replace("-", "").split(".");
  const v = Number(nguyen) * 100 + Number((le + "00").slice(0, 2));
  return am ? -v : v;
}
export function tuXu(v: number): string {
  const am = v < 0;
  const a = Math.abs(v);
  const s = `${Math.floor(a / 100)}${a % 100 ? "." + String(a % 100).padStart(2, "0").replace(/0$/, "") : ""}`;
  return am && a ? "-" + s : s;
}

function namHocHienTai(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}

type TuanRow = { id: string; soTuan: number; ten: string; tuNgay: string; denNgay: string; trangThai: "MO" | "DA_CHOT"; pcKhoa: boolean };
async function layTuan(c: PoolClient, namHocId: string, tuanId: string): Promise<TuanRow> {
  const r = await c.query(
    `SELECT id, so_tuan, ten, tu_ngay, den_ngay, trang_thai, pc_khoa_luc FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`,
    [tuanId, namHocId],
  );
  const x = r.rows[0];
  if (!x) throw new LoiNghiepVu("Không tìm thấy tuần (hoặc tuần đã hủy).");
  return { id: String(x.id), soTuan: x.so_tuan, ten: x.ten, tuNgay: x.tu_ngay, denNgay: x.den_ngay, trangThai: x.trang_thai, pcKhoa: !!x.pc_khoa_luc };
}

/** Các lớp mà người dùng (cờ đỏ) thuộc về trong năm học. */
async function lopCuaCoDo(c: PoolClient, p: PhienTruong, namHocId: string): Promise<string[]> {
  const r = await c.query(`SELECT DISTINCT lop_id FROM co_do WHERE nam_hoc_id = $1 AND nguoi_dung_id = $2 AND dang_dung`, [namHocId, p.nguoiDung.id]);
  return r.rows.map((x) => String(x.lop_id));
}

// ================= Phân công =================
export type PhanCong = {
  id: string; lopChamId: string; tenLopCham: string; lopBiChamId: string; tenLopBiCham: string; loai: "XOAY_VONG" | "SUA_TAY" | "BO_SUNG"; lyDo: string | null;
  coDo: string[]; // họ tên thành viên cờ đỏ của lớp chấm
};

export async function danhSachPhanCong(p: PhienTruong, tuanId: string): Promise<PhanCong[]> {
  batBuocVaiTro(p, ...XEM, "GVCN", "CAN_BO_LOP");
  kiemTra(ID, tuanId);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = await layTuan(c, nh.id, tuanId);
    await tuPhanCongNeuChua(c, p, nh.id, { id: tuanId, soTuan: t.soTuan, ten: t.ten, trangThai: t.trangThai });
    const r = await c.query(
      `SELECT pc.id, pc.lop_cham_id, lc.ten AS ten_cham, pc.lop_bi_cham_id, l.ten AS ten_bi_cham, pc.loai, pc.ly_do
         FROM phan_cong pc JOIN lop l ON l.id = pc.lop_bi_cham_id JOIN lop lc ON lc.id = pc.lop_cham_id
        WHERE pc.tuan_id = $1 AND pc.thu_hoi_luc IS NULL
        ORDER BY lc.khoi NULLS LAST, length(lc.ten), lc.ten`,
      [tuanId],
    );
    // Không quản lý: cờ đỏ thấy phân công lớp mình đi chấm; GVCN / cán bộ lớp thấy ai chấm lớp mình.
    const chiLopMinh = !coVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG", "BGH");
    const lopCham = chiLopMinh ? await lopCuaCoDo(c, p, nh.id) : null;
    const lopBiCham = chiLopMinh ? p.vaiTro.filter((v) => (v.vaiTro === "GVCN" || v.vaiTro === "CAN_BO_LOP") && v.lopId).map((v) => v.lopId!) : null;
    const cd = await c.query(`SELECT lop_id, ho_ten FROM co_do WHERE nam_hoc_id = $1 AND dang_dung`, [nh.id]);
    const coDo = new Map<string, string[]>();
    for (const x of xepTheoTen(cd.rows, (y) => y.ho_ten)) coDo.set(String(x.lop_id), [...(coDo.get(String(x.lop_id)) ?? []), x.ho_ten]);
    return r.rows.filter((x) => !chiLopMinh || lopCham!.includes(String(x.lop_cham_id)) || lopBiCham!.includes(String(x.lop_bi_cham_id))).map((x) => ({
      id: String(x.id), lopChamId: String(x.lop_cham_id), tenLopCham: x.ten_cham,
      lopBiChamId: String(x.lop_bi_cham_id), tenLopBiCham: x.ten_bi_cham, loai: x.loai, lyDo: x.ly_do,
      coDo: coDo.get(String(x.lop_cham_id)) ?? [],
    }));
  });
}

/** Thuật toán xoay vòng: trả về các cặp [chỉ số lớp chấm, chỉ số lớp bị chấm]. */
export function xoayVong(n: number, soTuan: number): [number, number][] {
  if (n < 2) return [];
  const k = ((Math.max(soTuan, 1) - 1) % (n - 1)) + 1; // tuần 1: mỗi lớp kiểm tra lớp kế tiếp trong thứ tự xoay
  return Array.from({ length: n }, (_, i) => [i, (i + k) % n] as [number, number]);
}

async function lopXoay(c: PoolClient, namHocId: string): Promise<{ id: string; ten: string }[]> {
  return (await c.query(`SELECT l.id, l.ten FROM lop l WHERE l.nam_hoc_id = $1 AND l.dang_dung ORDER BY ${THU_TU_XOAY}`, [namHocId])).rows
    .map((x) => ({ id: String(x.id), ten: x.ten }));
}

async function xoayChoTuan(
  c: PoolClient, p: PhienTruong, namHocId: string, lop: { id: string }[], t: { id: string; soTuan: number; ten: string },
  o: { vaiTro: string; ip?: string | null; phamVi: string },
) {
  const cu = await c.query(`UPDATE phan_cong SET thu_hoi_luc = now() WHERE tuan_id = $1 AND thu_hoi_luc IS NULL RETURNING id`, [t.id]);
  const cap = xoayVong(lop.length, t.soTuan);
  for (const [i, j] of cap) {
    await c.query(
      `INSERT INTO phan_cong (truong_id, nam_hoc_id, tuan_id, lop_cham_id, lop_bi_cham_id, loai, nguoi_cap_id) VALUES ($1,$2,$3,$4,$5,'XOAY_VONG',$6)`,
      [p.truong.id, namHocId, t.id, lop[i].id, lop[j].id, p.nguoiDung.id],
    );
  }
  await ghiLichSu(c, nguoiThucHien(p, o.vaiTro, o.ip), {
    bang: "phan_cong", banGhiId: t.id, hanhDong: "THEM",
    moi: { tuan: t.ten, phamVi: o.phamVi, cachXoay: ((Math.max(t.soTuan, 1) - 1) % (lop.length - 1)) + 1, soCap: cap.length, thayThe: cu.rowCount },
  });
}

/**
 * Phân công tự động: tuần đang mở chưa từng được phân công thì tự xoay vòng.
 * Tuần đã có phân công (kể cả đã sửa tay hay thu hồi) giữ nguyên.
 */
async function tuPhanCongNeuChua(c: PoolClient, p: PhienTruong, namHocId: string, t: { id: string; soTuan: number; ten: string; trangThai: string }) {
  if (t.trangThai !== "MO") return;
  await c.query(`SELECT pg_advisory_xact_lock(hashtext('phan_cong_tu_dong'), $1::int)`, [Number(t.id) % 2147483647]);
  if ((await c.query(`SELECT 1 FROM phan_cong WHERE tuan_id = $1 LIMIT 1`, [t.id])).rowCount) return;
  const lop = await lopXoay(c, namHocId);
  if (lop.length < 2) return;
  await xoayChoTuan(c, p, namHocId, lop, t, { vaiTro: p.vaiTro[0]?.vaiTro ?? "PHU_TRACH", phamVi: "TU_DONG" });
}

/** Học kỳ 1 = tuần 1–18, học kỳ 2 = từ tuần 19 (theo khung 35 tuần thực học). */
export const SO_TUAN_HK1 = 18;
export type PhamViPhanCong = "TUAN" | "HK1" | "HK2" | "NAM";

/** Sinh (lại) phân công xoay vòng cho một tuần. Phân công sửa tay của tuần đó cũng bị thay. */
export async function sinhPhanCong(p: PhienTruong, tuanId: string, ip?: string | null) {
  return (await sinhPhanCongTheoPhamVi(p, "TUAN", tuanId, ip)).soLop;
}

/** Các tuần (chưa hủy) thuộc phạm vi HK1 / HK2 / cả năm. */
async function tuanTheoPhamVi(c: PoolClient, namHocId: string, phamVi: Exclude<PhamViPhanCong, "TUAN">, dieuKien = "") {
  const hk = (await c.query(`SELECT hk1_tu, hk1_den, hk2_tu, hk2_den FROM nam_hoc WHERE id = $1`, [namHocId])).rows[0];
  // Tuần thuộc học kỳ khi ngày Thứ 2 của tuần nằm trong học kỳ; năm chưa khai báo học kỳ thì HK1 = tuần 1–18.
  const dk = phamVi === "NAM" ? ""
    : hk?.hk1_tu ? (phamVi === "HK1" ? `AND tu_ngay BETWEEN '${hk.hk1_tu}' AND '${hk.hk1_den}'` : `AND tu_ngay BETWEEN '${hk.hk2_tu}' AND '${hk.hk2_den}'`)
    : phamVi === "HK1" ? `AND so_tuan <= ${SO_TUAN_HK1}` : `AND so_tuan > ${SO_TUAN_HK1}`;
  return (await c.query(
    `SELECT id, so_tuan, ten, trang_thai, pc_khoa_luc FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy ${dk} ${dieuKien} ORDER BY so_tuan`, [namHocId],
  )).rows.map((x) => ({ id: String(x.id), soTuan: x.so_tuan as number, ten: x.ten as string, trangThai: x.trang_thai as string, pcKhoa: !!x.pc_khoa_luc }));
}

/** Phân công xoay vòng theo tuần đang chọn, cả học kỳ hoặc cả năm học. Tuần đã chốt hoặc đã khóa phân công được bỏ qua. */
export async function sinhPhanCongTheoPhamVi(p: PhienTruong, phamVi: PhamViPhanCong, tuanId: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, tuanId);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const lop = await lopXoay(c, nh.id);
    if (lop.length < 2) throw new LoiNghiepVu("Cần ít nhất 2 lớp đang dùng để phân công.");
    let dsTuan: { id: string; soTuan: number; ten: string; trangThai: string }[];
    if (phamVi === "TUAN") {
      const t = await layTuan(c, nh.id, tuanId);
      if (t.trangThai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không đổi phân công được.");
      if (t.pcKhoa) throw new LoiNghiepVu("Phân công tuần này đã khóa. Mở khóa trước khi phân công lại.");
      dsTuan = [{ id: tuanId, soTuan: t.soTuan, ten: t.ten, trangThai: t.trangThai }];
    } else {
      dsTuan = await tuanTheoPhamVi(c, nh.id, phamVi, "AND trang_thai = 'MO' AND pc_khoa_luc IS NULL");
      if (!dsTuan.length) throw new LoiNghiepVu("Không có tuần nào còn mở và chưa khóa phân công trong phạm vi đã chọn.");
    }
    for (const t of dsTuan) await xoayChoTuan(c, p, nh.id, lop, t, { vaiTro: vt, ip, phamVi });
    return { soLop: lop.length, soTuan: dsTuan.length };
  });
}

/** Khóa / mở khóa phân công (tuần đang chọn, học kỳ hoặc cả năm). Tuần chưa có phân công được tự xoay vòng trước khi khóa. */
export async function khoaPhanCong(p: PhienTruong, v: { phamVi: PhamViPhanCong; tuanId: string; khoa: boolean }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, v.tuanId);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const ds = v.phamVi === "TUAN"
      ? [await layTuan(c, nh.id, v.tuanId)]
      : await tuanTheoPhamVi(c, nh.id, v.phamVi);
    const can = ds.filter((t) => t.pcKhoa !== v.khoa);
    if (!can.length) throw new LoiNghiepVu(v.khoa ? "Phân công đã được khóa." : "Phân công chưa bị khóa.");
    if (v.khoa) for (const t of can) await tuPhanCongNeuChua(c, p, nh.id, t);
    await c.query(`UPDATE tuan SET pc_khoa_luc = $2, pc_khoa_boi = $3 WHERE id = ANY($1::bigint[])`,
      [can.map((t) => t.id), v.khoa ? new Date() : null, v.khoa ? p.nguoiDung.id : null]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), {
      bang: "phan_cong", banGhiId: v.phamVi === "TUAN" ? v.tuanId : null, hanhDong: "SUA",
      lyDo: v.khoa ? "Khóa phân công" : "Mở khóa phân công", moi: { phamVi: v.phamVi, tuan: can.map((t) => t.ten) },
    });
    return can.length;
  });
}

/** Đổi lớp chấm cho một lớp bị chấm (sửa tay, bắt buộc lý do). Bỏ trống lớp chấm = thu hồi, chỉ PT/ĐT nhập được. */
export async function doiPhanCong(p: PhienTruong, v: { tuanId: string; lopBiChamId: string; lopChamId: string; lyDo: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, v.tuanId);
  kiemTra(ID, v.lopBiChamId);
  const lopChamId = v.lopChamId.trim() === "" ? null : kiemTra(ID, v.lopChamId);
  const lyDo = kiemTra(LY_DO, v.lyDo);
  if (lopChamId === v.lopBiChamId) throw new LoiNghiepVu("Lớp không được tự chấm chính mình.");
  const nh = namHocHienTai(p);
  await giaoDich(nguCanh(p), async (c) => {
    const t = await layTuan(c, nh.id, v.tuanId);
    if (t.trangThai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không đổi phân công được.");
    if (t.pcKhoa) throw new LoiNghiepVu("Phân công tuần này đã khóa. Mở khóa trước khi sửa.");
    const cu = await c.query(
      `UPDATE phan_cong SET thu_hoi_luc = now() WHERE tuan_id = $1 AND lop_bi_cham_id = $2 AND thu_hoi_luc IS NULL RETURNING lop_cham_id`,
      [v.tuanId, v.lopBiChamId],
    );
    if (lopChamId) {
      // Một lớp cờ đỏ chỉ kiểm tra một lớp trong tuần (CSDL cũng chặn bằng trigger).
      const dang = (await c.query(
        `SELECT lc.ten AS cham, lb.ten AS bi FROM phan_cong pc JOIN lop lc ON lc.id = pc.lop_cham_id JOIN lop lb ON lb.id = pc.lop_bi_cham_id
          WHERE pc.tuan_id = $1 AND pc.lop_cham_id = $2 AND pc.thu_hoi_luc IS NULL LIMIT 1`, [v.tuanId, lopChamId])).rows[0];
      if (dang) throw new LoiNghiepVu(`Cờ đỏ lớp ${dang.cham} đang kiểm tra lớp ${dang.bi} tuần này. Mỗi lớp cờ đỏ chỉ kiểm tra 1 lớp: đổi lớp ${dang.bi} sang lớp khác trước.`);
      await c.query(
        `INSERT INTO phan_cong (truong_id, nam_hoc_id, tuan_id, lop_cham_id, lop_bi_cham_id, loai, ly_do, nguoi_cap_id) VALUES ($1,$2,$3,$4,$5,'SUA_TAY',$6,$7)`,
        [p.truong.id, nh.id, v.tuanId, lopChamId, v.lopBiChamId, lyDo, p.nguoiDung.id],
      );
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), {
      bang: "phan_cong", banGhiId: v.tuanId, hanhDong: "SUA", lyDo,
      cu: { lopBiChamId: v.lopBiChamId, lopChamId: cu.rows.map((x) => String(x.lop_cham_id)) },
      moi: { lopBiChamId: v.lopBiChamId, lopChamId },
    });
  });
}

// ================= Nhập điểm =================
export type ChiTiet = { tieuChiId: string; ten: string; soLan: number; diem: string };
export type DongDiem = {
  lopId: string; tenLop: string; lopCham: string[]; duocNhap: boolean;
  diem: null | {
    tinhTrang: "CO_DIEM" | "KHONG_CHAM"; diem: string | null; lyDo: string | null; uuDiem: string | null; hanChe: string | null;
    ngoaiNguong: boolean; nguoiNhap: string; nhapLuc: string; chiTiet: ChiTiet[];
  };
};
export type BangNhapDiem = {
  tuan: TuanRow; cheDoCham: "NHAP_TONG" | "THEO_TIEU_CHI"; diemGoc: string;
  nguong: { toiThieu: string | null; toiDa: string | null };
  tieuChi: { id: string; phan: "NEN_NEP" | "HOC_TAP"; stt: number; ten: string; noiDung: string | null; diem: string }[];
  dong: DongDiem[]; nhapMoiLop: boolean;
  ghiNhan: GhiNhan[]; hocSinh: Record<string, { id: string; stt: number | null; hoTen: string }[]>;
};

/** Bảng nhập điểm của một tuần: PT/ĐT thấy mọi lớp; cờ đỏ chỉ thấy lớp mình được phân công; QTT/BGH chỉ xem. */
export async function bangNhapDiem(p: PhienTruong, tuanId: string): Promise<BangNhapDiem> {
  batBuocVaiTro(p, ...XEM);
  kiemTra(ID, tuanId);
  const nh = namHocHienTai(p);
  const nhapMoiLop = coVaiTro(p, ...NHAP_MOI_LOP);
  const laCoDo = coVaiTro(p, "CO_DO");
  const chiXem = !nhapMoiLop && !laCoDo;
  return giaoDich(nguCanh(p), async (c) => {
    const tuan = await layTuan(c, nh.id, tuanId);
    await tuPhanCongNeuChua(c, p, nh.id, { id: tuanId, soTuan: tuan.soTuan, ten: tuan.ten, trangThai: tuan.trangThai });
    const nhr = (await c.query(`SELECT che_do_cham, diem_goc::text FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0];
    const cheDoCham = nhr.che_do_cham;
    const ng = (await c.query(`SELECT toi_thieu::text, toi_da::text FROM nguong_diem WHERE nam_hoc_id = $1 AND che_do_cham = $2`, [nh.id, cheDoCham])).rows[0];
    const tieuChi = cheDoCham === "THEO_TIEU_CHI"
      ? (await c.query(`SELECT id, phan, stt, ten, noi_dung, diem::text FROM tieu_chi WHERE nam_hoc_id = $1 AND dang_dung ORDER BY phan DESC, stt`, [nh.id])).rows
          .map((x) => ({ id: String(x.id), phan: x.phan, stt: x.stt, ten: x.ten, noiDung: x.noi_dung, diem: x.diem }))
      : [];
    const lopMinh = laCoDo ? await lopCuaCoDo(c, p, nh.id) : [];
    const lop = (await c.query(
      `SELECT l.id, l.ten,
              coalesce(array_agg(lc.ten ORDER BY lc.ten) FILTER (WHERE lc.id IS NOT NULL), '{}') AS lop_cham,
              coalesce(array_agg(pc.lop_cham_id) FILTER (WHERE pc.id IS NOT NULL), '{}') AS lop_cham_id
         FROM lop l
         LEFT JOIN phan_cong pc ON pc.lop_bi_cham_id = l.id AND pc.tuan_id = $2 AND pc.thu_hoi_luc IS NULL
         LEFT JOIN lop lc ON lc.id = pc.lop_cham_id
        WHERE l.nam_hoc_id = $1 AND (l.dang_dung OR EXISTS (SELECT 1 FROM diem_tuan d WHERE d.lop_id = l.id AND d.tuan_id = $2 AND d.huy_luc IS NULL))
        GROUP BY l.id ORDER BY ${THU_TU_LOP}`,
      [nh.id, tuanId],
    )).rows;
    const diem = (await c.query(
      `SELECT d.id, d.lop_id, d.tinh_trang, d.diem::text, d.ly_do_khong_cham, d.uu_diem, d.han_che, d.xac_nhan_ngoai_nguong,
              n.ho_ten, coalesce(d.sua_luc, d.nhap_luc) AS luc
         FROM diem_tuan d JOIN nguoi_dung n ON n.id = d.nguoi_nhap_id
        WHERE d.tuan_id = $1 AND d.huy_luc IS NULL`,
      [tuanId],
    )).rows;
    const ct = diem.length
      ? (await c.query(`SELECT diem_tuan_id, tieu_chi_id, ten_chup, so_lan, diem_chup::text FROM diem_tuan_chi_tiet WHERE diem_tuan_id = ANY($1::bigint[]) ORDER BY id`,
          [diem.map((d) => d.id)])).rows
      : [];
    const theoLop = new Map(diem.map((d) => [String(d.lop_id), d]));
    const dong: DongDiem[] = [];
    for (const l of lop) {
      const chamIds: string[] = l.lop_cham_id.map(String);
      const duocNhap = !chiXem && tuan.trangThai === "MO" && (nhapMoiLop || chamIds.some((id) => lopMinh.includes(id)));
      if (!nhapMoiLop && laCoDo && !chamIds.some((id) => lopMinh.includes(id))) continue; // cờ đỏ chỉ thấy lớp được giao
      const d = theoLop.get(String(l.id));
      dong.push({
        lopId: String(l.id), tenLop: l.ten, lopCham: l.lop_cham, duocNhap,
        diem: d ? {
          tinhTrang: d.tinh_trang, diem: d.diem, lyDo: d.ly_do_khong_cham, uuDiem: d.uu_diem, hanChe: d.han_che,
          ngoaiNguong: d.xac_nhan_ngoai_nguong, nguoiNhap: d.ho_ten, nhapLuc: new Date(d.luc).toISOString(),
          chiTiet: ct.filter((x) => String(x.diem_tuan_id) === String(d.id))
            .map((x) => ({ tieuChiId: String(x.tieu_chi_id), ten: x.ten_chup, soLan: x.so_lan, diem: x.diem_chup })),
        } : null,
      });
    }
    const lopThay = dong.map((d) => d.lopId);
    const ghiNhan = (await docGhiNhan(c, tuanId)).filter((g) => lopThay.includes(g.lopId));
    const hocSinh: BangNhapDiem["hocSinh"] = {};
    const lopNhap = dong.filter((d) => d.duocNhap).map((d) => d.lopId);
    if (cheDoCham === "THEO_TIEU_CHI" && lopNhap.length) {
      const hs = await c.query(`SELECT id, lop_id, stt, ho_ten FROM hoc_sinh WHERE lop_id = ANY($1::bigint[]) AND dang_dung ORDER BY stt NULLS LAST, ho_ten`, [lopNhap]);
      for (const x of hs.rows) (hocSinh[String(x.lop_id)] ??= []).push({ id: String(x.id), stt: x.stt, hoTen: x.ho_ten });
      for (const k of Object.keys(hocSinh)) hocSinh[k] = xepTheoTen(hocSinh[k], (h) => h.hoTen);
    }
    return { tuan, cheDoCham, diemGoc: nhr.diem_goc, nguong: { toiThieu: ng?.toi_thieu ?? null, toiDa: ng?.toi_da ?? null }, tieuChi, dong, nhapMoiLop, ghiNhan, hocSinh };
  });
}

/** Lỗi đặc biệt: điểm ngoài ngưỡng, giao diện phải hỏi xác nhận lần 2 rồi gửi lại với xacNhanNgoaiNguong = true. */
export class CanXacNhan extends LoiNghiepVu {
  constructor(message: string) {
    super(message);
    this.name = "CanXacNhan";
  }
}

export type NhapDiem = {
  tuanId: string; lopId: string; tinhTrang: string;
  diem?: string; chiTiet?: { tieuChiId: string; soLan: string }[];
  lyDo?: string; uuDiem?: string; hanChe?: string; xacNhanNgoaiNguong?: boolean;
};

async function vaiTroNhap(c: PoolClient, p: PhienTruong, namHocId: string, tuanId: string, lopId: string): Promise<VaiTro> {
  const vt = p.vaiTro.find((v) => NHAP_MOI_LOP.includes(v.vaiTro));
  if (vt) return vt.vaiTro;
  if (!coVaiTro(p, "CO_DO")) throw new KhongCoQuyen();
  const r = await c.query(
    `SELECT 1 FROM phan_cong pc JOIN co_do cd ON cd.lop_id = pc.lop_cham_id AND cd.nguoi_dung_id = $3 AND cd.dang_dung AND cd.nam_hoc_id = $4
      WHERE pc.tuan_id = $1 AND pc.lop_bi_cham_id = $2 AND pc.thu_hoi_luc IS NULL LIMIT 1`,
    [tuanId, lopId, p.nguoiDung.id, namHocId],
  );
  if (!r.rowCount) throw new KhongCoQuyen("Bạn không được phân công chấm lớp này trong tuần này.");
  return "CO_DO";
}

/** Lưu điểm tuần của một lớp (thêm mới hoặc sửa). Trả về điểm đã lưu (chuỗi) hoặc null nếu không chấm. */
export async function luuDiem(p: PhienTruong, v: NhapDiem, ip?: string | null): Promise<string | null> {
  batBuocVaiTro(p, ...NHAP_MOI_LOP, "CO_DO");
  kiemTra(ID, v.tuanId);
  kiemTra(ID, v.lopId);
  const tinhTrang = kiemTra(z.enum(["CO_DIEM", "KHONG_CHAM"], { error: "Tình trạng không hợp lệ." }), v.tinhTrang);
  const uuDiem = kiemTra(GHI_CHU, v.uuDiem ?? "") || null;
  const hanChe = kiemTra(GHI_CHU, v.hanChe ?? "") || null;
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const tuan = await layTuan(c, nh.id, v.tuanId);
    if (tuan.trangThai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không được nhập hoặc sửa điểm.");
    const lop = (await c.query(`SELECT ten FROM lop WHERE id = $1 AND nam_hoc_id = $2`, [v.lopId, nh.id])).rows[0];
    if (!lop) throw new LoiNghiepVu("Không tìm thấy lớp.");
    const vt = await vaiTroNhap(c, p, nh.id, v.tuanId, v.lopId);
    const nhr = (await c.query(`SELECT che_do_cham, diem_goc::text FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0];
    const cheDo: "NHAP_TONG" | "THEO_TIEU_CHI" = nhr.che_do_cham;

    let diem: string | null = null;
    let lyDo: string | null = null;
    let chiTiet: ChiTietTinh[] = [];
    if (tinhTrang === "KHONG_CHAM") {
      lyDo = kiemTra(LY_DO, v.lyDo ?? "");
    } else if (cheDo === "NHAP_TONG") {
      if (!v.diem || v.diem.trim() === "") throw new LoiNghiepVu("Vui lòng nhập điểm (điểm 0 cũng phải gõ số 0).");
      diem = tuXu(sangXu(kiemTra(DIEM, v.diem)));
    } else {
      const t = await tinhTuGhiNhan(c, v.tuanId, v.lopId, nhr.diem_goc);
      diem = t.diem;
      chiTiet = t.chiTiet;
    }

    // Ngưỡng: ngoài ngưỡng thì phải xác nhận lần 2 (Q11)
    let nguongChup: { toiThieu: string | null; toiDa: string | null } | null = null;
    if (diem !== null) {
      const ng = (await c.query(`SELECT toi_thieu::text, toi_da::text FROM nguong_diem WHERE nam_hoc_id = $1 AND che_do_cham = $2`, [nh.id, cheDo])).rows[0];
      const x = sangXu(diem);
      const duoi = ng?.toi_thieu != null && x < sangXu(ng.toi_thieu);
      const tren = ng?.toi_da != null && x > sangXu(ng.toi_da);
      if (duoi || tren) {
        if (!v.xacNhanNgoaiNguong) {
          throw new CanXacNhan(`Điểm ${diem.replace(".", ",")} của lớp ${lop.ten} ${duoi ? `thấp hơn ngưỡng tối thiểu ${ng.toi_thieu.replace(".", ",")}` : `cao hơn ngưỡng tối đa ${ng.toi_da.replace(".", ",")}`}. Bạn có chắc điểm này đúng?`);
        }
        nguongChup = { toiThieu: ng.toi_thieu, toiDa: ng.toi_da };
      }
    }

    const cu = (await c.query(
      `SELECT id, tinh_trang, diem::text, ly_do_khong_cham, nhap_truc_tiep FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL FOR UPDATE`,
      [v.tuanId, v.lopId],
    )).rows[0];
    if (cu?.nhap_truc_tiep && vt === "CO_DO") throw new LoiNghiepVu("Điểm tuần này của lớp do Đoàn trường nhập trực tiếp (điểm tổng kết), cờ đỏ không sửa được.");
    if (cu) await c.query(`UPDATE diem_tuan SET huy_luc = now(), huy_boi_id = $2 WHERE id = $1`, [cu.id, p.nguoiDung.id]);
    const moi = await c.query(
      `INSERT INTO diem_tuan (truong_id, nam_hoc_id, tuan_id, lop_id, tinh_trang, diem, ly_do_khong_cham, uu_diem, han_che,
                              xac_nhan_ngoai_nguong, nguong_luc_xac_nhan, nguoi_nhap_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [p.truong.id, nh.id, v.tuanId, v.lopId, tinhTrang, diem, lyDo, uuDiem, hanChe, !!nguongChup, nguongChup ? JSON.stringify(nguongChup) : null, p.nguoiDung.id],
    );
    const id = String(moi.rows[0].id);
    for (const x of chiTiet) {
      await c.query(`INSERT INTO diem_tuan_chi_tiet (truong_id, diem_tuan_id, tieu_chi_id, so_lan, diem_chup, ten_chup) VALUES ($1,$2,$3,$4,$5,$6)`,
        [p.truong.id, id, x.id, x.soLan, x.diem, x.ten]);
    }
    const ai = nguoiThucHien(p, vt, ip);
    const giaTriMoi = { tuan: tuan.ten, lop: lop.ten, tinhTrang, diem, chiTiet: chiTiet.map((x) => ({ ten: x.ten, soLan: x.soLan, diem: x.diem })) };
    await ghiLichSu(c, ai, {
      bang: "diem_tuan", banGhiId: id, hanhDong: tinhTrang === "KHONG_CHAM" ? "KHONG_CHAM" : cu ? "SUA" : "THEM", lyDo,
      cu: cu ? { tinhTrang: cu.tinh_trang, diem: cu.diem, lyDo: cu.ly_do_khong_cham } : undefined, moi: giaTriMoi,
    });
    if (nguongChup) await ghiLichSu(c, ai, { bang: "diem_tuan", banGhiId: id, hanhDong: "XAC_NHAN_NGOAI_NGUONG", moi: { ...giaTriMoi, nguong: nguongChup } });
    return diem;
  });
}

/** Xóa điểm đã nhập của một lớp (đưa về "chưa nhập"); dòng cũ vẫn giữ trong lịch sử. */
export async function xoaDiem(p: PhienTruong, v: { tuanId: string; lopId: string }, ip?: string | null) {
  batBuocVaiTro(p, ...NHAP_MOI_LOP, "CO_DO");
  kiemTra(ID, v.tuanId);
  kiemTra(ID, v.lopId);
  const nh = namHocHienTai(p);
  await giaoDich(nguCanh(p), async (c) => {
    const tuan = await layTuan(c, nh.id, v.tuanId);
    if (tuan.trangThai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không được sửa điểm.");
    const vt = await vaiTroNhap(c, p, nh.id, v.tuanId, v.lopId);
    const cu = (await c.query(
      `UPDATE diem_tuan SET huy_luc = now(), huy_boi_id = $3 WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL RETURNING id, tinh_trang, diem::text`,
      [v.tuanId, v.lopId, p.nguoiDung.id],
    )).rows[0];
    if (!cu) throw new LoiNghiepVu("Lớp này chưa có điểm.");
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "diem_tuan", banGhiId: String(cu.id), hanhDong: "HUY", cu: { tuan: tuan.ten, tinhTrang: cu.tinh_trang, diem: cu.diem } });
  });
}


// ================= Ghi nhận lỗi / việc tốt =================
type ChiTietTinh = { id: string; ten: string; diem: string; soLan: number };

/** Điểm lớp từ các ghi nhận còn hiệu lực: điểm gốc + Σ điểm; gom theo tiêu chí để lưu chi tiết. */
async function tinhTuGhiNhan(c: PoolClient, tuanId: string, lopId: string, diemGoc: string): Promise<{ diem: string; chiTiet: ChiTietTinh[]; soGhiNhan: number }> {
  const r = (await c.query(
    `SELECT tieu_chi_id, max(ten_chup) AS ten, count(*)::int AS so_lan, sum(diem_chup)::text AS tong
       FROM ghi_nhan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL GROUP BY tieu_chi_id ORDER BY tieu_chi_id`,
    [tuanId, lopId],
  )).rows;
  let tong = sangXu(diemGoc);
  const chiTiet: ChiTietTinh[] = r.map((x) => {
    const t = sangXu(x.tong);
    tong += t;
    return { id: String(x.tieu_chi_id), ten: x.ten, soLan: x.so_lan, diem: t % x.so_lan === 0 ? tuXu(t / x.so_lan) : String(t / x.so_lan / 100) };
  });
  return { diem: tuXu(tong), chiTiet, soGhiNhan: r.reduce((s, x) => s + x.so_lan, 0) };
}

/** Sau khi thêm/hủy ghi nhận: tính lại và lưu điểm tuần của lớp (giữ nhận xét cũ). */
async function dongBoDiemLop(c: PoolClient, p: PhienTruong, namHocId: string, tuanId: string, lopId: string) {
  const goc = (await c.query(`SELECT diem_goc::text FROM nam_hoc WHERE id = $1`, [namHocId])).rows[0].diem_goc;
  const t = await tinhTuGhiNhan(c, tuanId, lopId, goc);
  const cu = (await c.query(`SELECT id, tinh_trang, diem::text, uu_diem, han_che, nhap_truc_tiep FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL FOR UPDATE`, [tuanId, lopId])).rows[0];
  if (cu?.nhap_truc_tiep) return cu.diem as string; // điểm tổng kết nhập trực tiếp: giữ nguyên, ghi nhận chỉ để thống kê
  if (cu?.tinh_trang === "KHONG_CHAM") throw new LoiNghiepVu("Lớp đang được đánh dấu “không chấm” tuần này. Hãy đổi sang “có điểm” trước.");
  if (cu) await c.query(`UPDATE diem_tuan SET huy_luc = now(), huy_boi_id = $2 WHERE id = $1`, [cu.id, p.nguoiDung.id]);
  const id = String((await c.query(
    `INSERT INTO diem_tuan (truong_id, nam_hoc_id, tuan_id, lop_id, tinh_trang, diem, uu_diem, han_che, nguoi_nhap_id)
     VALUES ($1,$2,$3,$4,'CO_DIEM',$5,$6,$7,$8) RETURNING id`,
    [p.truong.id, namHocId, tuanId, lopId, t.diem, cu?.uu_diem ?? null, cu?.han_che ?? null, p.nguoiDung.id],
  )).rows[0].id);
  for (const x of t.chiTiet) {
    await c.query(`INSERT INTO diem_tuan_chi_tiet (truong_id, diem_tuan_id, tieu_chi_id, so_lan, diem_chup, ten_chup) VALUES ($1,$2,$3,$4,$5,$6)`,
      [p.truong.id, id, x.id, x.soLan, x.diem, x.ten]);
  }
  return t.diem;
}

export type GhiNhan = { id: string; lopId: string; hocSinhId: string | null; tenHocSinh: string | null; tieuChiId: string; tenTieuChi: string; diem: string; ngay: string; ghiChu: string | null; nguoiGhi: string; gapDoi: boolean };

/** Đầu thông báo lỗi khi ghi nhận trùng (giao diện dựa vào đây để hiện nút “Vẫn ghi”). */
export const TRUNG_GHI_NHAN = "Trùng:";

export async function ghiNhan(
  p: PhienTruong,
  v: { tuanId: string; lopId: string; hocSinhId: string | string[]; tieuChiId: string; ngay?: string; ghiChu?: string; ghiTrung?: boolean },
  ip?: string | null,
): Promise<string> {
  batBuocVaiTro(p, ...NHAP_MOI_LOP, "CO_DO");
  kiemTra(ID, v.tuanId);
  kiemTra(ID, v.lopId);
  kiemTra(ID, v.tieuChiId);
  // Chọn nhiều học sinh: mỗi em một ghi nhận. Không chọn ai = ghi cho cả lớp.
  const dsHs = [...new Set((Array.isArray(v.hocSinhId) ? v.hocSinhId : [v.hocSinhId]).map((x) => x.trim()).filter(Boolean))].map((x) => kiemTra(ID, x));
  if (dsHs.length > 60) throw new LoiNghiepVu("Mỗi lần ghi tối đa 60 học sinh.");
  const ghiChu = kiemTra(z.string().trim().max(500, "Ghi chú quá dài."), v.ghiChu ?? "") || null;
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const tuan = await layTuan(c, nh.id, v.tuanId);
    if (tuan.trangThai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không ghi nhận được.");
    const vt = await vaiTroNhap(c, p, nh.id, v.tuanId, v.lopId);
    const nhr = (await c.query(`SELECT che_do_cham, co_do_tru_gap_doi FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0];
    if (nhr.che_do_cham !== "THEO_TIEU_CHI") throw new LoiNghiepVu("Năm học đang “nhập tổng điểm”. Phụ trách thi đua đổi sang “chấm theo tiêu chí” ở Cấu hình → Năm học để ghi lỗi/việc tốt.");
    const lop = (await c.query(`SELECT ten FROM lop WHERE id = $1 AND nam_hoc_id = $2`, [v.lopId, nh.id])).rows[0];
    if (!lop) throw new LoiNghiepVu("Không tìm thấy lớp.");
    const tc = (await c.query(`SELECT ten, diem::text FROM tieu_chi WHERE id = $1 AND nam_hoc_id = $2 AND dang_dung`, [v.tieuChiId, nh.id])).rows[0];
    if (!tc) throw new LoiNghiepVu("Tiêu chí không còn dùng. Hãy tải lại trang.");
    const nguoi: { id: string | null; ten: string | null; gapDoi: boolean }[] = [];
    // Năm học bật "cờ đỏ vi phạm trừ gấp đôi": học sinh là thành viên đội cờ đỏ (đang hoạt động) bị trừ ×2 với lỗi điểm âm.
    const xetGapDoi = nhr.co_do_tru_gap_doi === true && Number(tc.diem) < 0;
    for (const hsId of dsHs) {
      const hs = (await c.query(`SELECT ho_ten, lop_id FROM hoc_sinh WHERE id = $1 AND dang_dung`, [hsId])).rows[0];
      if (!hs || String(hs.lop_id) !== v.lopId) throw new LoiNghiepVu("Học sinh không thuộc lớp này.");
      const laCoDo = xetGapDoi && (await c.query(
        `SELECT 1 FROM co_do WHERE nam_hoc_id = $1 AND lop_id = $2 AND dang_dung AND lower(btrim(ho_ten)) = lower(btrim($3)) LIMIT 1`,
        [nh.id, v.lopId, hs.ho_ten])).rowCount! > 0;
      nguoi.push({ id: hsId, ten: hs.ho_ten, gapDoi: laCoDo });
    }
    if (!nguoi.length) nguoi.push({ id: null, ten: null, gapDoi: false });
    let ngay = v.ngay?.trim() || ngayVN();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) throw new LoiNghiepVu("Ngày không hợp lệ.");
    if (ngay < tuan.tuNgay || ngay > tuan.denNgay) {
      if (v.ngay?.trim()) throw new LoiNghiepVu(`Ngày phải nằm trong ${tuan.ten} (${tuan.tuNgay} – ${tuan.denNgay}).`);
      ngay = tuan.tuNgay;
    }
    // Chống gửi trùng (bấm Lưu 2 lần, mạng chậm gửi lại): khóa theo lớp trong giao dịch, bỏ qua ghi nhận giống hệt trong 10 giây.
    await c.query(`SELECT pg_advisory_xact_lock(hashtext('ghi_nhan:' || $1::text))`, [v.lopId]);
    const trung = async (hsId: string | null) => (await c.query(
      `SELECT 1 FROM ghi_nhan WHERE tuan_id = $1 AND lop_id = $2 AND tieu_chi_id = $3 AND hoc_sinh_id IS NOT DISTINCT FROM $4::bigint
          AND nguoi_ghi_id = $5 AND ngay = $6 AND ghi_chu IS NOT DISTINCT FROM $7 AND huy_luc IS NULL AND ghi_luc > clock_timestamp() - interval '10 seconds' LIMIT 1`,
      [v.tuanId, v.lopId, v.tieuChiId, hsId, p.nguoiDung.id, ngay, ghiChu])).rowCount! > 0;
    const moi: typeof nguoi = [];
    for (const n of nguoi) if (!(await trung(n.id))) moi.push(n);
    if (!moi.length) {
      return (await c.query(`SELECT diem::text FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL`, [v.tuanId, v.lopId])).rows[0]?.diem ?? "0";
    }
    nguoi.splice(0, nguoi.length, ...moi);
    // Hai cờ đỏ cùng phát hiện một lỗi: cùng học sinh (hoặc cả lớp), cùng mục barem, cùng ngày đã có ghi nhận → hỏi lại.
    if (!v.ghiTrung) {
      const da: string[] = [];
      for (const n of nguoi) {
        const r = (await c.query(
          `SELECT nd.ho_ten, to_char(g.ghi_luc AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI') AS gio
             FROM ghi_nhan g LEFT JOIN nguoi_dung nd ON nd.id = g.nguoi_ghi_id
            WHERE g.tuan_id = $1 AND g.lop_id = $2 AND g.tieu_chi_id = $3 AND g.hoc_sinh_id IS NOT DISTINCT FROM $4::bigint
              AND g.ngay = $5 AND g.huy_luc IS NULL ORDER BY g.ghi_luc LIMIT 1`,
          [v.tuanId, v.lopId, v.tieuChiId, n.id, ngay])).rows[0];
        if (r) da.push(`${n.ten ?? "Cả lớp"} (${r.ho_ten ?? "người khác"} đã ghi lúc ${r.gio})`);
      }
      if (da.length) throw new LoiNghiepVu(`${TRUNG_GHI_NHAN} “${tc.ten}” ngày ${ngay.slice(8, 10)}/${ngay.slice(5, 7)} đã có: ${da.join("; ")}. Nếu là lần khác, bấm “Vẫn ghi”.`);
    }
    const ids: string[] = [];
    for (const n of nguoi) {
      ids.push(String((await c.query(
        `INSERT INTO ghi_nhan (truong_id, nam_hoc_id, tuan_id, lop_id, hoc_sinh_id, tieu_chi_id, diem_chup, ten_chup, ten_hs_chup, ngay, ghi_chu, nguoi_ghi_id, gap_doi)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        [p.truong.id, nh.id, v.tuanId, v.lopId, n.id, v.tieuChiId, n.gapDoi ? tuXu(sangXu(tc.diem) * 2) : tc.diem, tc.ten, n.ten, ngay, ghiChu, p.nguoiDung.id, n.gapDoi],
      )).rows[0].id));
    }
    const diem = await dongBoDiemLop(c, p, nh.id, v.tuanId, v.lopId);
    for (const [i, n] of nguoi.entries()) {
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), {
        bang: "ghi_nhan", banGhiId: ids[i], hanhDong: "THEM",
        moi: { tuan: tuan.ten, lop: lop.ten, hocSinh: n.ten ?? "(cả lớp)", tieuChi: tc.ten, diem: n.gapDoi ? tuXu(sangXu(tc.diem) * 2) : tc.diem, ...(n.gapDoi ? { coDoTruGapDoi: true } : {}), ngay, ghiChu, diemLop: diem },
      });
    }
    return diem;
  });
}

export async function huyGhiNhan(p: PhienTruong, id: string, ip?: string | null): Promise<string> {
  batBuocVaiTro(p, ...NHAP_MOI_LOP, "CO_DO");
  kiemTra(ID, id);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const g = (await c.query(`SELECT tuan_id, lop_id, ten_chup, ten_hs_chup, diem_chup::text FROM ghi_nhan WHERE id = $1 AND nam_hoc_id = $2 AND huy_luc IS NULL FOR UPDATE`, [id, nh.id])).rows[0];
    if (!g) throw new LoiNghiepVu("Không tìm thấy ghi nhận (hoặc đã hủy).");
    const tuanId = String(g.tuan_id), lopId = String(g.lop_id);
    const tuan = await layTuan(c, nh.id, tuanId);
    if (tuan.trangThai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không hủy được.");
    const vt = await vaiTroNhap(c, p, nh.id, tuanId, lopId);
    await c.query(`UPDATE ghi_nhan SET huy_luc = now(), huy_boi_id = $2 WHERE id = $1`, [id, p.nguoiDung.id]);
    const diem = await dongBoDiemLop(c, p, nh.id, tuanId, lopId);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), {
      bang: "ghi_nhan", banGhiId: id, hanhDong: "HUY", cu: { tuan: tuan.ten, hocSinh: g.ten_hs_chup ?? "(cả lớp)", tieuChi: g.ten_chup, diem: g.diem_chup }, moi: { diemLop: diem },
    });
    return diem;
  });
}

async function docGhiNhan(c: PoolClient, tuanId: string): Promise<GhiNhan[]> {
  const r = await c.query(
    `SELECT g.id, g.lop_id, g.hoc_sinh_id, g.ten_hs_chup, g.tieu_chi_id, g.ten_chup, g.diem_chup::text, g.ngay, g.ghi_chu, n.ho_ten, g.gap_doi
       FROM ghi_nhan g JOIN nguoi_dung n ON n.id = g.nguoi_ghi_id
      WHERE g.tuan_id = $1 AND g.huy_luc IS NULL ORDER BY g.ngay, g.id`, [tuanId]);
  return r.rows.map((x) => ({
    id: String(x.id), lopId: String(x.lop_id), hocSinhId: x.hoc_sinh_id ? String(x.hoc_sinh_id) : null, tenHocSinh: x.ten_hs_chup,
    tieuChiId: String(x.tieu_chi_id), tenTieuChi: x.ten_chup, diem: x.diem_chup, ngay: x.ngay, ghiChu: x.ghi_chu, nguoiGhi: x.ho_ten, gapDoi: x.gap_doi === true,
  }));
}

// ================= Điểm gốc (chấm theo tiêu chí) =================
export async function layDiemGoc(p: PhienTruong): Promise<string> {
  batBuocVaiTro(p, ...XEM);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => (await c.query(`SELECT diem_goc::text FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0].diem_goc);
}

/** Điểm gốc tách: nền nếp + học tập (tổng = diem_goc). */
export async function layDiemGocTach(p: PhienTruong): Promise<{ nenNep: string; hocTap: string }> {
  batBuocVaiTro(p, ...XEM);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(`SELECT diem_goc_nn::text AS nn, diem_goc_ht::text AS ht FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0];
    return { nenNep: r.nn, hocTap: r.ht };
  });
}

export async function layCoDoGapDoi(p: PhienTruong): Promise<boolean> {
  batBuocVaiTro(p, ...XEM, "GVCN", "CAN_BO_LOP");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => (await c.query(`SELECT co_do_tru_gap_doi FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0].co_do_tru_gap_doi === true);
}
/** Bật/tắt "cờ đỏ vi phạm trừ điểm gấp đôi" cho năm học hiện tại. Chỉ áp dụng cho ghi nhận MỚI; ghi nhận đã lưu giữ nguyên điểm. */
export async function luuCoDoGapDoi(p: PhienTruong, bat: boolean, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  const nh = namHocHienTai(p);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT co_do_tru_gap_doi FROM nam_hoc WHERE id = $1 FOR UPDATE`, [nh.id])).rows[0];
    if (cu.co_do_tru_gap_doi === bat) return;
    await c.query(`UPDATE nam_hoc SET co_do_tru_gap_doi = $2 WHERE id = $1`, [nh.id, bat]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nam_hoc", banGhiId: nh.id, hanhDong: "SUA", cu: { coDoTruGapDoi: cu.co_do_tru_gap_doi }, moi: { coDoTruGapDoi: bat } });
  });
}
export async function luuDiemGoc(p: PhienTruong, nenNep: string, hocTap: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  const nn = sangXu(kiemTra(DIEM, nenNep || "0")), ht = sangXu(kiemTra(DIEM, hocTap || "0"));
  const nh = namHocHienTai(p);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT diem_goc::text AS t, diem_goc_nn::text AS nn, diem_goc_ht::text AS ht FROM nam_hoc WHERE id = $1 FOR UPDATE`, [nh.id])).rows[0];
    await c.query(`UPDATE nam_hoc SET diem_goc_nn = $2, diem_goc_ht = $3, diem_goc = $4 WHERE id = $1`, [nh.id, tuXu(nn), tuXu(ht), tuXu(nn + ht)]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nam_hoc", banGhiId: nh.id, hanhDong: "SUA",
      cu: { diemGoc: cu.t, nenNep: cu.nn, hocTap: cu.ht }, moi: { diemGoc: tuXu(nn + ht), nenNep: tuXu(nn), hocTap: tuXu(ht) } });
  });
}

/** Các tuần (chưa hủy) của năm học hiện tại kèm số lớp đã có điểm, dùng cho ô chọn tuần. */
export async function danhSachTuanNhap(p: PhienTruong) {
  batBuocVaiTro(p, ...XEM);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT t.id, t.so_tuan, t.ten, t.tu_ngay, t.den_ngay, t.trang_thai, t.pc_khoa_luc IS NOT NULL AS pc_khoa,
              (SELECT count(*) FROM diem_tuan d WHERE d.tuan_id = t.id AND d.huy_luc IS NULL)::int AS da_nhap
         FROM tuan t WHERE t.nam_hoc_id = $1 AND NOT t.da_huy ORDER BY t.so_tuan`,
      [nh.id],
    );
    return r.rows.map((x) => ({ id: String(x.id), soTuan: x.so_tuan, ten: x.ten, tuNgay: x.tu_ngay, denNgay: x.den_ngay, trangThai: x.trang_thai as "MO" | "DA_CHOT", daNhap: x.da_nhap, pcKhoa: x.pc_khoa as boolean }));
  });
}

/** Tuần mặc định: tuần chứa ngày hôm nay (giờ Việt Nam), nếu không có thì tuần mở gần nhất. */
export function tuanMacDinh<T extends { id: string; tuNgay: string; denNgay: string; trangThai: string }>(ds: T[], homNay = ngayVN()): T | undefined {
  return ds.find((t) => t.tuNgay <= homNay && homNay <= t.denNgay)
    ?? [...ds].reverse().find((t) => t.tuNgay <= homNay && t.trangThai === "MO")
    ?? ds.find((t) => t.trangThai === "MO") ?? ds[ds.length - 1];
}
function ngayVN() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

/** GVCN / cán bộ lớp: cờ đỏ lớp nào (họ tên) kiểm tra lớp mình trong tuần chọn (mặc định tuần hiện tại). */
export async function coDoChamLopToi(p: PhienTruong, tuanId?: string | null) {
  const lop = p.vaiTro.filter((v) => (v.vaiTro === "GVCN" || v.vaiTro === "CAN_BO_LOP") && v.lopId).map((v) => v.lopId!);
  if (!lop.length || !p.namHoc) return null;
  const ds = await giaoDich(nguCanh(p), async (c) => (await c.query(
    `SELECT id, ten, to_char(tu_ngay,'YYYY-MM-DD') AS tu, to_char(den_ngay,'YYYY-MM-DD') AS den, trang_thai FROM tuan
      WHERE nam_hoc_id = $1 AND NOT da_huy ORDER BY tu_ngay`, [p.namHoc!.id])).rows
    .map((x) => ({ id: String(x.id), ten: x.ten as string, tuNgay: x.tu as string, denNgay: x.den as string, trangThai: x.trang_thai as string })));
  const t = ds.find((x) => x.id === tuanId) ?? tuanMacDinh(ds);
  if (!t) return null;
  const pc = (await danhSachPhanCong(p, t.id)).filter((x) => lop.includes(x.lopBiChamId));
  return { tuan: t.ten, ds: pc.map((x) => ({ lop: x.tenLopBiCham, lopCham: x.tenLopCham, coDo: x.coDo })) };
}
