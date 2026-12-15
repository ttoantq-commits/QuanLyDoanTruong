// Báo cáo tuần: nhận xét chung, bảng điểm + xếp hạng (dense rank), nhận xét từng lớp, thống kê học sinh từ ghi nhận;
// phản hồi của GVCN và trả lời của Đoàn trường.
import { GHI_CHU_XEP_HANG } from "@/lib/services/thu-hang";
import ExcelJS from "exceljs";
import type { PoolClient } from "pg";
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { ngayVN, soSanhHoTen } from "@/lib/dinh-dang";
import { loiTuanTruoc, tuanTruocChuaChotC } from "@/lib/services/chot-tuan";

export const QUAN_TRI_BAO_CAO: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
const XEM_BAO_CAO: VaiTro[] = [...QUAN_TRI_BAO_CAO, "BGH", "GVCN"];

export type MucThongKe = { hoTen: string; noiDung: string; soLan: number; diem: number };
export type DongBaoCao = {
  lopId: string; tenLop: string; tinhTrang: "CO_DIEM" | "KHONG_CHAM" | null; diem: string | null; hang: number | null;
  uuDiem: string | null; hanChe: string | null; lyDoKhongCham: string | null;
  xemChiTiet: boolean;
  thongKe: { viecTot: MucThongKe[]; viPham: MucThongKe[]; hocTapTot: MucThongKe[]; hocTapKem: MucThongKe[] };
  phanHoi: PhanHoi[];
};
export type PhanHoi = {
  id: string; lopId: string; tenLop?: string; vaiTroGui?: string; traLoiLuc?: string | null; noiDung: string; nguoiGui: string; guiLuc: string; trangThai: string; traLoi: string | null; nguoiTraLoi: string | null;
};
export type BaoCaoTuan = {
  tuan: { id: string; ten: string; tuNgay: string; denNgay: string; trangThai: string };
  nhanXetChung: string; uuDiem: string; hanChe: string; chuThich: string; dong: DongBaoCao[]; laQuanTri: boolean; lopGvcn: string[];
  /** Thời điểm Đoàn trường gửi báo cáo (null = chưa gửi). */
  daGui: string | null; nguoiGui: string | null;
  /** Mọi góp ý/phản hồi của giáo viên trong tuần (ai xem được báo cáo cũng xem được), cũ → mới. */
  gopY: PhanHoi[];
  /** Kế hoạch của tuần kế tiếp (do Bí thư nhập ở trang Kế hoạch tuần). */
  keHoach: { tuanId: string; tenTuan: string; tuNgay: string; denNgay: string; noiDung: string } | null;
  /** true khi người xem chỉ là GVCN và báo cáo chưa được gửi: không có nội dung. */
  chuaGui: boolean;
  /** Phân công cờ đỏ trong tuần mà lớp bị chấm chưa có điểm. */
  chamThieu?: ChamThieu[];
};

function namHoc(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}
const lopGvcnCua = (p: PhienTruong) => p.vaiTro.filter((v) => v.vaiTro === "GVCN" && v.lopId).map((v) => v.lopId!);

/** Xếp hạng dense rank theo điểm (cao nhất hạng 1, bằng điểm cùng hạng). */
export function xepHang(diem: (number | null)[]): (number | null)[] {
  const ds = [...new Set(diem.filter((d): d is number => d !== null))].sort((a, b) => b - a);
  return diem.map((d) => (d === null ? null : ds.indexOf(d) + 1));
}

export async function baoCaoTuan(p: PhienTruong, tuanId: string): Promise<BaoCaoTuan> {
  batBuocVaiTro(p, ...XEM_BAO_CAO);
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  const laQuanTri = coVaiTro(p, ...QUAN_TRI_BAO_CAO, "BGH");
  const lopGvcn = lopGvcnCua(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT id, ten, tu_ngay, den_ngay, trang_thai FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const nx = (await c.query(
      `SELECT x.noi_dung, x.uu_diem, x.han_che, x.chu_thich, x.gui_luc, n.ho_ten AS nguoi_gui
         FROM nhan_xet_tuan x LEFT JOIN nguoi_dung n ON n.id = x.nguoi_gui_id WHERE x.tuan_id = $1`, [tuanId])).rows[0];
    const tuanTT = { id: String(t.id), ten: t.ten, tuNgay: t.tu_ngay, denNgay: t.den_ngay, trangThai: t.trang_thai };
    const daGui = nx?.gui_luc ? new Date(nx.gui_luc).toISOString() : null;
    if (!laQuanTri && !daGui) {
      return { tuan: tuanTT, nhanXetChung: "", uuDiem: "", hanChe: "", chuThich: "", dong: [], laQuanTri: false, lopGvcn, daGui: null, nguoiGui: null, chuaGui: true, gopY: [], keHoach: null };
    }
    const kh = (await c.query(
      `SELECT t2.id, t2.ten, t2.tu_ngay, t2.den_ngay, k.noi_dung FROM tuan t2 LEFT JOIN ke_hoach_tuan k ON k.tuan_id = t2.id
        WHERE t2.nam_hoc_id = $1 AND NOT t2.da_huy AND t2.tu_ngay > $2 ORDER BY t2.tu_ngay LIMIT 1`, [nh.id, t.tu_ngay])).rows[0];
    const lop = (await c.query(
      `SELECT l.id, l.ten, d.tinh_trang, d.diem::text, d.uu_diem, d.han_che, d.ly_do_khong_cham
         FROM lop l LEFT JOIN diem_tuan d ON d.lop_id = l.id AND d.tuan_id = $2 AND d.huy_luc IS NULL
        WHERE l.nam_hoc_id = $1 AND l.dang_dung ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten`, [nh.id, tuanId])).rows;
    const gn = (await c.query(
      `SELECT g.lop_id, coalesce(g.ten_hs_chup, '(Cả lớp)') AS ho_ten, g.ten_chup, g.diem_chup::float AS diem, tc.phan
         FROM ghi_nhan g JOIN tieu_chi tc ON tc.id = g.tieu_chi_id
        WHERE g.tuan_id = $1 AND g.huy_luc IS NULL`, [tuanId])).rows;
    const ph = (await c.query(
      `SELECT ph.id, ph.lop_id, l.ten AS ten_lop, ph.vai_tro_gui, ph.noi_dung, ng.ho_ten AS nguoi_gui, ph.gui_luc, ph.trang_thai, ph.tra_loi, ph.xu_ly_luc, nx.ho_ten AS nguoi_tra_loi
         FROM phan_hoi ph JOIN lop l ON l.id = ph.lop_id JOIN nguoi_dung ng ON ng.id = ph.nguoi_gui_id LEFT JOIN nguoi_dung nx ON nx.id = ph.nguoi_xu_ly_id
        WHERE ph.tuan_id = $1 ORDER BY ph.gui_luc`, [tuanId])).rows;
    const hang = xepHang(lop.map((l) => (l.tinh_trang === "CO_DIEM" ? Number(l.diem) : null)));
    const dong: DongBaoCao[] = lop.map((l, i) => {
      const lopId = String(l.id);
      const xem = laQuanTri || lopGvcn.includes(lopId);
      const gom = (loc: (x: (typeof gn)[number]) => boolean): MucThongKe[] => {
        const m = new Map<string, MucThongKe>();
        for (const x of gn.filter((g) => String(g.lop_id) === lopId && loc(g))) {
          const k = `${x.ho_ten}|${x.ten_chup}`;
          const cu = m.get(k) ?? { hoTen: x.ho_ten, noiDung: x.ten_chup, soLan: 0, diem: 0 };
          cu.soLan++; cu.diem = Math.round((cu.diem + x.diem) * 100) / 100;
          m.set(k, cu);
        }
        return [...m.values()].sort((a, b) => soSanhHoTen(a.hoTen, b.hoTen) || a.noiDung.localeCompare(b.noiDung, "vi"));
      };
      return {
        lopId, tenLop: l.ten, tinhTrang: l.tinh_trang, diem: l.diem, hang: hang[i],
        uuDiem: l.uu_diem, hanChe: l.han_che, lyDoKhongCham: l.ly_do_khong_cham, xemChiTiet: xem,
        thongKe: xem ? {
          viecTot: gom((g) => g.phan === "NEN_NEP" && g.diem > 0),
          viPham: gom((g) => g.phan === "NEN_NEP" && g.diem < 0),
          hocTapTot: gom((g) => g.phan === "HOC_TAP" && g.diem > 0),
          hocTapKem: gom((g) => g.phan === "HOC_TAP" && g.diem < 0),
        } : { viecTot: [], viPham: [], hocTapTot: [], hocTapKem: [] },
        phanHoi: xem ? ph.filter((x) => String(x.lop_id) === lopId).map((x) => ({
          id: String(x.id), lopId, noiDung: x.noi_dung, nguoiGui: x.nguoi_gui, guiLuc: new Date(x.gui_luc).toISOString(),
          trangThai: x.trang_thai, traLoi: x.tra_loi, nguoiTraLoi: x.nguoi_tra_loi,
        })) : [],
      };
    });
    return {
      tuan: tuanTT,
      nhanXetChung: nx?.noi_dung ?? "", uuDiem: nx?.uu_diem ?? "", hanChe: nx?.han_che ?? "", chuThich: nx?.chu_thich ?? "", dong, laQuanTri: coVaiTro(p, ...QUAN_TRI_BAO_CAO), lopGvcn,
      daGui, nguoiGui: nx?.nguoi_gui ?? null, chuaGui: false,
      chamThieu: await chamThieuTrongTuan(c, [tuanId]),
      keHoach: kh ? { tuanId: String(kh.id), tenTuan: kh.ten, tuNgay: kh.tu_ngay, denNgay: kh.den_ngay, noiDung: kh.noi_dung ?? "" } : null,
      gopY: ph.map((x) => ({
        id: String(x.id), lopId: String(x.lop_id), tenLop: x.ten_lop, vaiTroGui: x.vai_tro_gui, noiDung: x.noi_dung, nguoiGui: x.nguoi_gui,
        guiLuc: new Date(x.gui_luc).toISOString(), trangThai: x.trang_thai, traLoi: x.tra_loi, nguoiTraLoi: x.nguoi_tra_loi,
        traLoiLuc: x.xu_ly_luc ? new Date(x.xu_ly_luc).toISOString() : null,
      })),
    };
  });
}

export async function luuNhanXetChung(
  p: PhienTruong, tuanId: string, noiDung: string | { noiDung: string; uuDiem?: string; hanChe?: string; chuThich?: string; tuDong?: unknown; congBo?: boolean }, ip?: string | null,
) {
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  kiemTra(ID, tuanId);
  let v = typeof noiDung === "string" ? { noiDung } : noiDung;
  if (v.chuThich !== undefined) {
    const { dongBoChuThich } = await import("@/lib/services/bao-cao-tu-dien");
    v = { ...v, ...dongBoChuThich({ noiDung: v.noiDung, uuDiem: v.uuDiem ?? "", hanChe: v.hanChe ?? "", chuThich: v.chuThich }) };
  }
  const DAI = z.string().trim().max(5000, "Nhận xét quá dài.");
  const nd = kiemTra(DAI, v.noiDung);
  const uu = kiemTra(DAI, v.uuDiem ?? "") || null;
  const han = kiemTra(DAI, v.hanChe ?? "") || null;
  const ct = v.chuThich === undefined ? undefined : kiemTra(z.string().trim().max(20000, "Chú thích quá dài."), v.chuThich) || null;
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT 1 FROM tuan WHERE id = $1 AND nam_hoc_id = $2`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    await c.query(
      `INSERT INTO nhan_xet_tuan (truong_id, nam_hoc_id, tuan_id, noi_dung, uu_diem, han_che, nguoi_sua_id, chu_thich, tu_dong, gui_luc, nguoi_gui_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CASE WHEN $11 THEN now() END, CASE WHEN $11 THEN $7::bigint END)
       ON CONFLICT (tuan_id) DO UPDATE SET noi_dung = EXCLUDED.noi_dung, uu_diem = EXCLUDED.uu_diem, han_che = EXCLUDED.han_che,
         nguoi_sua_id = EXCLUDED.nguoi_sua_id, sua_luc = now(),
         gui_luc = CASE WHEN $11 THEN coalesce(nhan_xet_tuan.gui_luc, now()) ELSE nhan_xet_tuan.gui_luc END,
         nguoi_gui_id = CASE WHEN $11 THEN coalesce(nhan_xet_tuan.nguoi_gui_id, EXCLUDED.nguoi_sua_id) ELSE nhan_xet_tuan.nguoi_gui_id END,
         chu_thich = CASE WHEN $10 THEN EXCLUDED.chu_thich ELSE nhan_xet_tuan.chu_thich END,
         tu_dong = coalesce(EXCLUDED.tu_dong, nhan_xet_tuan.tu_dong)`,
      [p.truong.id, nh.id, tuanId, nd, uu, han, p.nguoiDung.id, ct ?? null, v.tuDong === undefined ? null : JSON.stringify(v.tuDong), ct !== undefined, v.congBo === true]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nhan_xet_tuan", banGhiId: tuanId, hanhDong: "SUA", moi: { noiDung: nd, uuDiem: uu, hanChe: han } });
  });
}

/** GVCN chỉ xem được báo cáo tuần sau khi Đoàn trường bấm Gửi (Lưu / Tự điền chưa công bố). Hàm này gửi (guiDi = true) hoặc thu hồi thủ công. Sau khi gửi, GVCN xem được báo cáo chung và chi tiết lớp mình. */
export async function guiBaoCao(p: PhienTruong, tuanId: string, guiDi: boolean, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    if (!(await c.query(`SELECT 1 FROM tuan WHERE id = $1 AND nam_hoc_id = $2`, [tuanId, nh.id])).rowCount) throw new LoiNghiepVu("Không tìm thấy tuần.");
    if (guiDi) {
      const truoc = await tuanTruocChuaChotC(c, nh.id, tuanId);
      if (truoc) throw new LoiNghiepVu(loiTuanTruoc(truoc.ten));
    }
    await c.query(
      `INSERT INTO nhan_xet_tuan (truong_id, nam_hoc_id, tuan_id, noi_dung, nguoi_sua_id, gui_luc, nguoi_gui_id)
       VALUES ($1,$2,$3,'',$4, CASE WHEN $5 THEN now() END, CASE WHEN $5 THEN $4::bigint END)
       ON CONFLICT (tuan_id) DO UPDATE SET gui_luc = EXCLUDED.gui_luc, nguoi_gui_id = EXCLUDED.nguoi_gui_id`,
      [p.truong.id, nh.id, tuanId, p.nguoiDung.id, guiDi]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nhan_xet_tuan", banGhiId: tuanId, hanhDong: "SUA", moi: { guiBaoCao: guiDi } });
  });
}

// ---------- Kế hoạch tuần ----------
/** Bí thư Đoàn trường (tài khoản Đoàn trường), Phụ trách, Quản trị trường nhập kế hoạch tuần. */
export const SUA_KE_HOACH: VaiTro[] = ["DOAN_TRUONG", "PHU_TRACH", "QUAN_TRI_TRUONG"];

/** "17:00" + "2026-12-20" (giờ Việt Nam) → mốc thời gian; cả hai trống → null. */
export function hanGopY(gio: string, ngay: string): Date | null {
  gio = gio.trim(); ngay = ngay.trim();
  if (!gio && !ngay) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) throw new LoiNghiepVu("Ngày nhận góp ý chưa đúng (dd/mm/yyyy).");
  const m = (gio || "23:59").match(/^(\d{1,2})[:hH.](\d{2})?$/);
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) throw new LoiNghiepVu("Giờ nhận góp ý chưa đúng (giờ:phút, ví dụ 17:00).");
  return new Date(`${ngay}T${m[1].padStart(2, "0")}:${m[2] ?? "00"}:00+07:00`);
}

export async function luuKeHoach(p: PhienTruong, tuanId: string, noiDung: string, ip?: string | null, han: Date | null = null) {
  const vt = batBuocVaiTro(p, ...SUA_KE_HOACH);
  kiemTra(ID, tuanId);
  const nd = kiemTra(z.string().trim().max(10000, "Kế hoạch quá dài."), noiDung);
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    if (!(await c.query(`SELECT 1 FROM tuan WHERE id = $1 AND nam_hoc_id = $2`, [tuanId, nh.id])).rowCount) throw new LoiNghiepVu("Không tìm thấy tuần.");
    await c.query(
      `INSERT INTO ke_hoach_tuan (truong_id, nam_hoc_id, tuan_id, noi_dung, nguoi_sua_id, han_gop_y) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (tuan_id) DO UPDATE SET noi_dung = EXCLUDED.noi_dung, nguoi_sua_id = EXCLUDED.nguoi_sua_id, sua_luc = now(), han_gop_y = EXCLUDED.han_gop_y`,
      [p.truong.id, nh.id, tuanId, nd, p.nguoiDung.id, han]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "ke_hoach_tuan", banGhiId: tuanId, hanhDong: "SUA", moi: { noiDung: nd, hanGopY: han?.toISOString() ?? null } });
  });
}

/** Chưa đặt hạn góp ý thì mặc định 23:59 ngày cuối tuần (Chủ nhật). */
const hanMacDinh = (denNgay: string) => new Date(`${String(denNgay).slice(0, 10)}T23:59:00+07:00`);

/** Mọi tài khoản trong trường (GVCN, BGH, UV BCH, cờ đỏ…) góp ý kế hoạch tuần. */
export async function gopYKeHoach(p: PhienTruong, tuanId: string, noiDung: string) {
  if (p.nguoiDung.phaiDoiMk) throw new KhongCoQuyen("Bạn cần đổi mật khẩu trước khi sử dụng.");
  kiemTra(ID, tuanId);
  const nd = kiemTra(z.string().trim().min(1, "Vui lòng nhập nội dung.").max(2000, "Góp ý quá dài."), noiDung);
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT den_ngay FROM tuan WHERE id = $1 AND nam_hoc_id = $2`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const han = (await c.query(`SELECT han_gop_y FROM ke_hoach_tuan WHERE tuan_id = $1`, [tuanId])).rows[0]?.han_gop_y ?? hanMacDinh(t.den_ngay);
    if (new Date(han).getTime() < Date.now()) throw new LoiNghiepVu("Đã hết thời gian nhận góp ý kế hoạch tuần này.");
    await c.query(`INSERT INTO gop_y_ke_hoach (truong_id, nam_hoc_id, tuan_id, nguoi_gui_id, noi_dung) VALUES ($1,$2,$3,$4,$5)`,
      [p.truong.id, nh.id, tuanId, p.nguoiDung.id, nd]);
  });
}

const NOI_DUNG = z.string().trim().min(1, "Vui lòng nhập nội dung.").max(2000, "Nội dung quá dài.");

/** GVCN gửi phản hồi về kết quả tuần của lớp mình. */
export async function guiPhanHoi(p: PhienTruong, v: { tuanId: string; lopId: string; noiDung: string }, ip?: string | null) {
  kiemTra(ID, v.tuanId); kiemTra(ID, v.lopId);
  const noiDung = kiemTra(NOI_DUNG, v.noiDung);
  const vt: VaiTro = lopGvcnCua(p).includes(v.lopId) ? batBuocVaiTro(p, "GVCN") : coVaiTro(p, "BGH") ? batBuocVaiTro(p, "BGH") : (() => { throw new KhongCoQuyen("Chỉ GVCN của lớp (hoặc Ban giám hiệu) được gửi phản hồi."); })();
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `INSERT INTO phan_hoi (truong_id, nam_hoc_id, tuan_id, lop_id, noi_dung, nguoi_gui_id, vai_tro_gui) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [p.truong.id, nh.id, v.tuanId, v.lopId, noiDung, p.nguoiDung.id, vt]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_hoi", banGhiId: String(r.rows[0].id), hanhDong: "PHAN_HOI", moi: { lopId: v.lopId, noiDung } });
    return String(r.rows[0].id);
  });
}

/** Đoàn trường / Phụ trách trả lời phản hồi. */
export async function traLoiPhanHoi(p: PhienTruong, id: string, v: { traLoi: string; trangThai: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  kiemTra(ID, id);
  const traLoi = kiemTra(NOI_DUNG, v.traLoi);
  const trangThai = kiemTra(z.enum(["DA_XU_LY", "KHONG_CHAP_NHAN"]), v.trangThai);
  await giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `UPDATE phan_hoi SET tra_loi = $2, trang_thai = $3, nguoi_xu_ly_id = $4, xu_ly_luc = now() WHERE id = $1 RETURNING id`,
      [id, traLoi, trangThai, p.nguoiDung.id]);
    if (!r.rowCount) throw new LoiNghiepVu("Không tìm thấy phản hồi.");
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_hoi", banGhiId: id, hanhDong: "XU_LY_PHAN_HOI", moi: { traLoi, trangThai } });
  });
}

/** Số phản hồi chưa trả lời (để hiện chấm đỏ cho quản trị). */
export async function demPhanHoiMoi(p: PhienTruong): Promise<number> {
  if (!coVaiTro(p, ...QUAN_TRI_BAO_CAO) || !p.namHoc) return 0;
  return giaoDich(nguCanh(p), async (c) =>
    (await c.query(`SELECT count(*)::int AS n FROM phan_hoi WHERE nam_hoc_id = $1 AND trang_thai IN ('MOI','DANG_XU_LY')`, [p.namHoc!.id])).rows[0].n);
}

/** Xuất báo cáo tuần ra Excel: trang tổng hợp + chi tiết học sinh. */
export async function xuatExcelBaoCao(p: PhienTruong, tuanId: string): Promise<{ ten: string; buf: Buffer }> {
  const bc = await baoCaoTuan(p, tuanId);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Tổng hợp");
  ws.addRow([`BÁO CÁO KẾT QUẢ THI ĐUA ${bc.tuan.ten.toUpperCase()}`]).font = { bold: true, size: 14 };
  ws.addRow([`Từ ngày ${ngayVN(bc.tuan.tuNgay)} đến ngày ${ngayVN(bc.tuan.denNgay)}`]);
  ws.addRow([`Năm học ${p.namHoc?.ten ?? ""}`]);
  ws.addRow([]);
  ws.addRow(["I. KẾT QUẢ THI ĐUA CHUNG"]).font = { bold: true };
  for (const d of (bc.nhanXetChung || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
  ws.addRow(["II. NHẬN XÉT VÀ ĐÁNH GIÁ"]).font = { bold: true };
  ws.addRow(["1. Ưu điểm"]).font = { bold: true }; for (const d of (bc.uuDiem || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
  ws.addRow(["2. Hạn chế"]).font = { bold: true }; for (const d of (bc.hanChe || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
  ws.addRow([]);
  ws.addRow(["III. BẢNG XẾP HẠNG THI ĐUA"]).font = { bold: true };
  const tieuDe = ws.addRow(["Lớp", "Điểm", "Hạng", "Việc tốt", "Vi phạm", "Học tập tốt", "Học tập kém"]);
  tieuDe.font = { bold: true };
  const tom = (ds: MucThongKe[]) => ds.map((x) => `${x.hoTen}: ${x.noiDung}${x.soLan > 1 ? ` ×${x.soLan}` : ""}`).join("\n");
  for (const d of bc.dong) {
    const r = ws.addRow([
      d.tenLop, d.tinhTrang === "CO_DIEM" ? Number(d.diem) : d.tinhTrang === "KHONG_CHAM" ? `Không chấm: ${d.lyDoKhongCham ?? ""}` : "Chưa nhập",
      d.hang ?? "",
      tom(d.thongKe.viecTot), tom(d.thongKe.viPham), tom(d.thongKe.hocTapTot), tom(d.thongKe.hocTapKem),
    ]);
    r.alignment = { wrapText: true, vertical: "top" };
  }
  ws.addRow([GHI_CHU_XEP_HANG]).font = { italic: true };
  ws.addRow([]);
  ws.addRow([`IV. KẾ HOẠCH THI ĐUA ${bc.keHoach ? bc.keHoach.tenTuan.toUpperCase() : "TUẦN TỚI"}`]).font = { bold: true };
  if (bc.keHoach) ws.addRow([`(Từ ngày ${ngayVN(bc.keHoach.tuNgay)} đến ngày ${ngayVN(bc.keHoach.denNgay)})`]);
  for (const d of (bc.keHoach?.noiDung || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
  if (bc.chuThich) { ws.addRow([]); ws.addRow(["Chú thích:"]).font = { bold: true, italic: true }; for (const d of bc.chuThich.split(/\r?\n/)) ws.addRow([d]); }
  ws.columns = [10, 9, 7, 30, 30, 35, 35, 30, 30].map((w) => ({ width: w }));
  const ws2 = wb.addWorksheet("Chi tiết học sinh");
  ws2.addRow(["Lớp", "Học sinh", "Loại", "Nội dung", "Số lần", "Điểm"]).font = { bold: true };
  for (const d of bc.dong) {
    for (const [loai, ds] of [["Việc tốt", d.thongKe.viecTot], ["Vi phạm", d.thongKe.viPham], ["Học tập tốt", d.thongKe.hocTapTot], ["Học tập kém", d.thongKe.hocTapKem]] as const) {
      for (const x of ds) ws2.addRow([d.tenLop, x.hoTen, loai, x.noiDung, x.soLan, x.diem]);
    }
  }
  ws2.columns = [10, 28, 14, 40, 8, 8].map((w) => ({ width: w }));
  // Font Times New Roman cho toàn bộ file, giữ đậm / cỡ chữ đã đặt
  for (const sh of [ws, ws2]) sh.eachRow((r) => r.eachCell({ includeEmpty: true }, (o) => { o.font = { ...(o.font ?? {}), name: "Times New Roman", size: 13 }; }));
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return { ten: `bao-cao-${bc.tuan.ten.toLowerCase().replace(/\s+/g, "-")}.xlsx`, buf };
}

/** Kế hoạch tuần + góp ý: mọi tài khoản trong trường đều xem được. */
export async function docKeHoach(p: PhienTruong, tuanId: string) {
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT id, ten, tu_ngay, den_ngay FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const kh = (await c.query(
      `SELECT k.noi_dung, n.ho_ten, k.sua_luc, k.han_gop_y FROM ke_hoach_tuan k JOIN nguoi_dung n ON n.id = k.nguoi_sua_id WHERE k.tuan_id = $1`, [tuanId])).rows[0];
    const gy = (await c.query(
      `SELECT g.id, n.ho_ten, g.noi_dung, g.gui_luc FROM gop_y_ke_hoach g JOIN nguoi_dung n ON n.id = g.nguoi_gui_id WHERE g.tuan_id = $1 ORDER BY g.id`, [tuanId])).rows;
    return {
      tuan: { id: String(t.id), ten: t.ten as string, tuNgay: t.tu_ngay as string, denNgay: t.den_ngay as string },
      noiDung: (kh?.noi_dung ?? "") as string, nguoiSua: (kh?.ho_ten ?? null) as string | null,
      suaLuc: kh ? new Date(kh.sua_luc).toISOString() : null,
      hanGopY: new Date(kh?.han_gop_y ?? hanMacDinh(t.den_ngay)).toISOString(),
      hetHanGopY: new Date(kh?.han_gop_y ?? hanMacDinh(t.den_ngay)).getTime() < Date.now(),
      gopY: gy.map((x) => ({ id: String(x.id), nguoiGui: x.ho_ten as string, noiDung: x.noi_dung as string, guiLuc: new Date(x.gui_luc).toISOString() })),
      suaDuoc: coVaiTro(p, ...SUA_KE_HOACH),
    };
  });
}

/** Tự điền nhận xét chung / ưu điểm / hạn chế / chú thích từ số liệu tuần; giữ các dòng Đoàn tự nhập. */
export async function tuDienNhanXet(p: PhienTruong, tuanId: string, ip?: string | null) {
  batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  const bc = await baoCaoTuan(p, tuanId);
  const truoc = await giaoDich(nguCanh(p), async (c) =>
    (await c.query(`SELECT tu_dong FROM nhan_xet_tuan WHERE tuan_id = $1`, [tuanId])).rows[0]?.tu_dong ?? null);
  const { tuDienBaoCao, gopTuDong } = await import("@/lib/services/bao-cao-tu-dien");
  const { docMauBaoCao } = await import("@/lib/services/mau-bao-cao");
  const { mau } = await docMauBaoCao(p);
  const kq = tuDienBaoCao(bc, truoc, mau);
  // Bản máy viết (không gồm dòng tự nhập) để lần sau nhận ra dòng nào là của người dùng.
  const may = tuDienBaoCao({ ...bc, nhanXetChung: "", uuDiem: "", hanChe: "" }, null, mau);
  await luuNhanXetChung(p, tuanId, { noiDung: kq.nhanXetChung, uuDiem: kq.uuDiem, hanChe: kq.hanChe, chuThich: kq.chuThich, tuDong: gopTuDong(truoc, may), congBo: false }, ip);
  return kq;
}

export type ChamThieu = { tuan: string; soTuan: number; lopCham: string; lopBiCham: string };

/** Các phân công cờ đỏ của những tuần đã bắt đầu mà lớp bị chấm chưa có điểm (chưa nhập, chưa báo không chấm). */
export async function chamThieuTrongTuan(c: PoolClient, tuanIds: string[]): Promise<ChamThieu[]> {
  if (!tuanIds.length) return [];
  return (await c.query(
    `SELECT t.ten, t.so_tuan, a.ten AS lop_cham, b.ten AS lop_bi
       FROM phan_cong pc JOIN tuan t ON t.id = pc.tuan_id JOIN lop a ON a.id = pc.lop_cham_id JOIN lop b ON b.id = pc.lop_bi_cham_id
      WHERE pc.tuan_id = ANY($1::bigint[]) AND pc.thu_hoi_luc IS NULL AND t.tu_ngay <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
        AND NOT EXISTS (SELECT 1 FROM diem_tuan d WHERE d.tuan_id = pc.tuan_id AND d.lop_id = pc.lop_bi_cham_id AND d.huy_luc IS NULL AND d.tinh_trang IS NOT NULL)
      ORDER BY t.so_tuan, a.khoi NULLS LAST, length(a.ten), a.ten`, [tuanIds])).rows
    .map((r) => ({ tuan: r.ten, soTuan: r.so_tuan, lopCham: r.lop_cham, lopBiCham: r.lop_bi }));
}
