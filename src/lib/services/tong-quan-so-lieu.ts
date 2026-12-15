// Số liệu cho trang Tổng quan theo vai trò: điểm, hạng từng tuần, xu hướng theo khối, vi phạm / việc tốt.
// Toàn trường: Phụ trách, Đoàn trường, Quản trị, BGH. Lớp mình: GVCN, Cán bộ lớp (tên học sinh chỉ của lớp mình).
// Cờ đỏ không xem xếp hạng nên không có số liệu này.
import { giaoDich } from "@/lib/db";
import { coVaiTro, nguCanh } from "@/lib/services/phan-quyen";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { xepHang } from "@/lib/services/bao-cao";
import { tenThang, tuanTrongKy } from "@/lib/services/xep-hang";
import { homNayVN, soSanhHoTen } from "@/lib/dinh-dang";

export type KyTongQuan = "TUAN" | "THANG" | "HK1" | "HK2" | "NAM";
export const TEN_KY_TQ: Record<KyTongQuan, string> = { TUAN: "Tuần", THANG: "Tháng này", HK1: "Học kỳ 1", HK2: "Học kỳ 2", NAM: "Cả năm học" };

export type TuanTq = { id: string; soTuan: number; ten: string; tuNgay: string; chot: boolean };
export type LopTq = { id: string; ten: string; khoi: number | null };
export type DemGhiNhan = { viPham: number; viecTot: number; hocTot: number; hocKem: number };
export type HsTq = { hoTen: string; tot: number; xau: number; chiTiet: string };
export type SoLieuTongQuan = {
  ky: KyTongQuan; tieuDeKy: string;
  /** Khi xem theo tuần: tuần đang xem và các tuần chọn được (mới nhất trước). */
  tuanChon: string | null; dsTuanChon: { id: string; ten: string }[];
  tuan: TuanTq[]; lop: LopTq[];
  /** diem[lopId][tuanId] = điểm tuần (chỉ tuần có điểm). */
  diem: Record<string, Record<string, number>>;
  /** hangTuan[tuanId][lopId] = hạng trong tuần (bằng điểm cùng hạng). */
  hangTuan: Record<string, Record<string, number>>;
  /** Tổng điểm kỳ và hạng kỳ (theo tổng), sắp xếp theo hạng. */
  tong: { lopId: string; tong: number | null; soTuan: number; hang: number | null }[];
  demLop: Record<string, DemGhiNhan>;
  /** Toàn trường theo tuần: số lượt tốt / vi phạm. */
  demTuan: Record<string, { tot: number; xau: number }>;
  loiTruong: { ten: string; so: number }[];
  loiLop: Record<string, { ten: string; so: number }[]>;
  /** Học sinh của các lớp người xem được phép thấy tên (GVCN / cán bộ lớp: lớp mình; quản trị: không cần). */
  hsLop: Record<string, HsTq[]>;
  /** Kỳ trước cùng loại (để so sánh số vi phạm): tháng trước / HK1 với HK2. */
  viPhamKyTruoc: number | null;
  tuanChuaChot: number;
  /** Cả năm (đến hôm nay), cho thẻ Xếp hạng có tab Tuần / Tháng / Học kỳ / Năm học. */
  namTuan: TuanNam[];
  diemNam: Record<string, Record<string, number>>;
  /** Lớp của người xem (GVCN / cán bộ lớp): số lượt tốt / vi phạm theo từng tuần cả năm. */
  demLopTuan: Record<string, Record<string, { tot: number; xau: number }>>;
};
export type TuanNam = { id: string; soTuan: number; ten: string; tuNgay: string; thang: string; hk: 1 | 2 };

export const xemToanTruong = (p: PhienTruong) => coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH");
export const lopCuaToi = (p: PhienTruong) =>
  [...new Set(p.vaiTro.filter((v) => (v.vaiTro === "GVCN" || v.vaiTro === "CAN_BO_LOP") && v.lopId).map((v) => v.lopId!))];
export const coTongQuanSoLieu = (p: PhienTruong) => xemToanTruong(p) || lopCuaToi(p).length > 0;

const thangTruoc = (m: string) => {
  const [y, t] = m.split("-").map(Number);
  return t === 1 ? `${y - 1}-12` : `${y}-${String(t - 1).padStart(2, "0")}`;
};

export async function soLieuTongQuan(p: PhienTruong, kyChon?: string, tuanChonId?: string): Promise<SoLieuTongQuan | null> {
  if (!p.namHoc || !coTongQuanSoLieu(p)) return null;
  const nh = p.namHoc;
  const hom = homNayVN();
  const lopMinh = lopCuaToi(p);
  return giaoDich(nguCanh(p), async (c) => {
    const tatCa = (await c.query(
      `SELECT id, so_tuan, ten, to_char(tu_ngay,'YYYY-MM-DD') AS tu, trang_thai FROM tuan
        WHERE nam_hoc_id = $1 AND NOT da_huy AND tu_ngay <= $2::date ORDER BY so_tuan`, [nh.id, hom])).rows;
    const tuanCuoi = tatCa[tatCa.length - 1];
    const thangNay = (tuanCuoi?.tu ?? hom).slice(0, 7);
    const hk1 = new Set((await tuanTrongKy(c, nh, "HK1")).tuanIds);
    // USER RULE: mặc định xem Tuần hiện tại.
    const ky = (Object.keys(TEN_KY_TQ) as KyTongQuan[]).find((k) => k === kyChon) ?? "TUAN";
    const dsTuanChon = [...tatCa].reverse().map((t) => ({ id: String(t.id), ten: t.ten }));
    let tuanChon: string | null = null;
    if (ky === "TUAN") {
      tuanChon = dsTuanChon.find((t) => t.id === tuanChonId)?.id ?? dsTuanChon[0]?.id ?? null; // tuần hiện tại
    }
    const { tuanIds, tieuDe } = ky === "TUAN" ? { tuanIds: tuanChon ? [tuanChon] : [], tieuDe: dsTuanChon.find((t) => t.id === tuanChon)?.ten ?? "Tuần" }
      : ky === "THANG" ? await tuanTrongKy(c, nh, "THANG", thangNay) : await tuanTrongKy(c, nh, ky);
    const trongKy = new Set(tuanIds);
    const tuan: TuanTq[] = tatCa.filter((t) => trongKy.has(String(t.id)))
      .map((t) => ({ id: String(t.id), soTuan: t.so_tuan, ten: t.ten, tuNgay: t.tu, chot: t.trang_thai === "DA_CHOT" }));
    const ids = tuan.map((t) => t.id);
    const lop: LopTq[] = (await c.query(
      `SELECT id, ten, khoi FROM lop WHERE nam_hoc_id = $1 AND dang_dung ORDER BY khoi NULLS LAST, length(ten), ten`, [nh.id])).rows
      .map((l) => ({ id: String(l.id), ten: l.ten, khoi: l.khoi }));
    const namTuan: TuanNam[] = tatCa.map((t) => ({
      id: String(t.id), soTuan: t.so_tuan, ten: t.ten, tuNgay: t.tu, thang: String(t.tu).slice(0, 7), hk: hk1.has(String(t.id)) ? 1 : 2,
    }));
    const diemNam: SoLieuTongQuan["diemNam"] = {};
    for (const x of (await c.query(
      `SELECT tuan_id, lop_id, diem::float AS diem FROM diem_tuan
        WHERE tuan_id = ANY($1::bigint[]) AND huy_luc IS NULL AND tinh_trang = 'CO_DIEM' AND diem IS NOT NULL`, [namTuan.map((t) => t.id)])).rows) {
      (diemNam[String(x.lop_id)] ??= {})[String(x.tuan_id)] = Number(x.diem);
    }
    const dt = (await c.query(
      `SELECT tuan_id, lop_id, diem::float AS diem FROM diem_tuan
        WHERE tuan_id = ANY($1::bigint[]) AND huy_luc IS NULL AND tinh_trang = 'CO_DIEM' AND diem IS NOT NULL`, [ids])).rows;
    const diem: SoLieuTongQuan["diem"] = {};
    for (const x of dt) (diem[String(x.lop_id)] ??= {})[String(x.tuan_id)] = Number(x.diem);
    const hangTuan: SoLieuTongQuan["hangTuan"] = {};
    for (const t of tuan) {
      const h = xepHang(lop.map((l) => diem[l.id]?.[t.id] ?? null));
      hangTuan[t.id] = Object.fromEntries(lop.map((l, i) => [l.id, h[i]]).filter(([, v]) => v !== null));
    }
    const tongLop = lop.map((l) => {
      const v = Object.values(diem[l.id] ?? {});
      return { lopId: l.id, tong: v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100 : null, soTuan: v.length };
    });
    const hk = xepHang(tongLop.map((x) => x.tong));
    const tong = tongLop.map((x, i) => ({ ...x, hang: hk[i] })).sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999));

    const gn = (await c.query(
      `SELECT g.tuan_id, g.lop_id, g.hoc_sinh_id, g.ten_hs_chup, g.ten_chup, g.diem_chup::float AS diem, tc.phan
         FROM ghi_nhan g JOIN tieu_chi tc ON tc.id = g.tieu_chi_id
        WHERE g.tuan_id = ANY($1::bigint[]) AND g.huy_luc IS NULL`, [ids])).rows;
    const demLop: SoLieuTongQuan["demLop"] = {};
    const demTuan: SoLieuTongQuan["demTuan"] = Object.fromEntries(tuan.map((t) => [t.id, { tot: 0, xau: 0 }]));
    const loiT = new Map<string, number>();
    const loiL = new Map<string, Map<string, number>>();
    const hs = new Map<string, Map<string, { hoTen: string; tot: number; xau: number; muc: Map<string, number> }>>();
    const duocXemTen = new Set(lopMinh);
    for (const x of gn) {
      const l = String(x.lop_id);
      const d = (demLop[l] ??= { viPham: 0, viecTot: 0, hocTot: 0, hocKem: 0 });
      const tot = x.diem > 0;
      if (x.phan === "HOC_TAP") { if (tot) d.hocTot++; else d.hocKem++; } else if (tot) d.viecTot++; else d.viPham++;
      const dtu = demTuan[String(x.tuan_id)];
      if (dtu) { if (tot) dtu.tot++; else dtu.xau++; }
      if (!tot) {
        loiT.set(x.ten_chup, (loiT.get(x.ten_chup) ?? 0) + 1);
        const m = loiL.get(l) ?? new Map<string, number>();
        m.set(x.ten_chup, (m.get(x.ten_chup) ?? 0) + 1);
        loiL.set(l, m);
      }
      if (x.hoc_sinh_id && duocXemTen.has(l)) {
        const m = hs.get(l) ?? new Map();
        const k = String(x.hoc_sinh_id);
        const h = m.get(k) ?? { hoTen: x.ten_hs_chup ?? "", tot: 0, xau: 0, muc: new Map<string, number>() };
        if (tot) h.tot++; else h.xau++;
        h.muc.set(x.ten_chup, (h.muc.get(x.ten_chup) ?? 0) + 1);
        m.set(k, h); hs.set(l, m);
      }
    }
    const sapXep = (m: Map<string, number>) => [...m].map(([ten, so]) => ({ ten, so })).sort((a, b) => b.so - a.so || a.ten.localeCompare(b.ten, "vi"));
    const hsLop: SoLieuTongQuan["hsLop"] = {};
    for (const [l, m] of hs) {
      hsLop[l] = [...m.values()].map((h) => ({
        hoTen: h.hoTen, tot: h.tot, xau: h.xau,
        chiTiet: [...h.muc].map(([t, n]) => (n > 1 ? `${t} ×${n}` : t)).join("; "),
      })).sort((a, b) => b.xau - a.xau || b.tot - a.tot || soSanhHoTen(a.hoTen, b.hoTen));
    }

    // Kỳ trước để so sánh vi phạm: tháng trước (Tháng này), HK1 (khi xem HK2).
    let viPhamKyTruoc: number | null = null;
    if (ky === "TUAN" && tuanChon) {
      const i = tatCa.findIndex((t) => String(t.id) === tuanChon);
      if (i > 0) {
        viPhamKyTruoc = Number((await c.query(
          `SELECT count(*)::int AS n FROM ghi_nhan WHERE tuan_id = $1 AND huy_luc IS NULL AND diem_chup < 0`, [tatCa[i - 1].id])).rows[0].n);
      }
    }
    if (ky === "THANG" || ky === "HK2") {
      const truoc = ky === "THANG" ? (await tuanTrongKy(c, nh, "THANG", thangTruoc(thangNay))).tuanIds : [...hk1];
      if (truoc.length) {
        viPhamKyTruoc = Number((await c.query(
          `SELECT count(*)::int AS n FROM ghi_nhan WHERE tuan_id = ANY($1::bigint[]) AND huy_luc IS NULL AND diem_chup < 0`, [truoc])).rows[0].n);
      }
    }
    const demLopTuan: SoLieuTongQuan["demLopTuan"] = {};
    if (lopMinh.length) {
      for (const x of (await c.query(
        `SELECT lop_id, tuan_id, count(*) FILTER (WHERE diem_chup > 0)::int AS tot, count(*) FILTER (WHERE diem_chup < 0)::int AS xau
           FROM ghi_nhan WHERE lop_id = ANY($1::bigint[]) AND tuan_id = ANY($2::bigint[]) AND huy_luc IS NULL GROUP BY lop_id, tuan_id`,
        [lopMinh, namTuan.map((t) => t.id)])).rows) {
        (demLopTuan[String(x.lop_id)] ??= {})[String(x.tuan_id)] = { tot: x.tot, xau: x.xau };
      }
    }
    const tuanChuaChot = tatCa.filter((t) => t.trang_thai !== "DA_CHOT" && String(t.id) !== String(tuanCuoi?.id)).length;
    return {
      ky, tieuDeKy: ky === "THANG" ? tenThang(thangNay) : tieuDe, tuanChon, dsTuanChon,
      tuan, lop, diem, hangTuan, tong, demLop, demTuan,
      loiTruong: sapXep(loiT), loiLop: Object.fromEntries([...loiL].map(([l, m]) => [l, sapXep(m)])),
      hsLop, viPhamKyTruoc, tuanChuaChot, namTuan, diemNam, demLopTuan,
    };
  });
}

/** Tài khoản, đăng nhập 14 ngày, nhiệm vụ sắp hết hạn (cho Quản trị trường). */
export async function soLieuQuanTri(p: PhienTruong) {
  if (!coVaiTro(p, "QUAN_TRI_TRUONG")) return null;
  const tk = await giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(
      `SELECT count(*)::int AS tong, count(*) FILTER (WHERE phai_doi_mk AND kich_hoat)::int AS chua_doi,
              count(*) FILTER (WHERE NOT kich_hoat)::int AS khoa FROM nguoi_dung`)).rows[0];
    const nv = p.namHoc ? (await c.query(
      `SELECT count(*)::int AS n FROM nhiem_vu_nguoi WHERE nam_hoc_id = $1 AND den_ngay BETWEEN $2::date AND $2::date + 7`,
      [p.namHoc.id, homNayVN()])).rows[0].n as number : 0;
    return { tong: r.tong as number, chuaDoi: r.chua_doi as number, khoa: r.khoa as number, nvSapHet: nv };
  });
  const dn = await giaoDich({ cheDo: "KHONG" }, async (c) => (await c.query(
    `SELECT to_char((tao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') AS ngay, count(*)::int AS n,
            count(DISTINCT nguoi_dung_id)::int AS nguoi
       FROM phien_dang_nhap WHERE truong_id = $1 AND tao_luc > now() - interval '14 days' GROUP BY 1`, [p.truong.id])).rows);
  const d7 = await giaoDich({ cheDo: "KHONG" }, async (c) => (await c.query(
    `SELECT count(DISTINCT nguoi_dung_id)::int AS n FROM phien_dang_nhap WHERE truong_id = $1 AND hoat_dong_luc > now() - interval '7 days'`,
    [p.truong.id])).rows[0].n as number);
  const ngay: { ngay: string; n: number }[] = [];
  const hom = homNayVN();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.parse(hom + "T00:00:00Z") - i * 86400_000).toISOString().slice(0, 10);
    ngay.push({ ngay: d, n: Number(dn.find((x) => x.ngay === d)?.nguoi ?? 0) });
  }
  return { ...tk, nguoi7Ngay: d7, dangNhap: ngay };
}

/** Cờ đỏ: thống kê các lượt mình đã ghi nhận trong năm học (không có xếp hạng). */
export type SoLieuCoDo = {
  tuan: { id: string; soTuan: number; ten: string; tuNgay: string }[];
  theoTuan: Record<string, { tot: number; xau: number }>;
  tuanNay: { ten: string; luot: number; soNgay: number; lop: string[] } | null;
  tong: number; tot: number; xau: number;
  lop: { ten: string; so: number }[];
  muc: { ten: string; so: number }[];
};

export async function soLieuCoDo(p: PhienTruong): Promise<SoLieuCoDo | null> {
  if (!p.namHoc || !coVaiTro(p, "CO_DO") || xemToanTruong(p)) return null;
  const nh = p.namHoc;
  return giaoDich(nguCanh(p), async (c) => {
    const tuan = (await c.query(
      `SELECT id, so_tuan, ten, to_char(tu_ngay,'YYYY-MM-DD') AS tu FROM tuan
        WHERE nam_hoc_id = $1 AND NOT da_huy AND tu_ngay <= $2::date ORDER BY so_tuan`, [nh.id, homNayVN()])).rows
      .map((t) => ({ id: String(t.id), soTuan: t.so_tuan, ten: t.ten, tuNgay: t.tu }));
    const gn = (await c.query(
      `SELECT g.tuan_id, l.ten AS lop, g.ten_chup, g.diem_chup::float AS diem, g.ngay::text AS ngay
         FROM ghi_nhan g JOIN lop l ON l.id = g.lop_id
        WHERE g.nam_hoc_id = $1 AND g.nguoi_ghi_id = $2 AND g.huy_luc IS NULL`, [nh.id, p.nguoiDung.id])).rows;
    const theoTuan: SoLieuCoDo["theoTuan"] = Object.fromEntries(tuan.map((t) => [t.id, { tot: 0, xau: 0 }]));
    const lop = new Map<string, number>(), muc = new Map<string, number>();
    let tot = 0;
    for (const x of gn) {
      const d = theoTuan[String(x.tuan_id)];
      if (d) { if (x.diem > 0) d.tot++; else d.xau++; }
      if (x.diem > 0) tot++;
      lop.set(x.lop, (lop.get(x.lop) ?? 0) + 1);
      muc.set(x.ten_chup, (muc.get(x.ten_chup) ?? 0) + 1);
    }
    const cuoi = tuan[tuan.length - 1];
    const cuaTuan = cuoi ? gn.filter((x) => String(x.tuan_id) === cuoi.id) : [];
    const sx = (m: Map<string, number>) => [...m].map(([ten, so]) => ({ ten, so })).sort((a, b) => b.so - a.so || a.ten.localeCompare(b.ten, "vi"));
    return {
      tuan, theoTuan, tong: gn.length, tot, xau: gn.length - tot, lop: sx(lop), muc: sx(muc),
      tuanNay: cuoi ? {
        ten: cuoi.ten, luot: cuaTuan.length, soNgay: new Set(cuaTuan.map((x) => x.ngay)).size,
        lop: [...new Set(cuaTuan.map((x) => String(x.lop)))].sort(),
      } : null,
    };
  });
}
