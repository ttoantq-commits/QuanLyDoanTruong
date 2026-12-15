// Báo cáo theo kỳ (tuần, đợt thi đua, học kỳ, năm học): xếp hạng + thống kê từng lớp,
// danh sách học sinh vi phạm / thực hiện tốt; gửi cho GVCN; xuất Excel.
import ExcelJS from "exceljs";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { QUAN_TRI_BAO_CAO, chamThieuTrongTuan, xepHang, type ChamThieu } from "@/lib/services/bao-cao";
import { MA_THANG, tuanTrongKy, type LoaiXepHang } from "@/lib/services/xep-hang";
import { soSanhHoTen } from "@/lib/dinh-dang";
import { ghiChuXepHangKy, noiBatThuHang, thongKeThuHang, vanThuHang, type DienBienTuan, type ThuHangLop } from "@/lib/services/thu-hang";
export { thongKeThuHang, noiBatThuHang, TEN_THU_HANG, type DienBienTuan, type ThuHangLop } from "@/lib/services/thu-hang";

export type LoaiKy = LoaiXepHang;
export const TEN_LOAI_KY: Record<LoaiKy, string> = { TUAN: "Tuần", DOT: "Đợt thi đua", THANG: "Tháng", HK1: "Học kỳ 1", HK2: "Học kỳ 2", NAM: "Năm học" };

export type DongLopKy = {
  lopId: string; tenLop: string; soTuan: number; diem: string | null; hang: number | null;
  viecTot: number; viPham: number; hocTapTot: number; hocTapKem: number; diemCong: number; diemTru: number;
  /** Tổng điểm cộng/trừ theo ghi nhận, tách nền nếp / học tập. */
  diemNenNep: number; diemHocTap: number;
  /** Số lượt theo từng nội dung barem (thống kê theo lớp, không theo tên học sinh). */
  muc: { viecTot: Record<string, number>; viPham: Record<string, number>; hocTapTot: Record<string, number>; hocTapKem: Record<string, number> };
  /** Thứ hạng từng tuần trong kỳ: số tuần xếp thứ 1, trong top 3, xếp cuối, trong 3 vị trí cuối; hạng tốt nhất / kém nhất. */
  thuHang: ThuHangLop;
};
export type NhanXetKy = { noiDung: string; uuDiem: string; hanChe: string; chuThich: string };
export type MucHocSinh = { hoTen: string; lopId: string; tenLop: string; soLan: number; tongDiem: number; chiTiet: string };
export type BaoCaoKy = {
  loai: LoaiKy; id: string | null; tieuDe: string; soTuan: number;
  daGui: string | null; nguoiGui: string | null; chuaGui: boolean; laQuanTri: boolean; lopGvcn: string[];
  dong: DongLopKy[]; viPham: MucHocSinh[]; tot: MucHocSinh[];
  /** Học sinh có thành tích nổi bật (toàn trường, ≥ 2 lượt tốt, tối đa 10 em điểm cộng cao nhất). */
  hsNoiBat: MucHocSinh[];
  nhanXet: NhanXetKy;
  dienBien: DienBienTuan[];
  /** Các lượt tốt của học sinh nổi bật (để ghi chú thích theo nội dung, gom theo lớp). */
  hsNoiBatMuc: { noiDung: string; hoTen: string; tenLop: string }[];
  /** Phân công cờ đỏ chưa hoàn thành: tuần đã qua, lớp được phân công kiểm tra nhưng chưa có điểm. */
  chamThieu: ChamThieu[];
};


const XEM: Parameters<typeof batBuocVaiTro>[1][] = [...QUAN_TRI_BAO_CAO, "BGH", "GVCN"];
const lopGvcnCua = (p: PhienTruong) => p.vaiTro.filter((v) => v.vaiTro === "GVCN" && v.lopId).map((v) => v.lopId!);
const lamTron = (x: number) => Math.round(x * 100) / 100;

function khoaKy(loai: LoaiKy, id: string | null): string {
  if (loai === "DOT") return `DOT:${kiemTra(ID, id ?? "")}`;
  if (loai === "THANG") {
    if (!MA_THANG.test(id ?? "")) throw new LoiNghiepVu("Tháng không hợp lệ.");
    return `THANG:${id}`;
  }
  return loai;
}

async function thoiDiemGui(c: PoolClient, p: PhienTruong, loai: LoaiKy, id: string | null): Promise<{ luc: string | null; ten: string | null }> {
  const r = loai === "TUAN"
    ? (await c.query(`SELECT x.gui_luc, n.ho_ten FROM nhan_xet_tuan x LEFT JOIN nguoi_dung n ON n.id = x.nguoi_gui_id WHERE x.tuan_id = $1`, [id])).rows[0]
    : (await c.query(`SELECT g.gui_luc, n.ho_ten FROM bao_cao_gui g JOIN nguoi_dung n ON n.id = g.nguoi_gui_id
                       WHERE g.truong_id = $1 AND g.nam_hoc_id = $2 AND g.khoa = $3`, [p.truong.id, p.namHoc!.id, khoaKy(loai, id)])).rows[0];
  return { luc: r?.gui_luc ? new Date(r.gui_luc).toISOString() : null, ten: r?.gui_luc ? r.ho_ten : null };
}

export async function baoCaoKy(p: PhienTruong, loai: LoaiKy, id: string | null): Promise<BaoCaoKy> {
  batBuocVaiTro(p, ...XEM);
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  if (!TEN_LOAI_KY[loai]) throw new LoiNghiepVu("Loại báo cáo không hợp lệ.");
  const nh = p.namHoc;
  const laQuanTri = coVaiTro(p, ...QUAN_TRI_BAO_CAO);
  const xemHet = laQuanTri || coVaiTro(p, "BGH");
  const lopGvcn = lopGvcnCua(p);
  return giaoDich(nguCanh(p), async (c) => {
    const { tuanIds, tieuDe } = await tuanTrongKy(c, nh, loai, id);
    const g = await thoiDiemGui(c, p, loai, id);
    const daGui = g.luc;
    const nxr = loai === "TUAN" ? undefined : (await c.query(
      `SELECT noi_dung, uu_diem, han_che, chu_thich FROM nhan_xet_ky WHERE nam_hoc_id = $1 AND khoa = $2`, [nh.id, khoaKy(loai, id)])).rows[0];
    const nhanXet = { noiDung: nxr?.noi_dung ?? "", uuDiem: nxr?.uu_diem ?? "", hanChe: nxr?.han_che ?? "", chuThich: nxr?.chu_thich ?? "" };
    const rong = { loai, id, tieuDe, soTuan: tuanIds.length, daGui, nguoiGui: g.ten, laQuanTri, lopGvcn, dong: [], viPham: [], tot: [], hsNoiBat: [], nhanXet, dienBien: [] as DienBienTuan[], chamThieu: [] as ChamThieu[], hsNoiBatMuc: [] as { noiDung: string; hoTen: string; tenLop: string }[] };
    // GVCN chỉ xem được sau khi Đoàn trường bấm Gửi.
    if (!xemHet && !daGui) return { ...rong, chuaGui: true };

    const lop = (await c.query(
      `SELECT l.id, l.ten, count(d.id)::int AS so_tuan, sum(d.diem)::text AS tb
         FROM lop l
         LEFT JOIN diem_tuan d ON d.lop_id = l.id AND d.huy_luc IS NULL AND d.tinh_trang = 'CO_DIEM' AND d.tuan_id = ANY($2::bigint[])
        WHERE l.nam_hoc_id = $1 AND l.dang_dung
        GROUP BY l.id ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten`, [nh.id, tuanIds])).rows;
    const gn = (await c.query(
      `SELECT g.lop_id, g.hoc_sinh_id, coalesce(g.ten_hs_chup, '(Cả lớp)') AS ho_ten, g.ten_chup, g.diem_chup::float AS diem, tc.phan
         FROM ghi_nhan g JOIN tieu_chi tc ON tc.id = g.tieu_chi_id
        WHERE g.tuan_id = ANY($1::bigint[]) AND g.huy_luc IS NULL`, [tuanIds])).rows;
    const hang = xepHang(lop.map((l) => (l.tb === null ? null : Number(l.tb))));
    const dt = (await c.query(
      `SELECT d.tuan_id, d.lop_id, d.diem::float AS diem FROM diem_tuan d JOIN lop l ON l.id = d.lop_id AND l.dang_dung
        WHERE d.tuan_id = ANY($1::bigint[]) AND d.huy_luc IS NULL AND d.tinh_trang = 'CO_DIEM' AND d.diem IS NOT NULL`, [tuanIds])).rows;
    const tk = thongKeThuHang(dt.map((x) => ({ tuan: String(x.tuan_id), lop: String(x.lop_id), diem: Number(x.diem) })));
    const dsTuan = (await c.query(`SELECT id, so_tuan, ten FROM tuan WHERE id = ANY($1::bigint[]) ORDER BY so_tuan`, [tuanIds])).rows;
    const dienBien: DienBienTuan[] = dsTuan.filter((t) => tk.tuan.has(String(t.id)))
      .map((t) => ({ soTuan: t.so_tuan, ten: t.ten, ...tk.tuan.get(String(t.id))! }));
    const tenLop = new Map(lop.map((l) => [String(l.id), l.ten as string]));
    const dong: DongLopKy[] = lop.map((l, i) => {
      const g = gn.filter((x) => String(x.lop_id) === String(l.id));
      const dem = (f: (x: (typeof g)[number]) => boolean) => g.filter(f).length;
      const theoMuc = (f: (x: (typeof g)[number]) => boolean) => {
        const r: Record<string, number> = {};
        for (const x of g.filter(f)) r[x.ten_chup] = (r[x.ten_chup] ?? 0) + 1;
        return r;
      };
      return {
        lopId: String(l.id), tenLop: l.ten, soTuan: l.so_tuan, diem: l.tb, hang: hang[i],
        thuHang: tk.lop.get(String(l.id)) ?? { hang1: 0, top3: 0, cuoi: 0, cuoi3: 0, hangCao: null, hangThap: null },
        viecTot: dem((x) => x.phan === "NEN_NEP" && x.diem > 0), viPham: dem((x) => x.phan === "NEN_NEP" && x.diem < 0),
        hocTapTot: dem((x) => x.phan === "HOC_TAP" && x.diem > 0), hocTapKem: dem((x) => x.phan === "HOC_TAP" && x.diem < 0),
        diemCong: lamTron(g.filter((x) => x.diem > 0).reduce((a, x) => a + x.diem, 0)),
        diemTru: lamTron(g.filter((x) => x.diem < 0).reduce((a, x) => a + x.diem, 0)),
        diemNenNep: lamTron(g.filter((x) => x.phan === "NEN_NEP").reduce((a, x) => a + x.diem, 0)),
        diemHocTap: lamTron(g.filter((x) => x.phan === "HOC_TAP").reduce((a, x) => a + x.diem, 0)),
        muc: {
          viecTot: theoMuc((x) => x.phan === "NEN_NEP" && x.diem > 0), viPham: theoMuc((x) => x.phan === "NEN_NEP" && x.diem < 0),
          hocTapTot: theoMuc((x) => x.phan === "HOC_TAP" && x.diem > 0), hocTapKem: theoMuc((x) => x.phan === "HOC_TAP" && x.diem < 0),
        },
      };
    });
    // Danh sách học sinh: GVCN (không phải quản trị/BGH) chỉ thấy học sinh lớp mình.
    const gnHs = gn.filter((x) => x.hoc_sinh_id !== null && (xemHet || lopGvcn.includes(String(x.lop_id))));
    const gom = (am: boolean, nguon = gnHs): MucHocSinh[] => {
      const m = new Map<string, { hoTen: string; lopId: string; soLan: number; tongDiem: number; muc: Map<string, number> }>();
      for (const x of nguon.filter((g) => (am ? g.diem < 0 : g.diem > 0))) {
        const k = String(x.hoc_sinh_id);
        const cu = m.get(k) ?? { hoTen: x.ho_ten, lopId: String(x.lop_id), soLan: 0, tongDiem: 0, muc: new Map() };
        cu.soLan++; cu.tongDiem = lamTron(cu.tongDiem + x.diem);
        cu.muc.set(x.ten_chup, (cu.muc.get(x.ten_chup) ?? 0) + 1);
        m.set(k, cu);
      }
      return [...m.values()].map((v) => ({
        hoTen: v.hoTen, lopId: v.lopId, tenLop: tenLop.get(v.lopId) ?? "", soLan: v.soLan, tongDiem: v.tongDiem,
        chiTiet: [...v.muc].map(([t, n]) => (n > 1 ? `${t} ×${n}` : t)).join("; "),
      })).sort((a, b) => a.tenLop.localeCompare(b.tenLop, "vi", { numeric: true }) || soSanhHoTen(a.hoTen, b.hoTen));
    };
    const hsNoiBat = gom(false, gn.filter((x) => x.hoc_sinh_id !== null)).filter((x) => x.soLan >= 2)
      .sort((a, b) => b.tongDiem - a.tongDiem || b.soLan - a.soLan).slice(0, 10);
    const idNoiBat = new Set(hsNoiBat.map((h) => `${h.lopId}|${h.hoTen}`));
    const hsNoiBatMuc = gn.filter((x) => x.hoc_sinh_id !== null && x.diem > 0 && idNoiBat.has(`${x.lop_id}|${x.ho_ten}`))
      .map((x) => ({ noiDung: x.ten_chup as string, hoTen: x.ho_ten as string, tenLop: tenLop.get(String(x.lop_id)) ?? "" }));
    return { ...rong, chuaGui: false, dong, viPham: gom(true), tot: gom(false), hsNoiBat, hsNoiBatMuc, dienBien, chamThieu: await chamThieuTrongTuan(c, tuanIds.map(String)) };
  });
}

/** Gửi / thu hồi báo cáo của một kỳ cho GVCN. Tuần dùng chung với báo cáo tuần. */
export async function guiBaoCaoKy(p: PhienTruong, loai: LoaiKy, id: string | null, guiDi: boolean, ip?: string | null) {
  if (loai === "TUAN") {
    const { guiBaoCao } = await import("@/lib/services/bao-cao");
    return guiBaoCao(p, kiemTra(ID, id ?? ""), guiDi, ip);
  }
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  const nh = p.namHoc;
  const khoa = khoaKy(loai, id);
  await giaoDich(nguCanh(p), async (c) => {
    await tuanTrongKy(c, nh, loai, id); // kiểm tra kỳ tồn tại
    await c.query(
      `INSERT INTO bao_cao_gui (truong_id, nam_hoc_id, khoa, gui_luc, nguoi_gui_id) VALUES ($1,$2,$3, CASE WHEN $5 THEN now() END, $4)
       ON CONFLICT (truong_id, nam_hoc_id, khoa) DO UPDATE SET gui_luc = EXCLUDED.gui_luc, nguoi_gui_id = EXCLUDED.nguoi_gui_id`,
      [p.truong.id, nh.id, khoa, p.nguoiDung.id, guiDi]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "bao_cao_gui", banGhiId: loai === "DOT" ? id : null, hanhDong: "SUA", moi: { khoa, guiBaoCao: guiDi } });
  });
}

export async function xuatExcelKy(p: PhienTruong, loai: LoaiKy, id: string | null): Promise<{ ten: string; buf: Buffer }> {
  const bc = await baoCaoKy(p, loai, id);
  if (bc.chuaGui) throw new LoiNghiepVu("Đoàn trường chưa gửi báo cáo này.");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Tổng hợp");
  ws.addRow([`BÁO CÁO KẾT QUẢ THI ĐUA ${bc.tieuDe.toUpperCase()}`]).font = { bold: true, size: 14 };
  ws.addRow([`Năm học ${p.namHoc!.ten} · ${bc.soTuan} tuần`]);
  ws.addRow([]);
  if (loai !== "TUAN") {
    const nx = bc.nhanXet;
    ws.addRow(["I. KẾT QUẢ THI ĐUA CHUNG"]).font = { bold: true };
    for (const d of (nx.noiDung || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
    ws.addRow(["II. NHỮNG KẾT QUẢ NỔI BẬT VÀ HẠN CHẾ"]).font = { bold: true };
    ws.addRow(["1. Những kết quả nổi bật"]).font = { bold: true }; for (const d of (nx.uuDiem || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
    ws.addRow(["2. Những hạn chế cần khắc phục"]).font = { bold: true }; for (const d of (nx.hanChe || "(chưa có)").split(/\r?\n/)) ws.addRow([d]);
    ws.addRow([]);
    ws.addRow(["III. BẢNG XẾP HẠNG THI ĐUA TOÀN TRƯỜNG"]).font = { bold: true };
  }
  ws.addRow(["Hạng", "Lớp", "Tổng điểm", "Điểm nền nếp", "Điểm học tập", "Việc tốt", "Vi phạm", "Số tuần chấm"]).font = { bold: true };
  for (const d of [...bc.dong].sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999))) {
    ws.addRow([d.hang ?? "", d.tenLop, d.diem === null ? "Chưa có điểm" : Number(d.diem), d.diemNenNep, d.diemHocTap, d.viecTot + d.hocTapTot, d.viPham + d.hocTapKem, d.soTuan]);
  }
  for (const d of ghiChuXepHangKy(bc.dong)) ws.addRow([d]).font = { italic: true };
  if (loai !== "TUAN") {
    ws.addRow([]);
    ws.addRow(["V. ĐÁNH GIÁ KẾT QUẢ THI ĐUA QUA CÁC TUẦN"]).font = { bold: true };
    const v = vanThuHang(bc.dong);
    if (v) ws.addRow([v]);
    if (bc.nhanXet.chuThich) { ws.addRow([]); ws.addRow(["Chú thích:"]).font = { bold: true, italic: true }; for (const d of bc.nhanXet.chuThich.split(/\r?\n/)) ws.addRow([d]); }
  }
  ws.columns = [7, 10, 10, 12, 10, 10, 12, 12, 11, 11].map((w) => ({ width: w }));
  if (loai !== "TUAN") {
    const w = wb.addWorksheet("Theo tập thể lớp");
    w.addRow([`IV. THỐNG KÊ THÀNH TÍCH VÀ VI PHẠM THEO LỚP – ${bc.tieuDe.toUpperCase()}`]).font = { bold: true, size: 13 };
    w.addRow([]);
    w.addRow(["Lớp", "Thành tích đạt được", "Vi phạm mắc phải"]).font = { bold: true };
    const lk = (r: Record<string, number>) => Object.entries(r).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${String(n).padStart(2, "0")} ${t.toLowerCase()}`).join("; ");
    for (const d of bc.dong) {
      w.addRow([d.tenLop, [lk(d.muc.viecTot), lk(d.muc.hocTapTot)].filter(Boolean).join("; "), [lk(d.muc.viPham), lk(d.muc.hocTapKem)].filter(Boolean).join("; ")])
        .alignment = { wrapText: true, vertical: "top" };
    }
    w.columns = [10, 60, 60].map((x) => ({ width: x }));

    const th = wb.addWorksheet("Phân tích thứ hạng");
    th.addRow([`PHÂN TÍCH THỨ HẠNG QUA CÁC TUẦN – ${bc.tieuDe.toUpperCase()}`]).font = { bold: true, size: 13 };
    th.addRow([]);
    const vt = vanThuHang(bc.dong);
    if (vt) th.addRow([vt]);
    for (const x of noiBatThuHang(bc.dong)) th.addRow([`${x.ten} nhiều nhất: ${x.soTuan ? `${x.lop.join(", ")} (${String(x.soTuan).padStart(2, "0")} tuần)` : "không có"}`]);
    th.addRow([]);
    th.addRow(["Hạng kỳ", "Lớp", "Tổng điểm", "Số tuần chấm", "Số tuần thứ 1", "Số tuần top 3", "Số tuần xếp cuối", "Số tuần 3 vị trí cuối", "Hạng tuần cao nhất", "Hạng tuần thấp nhất"])
      .eachCell((o) => { o.font = { bold: true }; o.alignment = { wrapText: true, vertical: "middle", horizontal: "center" }; });
    for (const d of [...bc.dong].filter((d) => d.thuHang.hangCao !== null).sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999))) {
      th.addRow([d.hang ?? "", d.tenLop, d.diem === null ? "" : Number(d.diem), d.soTuan, d.thuHang.hang1, d.thuHang.top3, d.thuHang.cuoi, d.thuHang.cuoi3, d.thuHang.hangCao, d.thuHang.hangThap]);
    }
    th.addRow([]);
    th.addRow(["DIỄN BIẾN ĐIỂM THEO TUẦN"]).font = { bold: true };
    th.addRow(["Tuần", "", "Điểm TB toàn trường", "Cao nhất", "Thấp nhất", "Số lớp có điểm"]).font = { bold: true };
    for (const t of bc.dienBien) th.addRow([t.ten, "", t.tb, t.cao, t.thap, t.soLop]);
    th.columns = [12, 10, 12, 10, 10, 10, 10, 12, 12, 12].map((x) => ({ width: x }));
  }
  for (const [ten, ds] of [["HS vi phạm", bc.viPham], ["HS thực hiện tốt", bc.tot]] as const) {
    const w = wb.addWorksheet(ten);
    w.addRow([`DANH SÁCH ${ten === "HS vi phạm" ? "HỌC SINH VI PHẠM" : "HỌC SINH THỰC HIỆN TỐT"} – ${bc.tieuDe.toUpperCase()}`]).font = { bold: true, size: 13 };
    w.addRow([]);
    w.addRow(["STT", "Họ và tên", "Lớp", "Số lần", "Tổng điểm", "Nội dung"]).font = { bold: true };
    ds.forEach((x, i) => { w.addRow([i + 1, x.hoTen, x.tenLop, x.soLan, x.tongDiem, x.chiTiet]).alignment = { wrapText: true, vertical: "top" }; });
    w.columns = [6, 28, 9, 8, 10, 60].map((x) => ({ width: x }));
  }
  wb.eachSheet((sh) => sh.eachRow((r) => r.eachCell({ includeEmpty: true }, (o) => { o.font = { ...(o.font ?? {}), name: "Times New Roman", size: 13 }; })));
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  const slug = bc.tieuDe.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9]+/g, "-");
  return { ten: `bao-cao-${slug}.xlsx`, buf };
}

/** Lưu nhận xét báo cáo tổng hợp đợt / học kỳ / năm học. */
export async function luuNhanXetKy(
  p: PhienTruong, loai: LoaiKy, id: string | null, v: NhanXetKy & { tuDong?: unknown }, ip?: string | null,
) {
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  if (loai === "TUAN") throw new LoiNghiepVu("Báo cáo tuần sửa ở trang Báo cáo tuần.");
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  const nh = p.namHoc;
  const khoa = khoaKy(loai, id);
  const { dongBoChuThich } = await import("@/lib/services/bao-cao-tu-dien");
  const d = dongBoChuThich({ noiDung: v.noiDung, uuDiem: v.uuDiem, hanChe: v.hanChe, chuThich: v.chuThich });
  for (const x of [d.noiDung, d.uuDiem, d.hanChe]) if (x.length > 5000) throw new LoiNghiepVu("Nhận xét quá dài.");
  await giaoDich(nguCanh(p), async (c) => {
    await tuanTrongKy(c, nh, loai, id);
    await c.query(
      `INSERT INTO nhan_xet_ky (truong_id, nam_hoc_id, khoa, noi_dung, uu_diem, han_che, chu_thich, tu_dong, nguoi_sua_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (truong_id, nam_hoc_id, khoa) DO UPDATE SET noi_dung = EXCLUDED.noi_dung, uu_diem = EXCLUDED.uu_diem, han_che = EXCLUDED.han_che,
         chu_thich = EXCLUDED.chu_thich, tu_dong = coalesce(EXCLUDED.tu_dong, nhan_xet_ky.tu_dong), nguoi_sua_id = EXCLUDED.nguoi_sua_id, sua_luc = now()`,
      [p.truong.id, nh.id, khoa, d.noiDung.trim() || null, d.uuDiem.trim() || null, d.hanChe.trim() || null, d.chuThich.trim() || null,
        v.tuDong === undefined ? null : JSON.stringify(v.tuDong), p.nguoiDung.id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nhan_xet_ky", banGhiId: loai === "DOT" ? id : null, hanhDong: "SUA", moi: { khoa } });
  });
}

/** Tự điền nhận xét báo cáo tổng hợp theo lớp/chi đoàn; giữ dòng Đoàn tự nhập. */
export async function tuDienNhanXetKy(p: PhienTruong, loai: LoaiKy, id: string | null, ip?: string | null) {
  batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  const bc = await baoCaoKy(p, loai, id);
  const truoc = await giaoDich(nguCanh(p), async (c) =>
    (await c.query(`SELECT tu_dong FROM nhan_xet_ky WHERE nam_hoc_id = $1 AND khoa = $2`, [p.namHoc!.id, khoaKy(loai, id)])).rows[0]?.tu_dong ?? null);
  const { tuDienBaoCaoKy, gopTuDong } = await import("@/lib/services/bao-cao-tu-dien");
  const kq = tuDienBaoCaoKy(bc, truoc);
  const may = tuDienBaoCaoKy({ ...bc, nhanXet: { noiDung: "", uuDiem: "", hanChe: "", chuThich: "" } }, null);
  await luuNhanXetKy(p, loai, id, { noiDung: kq.nhanXetChung, uuDiem: kq.uuDiem, hanChe: kq.hanChe, chuThich: kq.chuThich, tuDong: gopTuDong(truoc, may) }, ip);
}
