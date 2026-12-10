// Nhập điểm tổng kết trực tiếp: các tuần đã tổng kết trên giấy (trước khi dùng hệ thống) — nhập thẳng điểm tuần của từng lớp,
// không cần cờ đỏ ghi nhận lại. Điểm được đánh dấu nhap_truc_tiep, thay cho điểm tính từ ghi nhận.
import ExcelJS from "exceljs";
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import { DIEM } from "@/lib/services/nam-hoc";
import { sangXu, tuXu } from "@/lib/services/cham-diem";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";

const QUYEN: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
const LY_DO = z.string().trim().min(1, "Tuần đã chốt: vui lòng nhập lý do sửa điểm.").max(500, "Lý do quá dài.");

export type DongTongKet = { lopId: string; tenLop: string; diem: string | null; tinhTrang: string | null; nhapTrucTiep: boolean; nguoiNhap: string | null };

const namHoc = (p: PhienTruong) => { if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại."); return p.namHoc; };
const lopCuaNam = async (c: PoolClient, nhId: string) =>
  (await c.query(`SELECT id, ten FROM lop WHERE nam_hoc_id = $1 AND dang_dung ORDER BY khoi NULLS LAST, length(ten), ten`, [nhId])).rows
    .map((r) => ({ id: String(r.id), ten: r.ten as string }));

/** Bảng điểm hiện có của một tuần, tất cả các lớp. */
export async function bangTongKet(p: PhienTruong, tuanId: string): Promise<{ tuan: { id: string; ten: string; daChot: boolean }; dong: DongTongKet[] }> {
  batBuocVaiTro(p, ...QUYEN);
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT id, ten, trang_thai FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const d = (await c.query(
      `SELECT d.lop_id, d.diem::text, d.tinh_trang, d.nhap_truc_tiep, n.ho_ten FROM diem_tuan d JOIN nguoi_dung n ON n.id = d.nguoi_nhap_id
        WHERE d.tuan_id = $1 AND d.huy_luc IS NULL`, [tuanId])).rows;
    const dong = (await lopCuaNam(c, nh.id)).map((l) => {
      const x = d.find((r) => String(r.lop_id) === l.id);
      return { lopId: l.id, tenLop: l.ten, diem: x?.diem ?? null, tinhTrang: x?.tinh_trang ?? null, nhapTrucTiep: !!x?.nhap_truc_tiep, nguoiNhap: x?.ho_ten ?? null };
    });
    return { tuan: { id: String(t.id), ten: t.ten, daChot: t.trang_thai === "DA_CHOT" }, dong };
  });
}

type O = { tuanId: string; lopId: string; diem: string };
/** Ghi nhiều ô điểm (tuần × lớp) trong một giao dịch. Ô trống bỏ qua; điểm không đổi thì bỏ qua. Trả về số ô đã ghi. */
async function ghiNhieu(c: PoolClient, p: PhienTruong, nhId: string, o: O[], lyDo: string | null, ip?: string | null): Promise<number> {
  const vt = batBuocVaiTro(p, ...QUYEN);
  const ai = nguoiThucHien(p, vt, ip);
  const tuan = new Map((await c.query(`SELECT id, ten, trang_thai FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy`, [nhId])).rows.map((r) => [String(r.id), r]));
  const lop = new Map((await lopCuaNam(c, nhId)).map((l) => [l.id, l.ten]));
  let so = 0;
  for (const x of o) {
    const t = tuan.get(x.tuanId);
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    if (!lop.has(x.lopId)) throw new LoiNghiepVu("Không tìm thấy lớp.");
    const diem = tuXu(sangXu(kiemTra(DIEM, x.diem)));
    const cu = (await c.query(
      `SELECT id, tinh_trang, diem::text, nhap_truc_tiep, uu_diem, han_che FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL FOR UPDATE`,
      [x.tuanId, x.lopId])).rows[0];
    if (cu?.nhap_truc_tiep && cu.tinh_trang === "CO_DIEM" && sangXu(cu.diem) === sangXu(diem)) continue;
    let lyDoGhi: string | null = null;
    if (t.trang_thai === "DA_CHOT" && cu?.tinh_trang === "CO_DIEM" && sangXu(cu.diem) === sangXu(diem)) continue;
    if (t.trang_thai === "DA_CHOT") throw new LoiNghiepVu(`${t.ten} đã chốt. Muốn sửa điểm cần đề nghị mở chốt ở trang Nhập điểm (chế độ Chi tiết).`);
    if (lyDo) lyDoGhi = kiemTra(LY_DO, lyDo);
    if (cu) await c.query(`UPDATE diem_tuan SET huy_luc = now(), huy_boi_id = $2 WHERE id = $1`, [cu.id, p.nguoiDung.id]);
    const id = String((await c.query(
      `INSERT INTO diem_tuan (truong_id, nam_hoc_id, tuan_id, lop_id, tinh_trang, diem, uu_diem, han_che, nguoi_nhap_id, nhap_truc_tiep)
       VALUES ($1,$2,$3,$4,'CO_DIEM',$5,$6,$7,$8,true) RETURNING id`,
      [p.truong.id, nhId, x.tuanId, x.lopId, diem, cu?.uu_diem ?? null, cu?.han_che ?? null, p.nguoiDung.id])).rows[0].id);
    await ghiLichSu(c, ai, {
      bang: "diem_tuan", banGhiId: id, hanhDong: cu ? "SUA" : "THEM", lyDo: lyDoGhi,
      cu: cu ? { tinhTrang: cu.tinh_trang, diem: cu.diem, nhapTrucTiep: cu.nhap_truc_tiep } : undefined,
      moi: { tuan: t.ten, lop: lop.get(x.lopId), diem, nhapTrucTiep: true },
    });
    so++;
  }
  return so;
}

/** Lưu điểm tổng kết một tuần cho nhiều lớp (bảng nhập). */
export async function luuTongKetTuan(p: PhienTruong, v: { tuanId: string; diem: Record<string, string>; lyDo?: string }, ip?: string | null): Promise<number> {
  batBuocVaiTro(p, ...QUYEN);
  kiemTra(ID, v.tuanId);
  const nh = namHoc(p);
  const o = Object.entries(v.diem).filter(([, d]) => d.trim() !== "").map(([lopId, d]) => ({ tuanId: v.tuanId, lopId: kiemTra(ID, lopId), diem: d.trim() }));
  if (!o.length) throw new LoiNghiepVu("Chưa nhập điểm lớp nào.");
  return giaoDich(nguCanh(p), (c) => ghiNhieu(c, p, nh.id, o, v.lyDo?.trim() || null, ip));
}

/** Các tuần đã bắt đầu (tính đến hôm nay) — cột của file mẫu. */
async function tuanDaQua(c: PoolClient, nhId: string) {
  return (await c.query(
    `SELECT id, so_tuan, ten, trang_thai FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy AND tu_ngay <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date ORDER BY so_tuan`,
    [nhId])).rows.map((r) => ({ id: String(r.id), soTuan: r.so_tuan as number, ten: r.ten as string }));
}

/** File Excel mẫu: hàng = lớp, cột = các tuần đã qua; điền sẵn điểm đang có. */
export async function mauExcelTongKet(p: PhienTruong): Promise<Buffer> {
  batBuocVaiTro(p, ...QUYEN);
  const nh = namHoc(p);
  const { lop, tuan, diem } = await giaoDich(nguCanh(p), async (c) => ({
    lop: await lopCuaNam(c, nh.id), tuan: await tuanDaQua(c, nh.id),
    diem: (await c.query(`SELECT tuan_id, lop_id, diem::text FROM diem_tuan WHERE nam_hoc_id = $1 AND huy_luc IS NULL AND tinh_trang = 'CO_DIEM'`, [nh.id])).rows,
  }));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Điểm tổng kết");
  ws.addRow(["Lớp", ...tuan.map((t) => `Tuần ${t.soTuan}`)]).eachCell((o) => { o.font = { bold: true }; o.alignment = { horizontal: "center" }; });
  for (const l of lop) {
    ws.addRow([l.ten, ...tuan.map((t) => {
      const d = diem.find((x) => String(x.lop_id) === l.id && String(x.tuan_id) === t.id);
      return d ? Number(d.diem) : null;
    })]);
  }
  ws.columns = [{ width: 10 }, ...tuan.map(() => ({ width: 10 }))];
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];
  const hd = wb.addWorksheet("Hướng dẫn");
  for (const d of [
    "Mỗi hàng là một lớp, mỗi cột là một tuần (Tuần 1, Tuần 2, …).",
    "Gõ điểm tổng kết tuần của lớp vào ô tương ứng (số, tối đa 2 chữ số thập phân, dùng dấu phẩy hoặc dấu chấm).",
    "Ô để trống: giữ nguyên điểm đang có trên hệ thống.",
    "Không đổi tên lớp, không đổi tiêu đề cột. Có thể xóa bớt cột tuần không cần nhập.",
  ]) hd.addRow([d]);
  hd.columns = [{ width: 100 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Nhập điểm nhiều tuần từ file Excel theo mẫu. */
export async function nhapExcelTongKet(p: PhienTruong, buf: ArrayBuffer, lyDo?: string, ip?: string | null): Promise<{ soO: number; soTuan: number; loi: string[] }> {
  batBuocVaiTro(p, ...QUYEN);
  const nh = namHoc(p);
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch { throw new LoiNghiepVu("Không đọc được file. Hãy dùng file .xlsx theo mẫu."); }
  const ws = wb.worksheets[0];
  if (!ws) throw new LoiNghiepVu("File không có trang tính nào.");
  const chu = (v: ExcelJS.CellValue): string => {
    if (v === null || v === undefined) return "";
    if (typeof v === "object" && "result" in v) return chu(v.result as ExcelJS.CellValue);
    if (typeof v === "object" && "richText" in v) return v.richText.map((r) => r.text).join("");
    return String(v).trim();
  };
  return giaoDich(nguCanh(p), async (c) => {
    const tuan = await (await c.query(`SELECT id, so_tuan FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy`, [nh.id])).rows;
    const lop = await lopCuaNam(c, nh.id);
    const loi: string[] = [];
    const cot = new Map<number, string>();
    ws.getRow(1).eachCell((o, i) => {
      const m = chu(o.value).match(/^tu[aầ]n\s*(\d+)$/i);
      if (!m) return;
      const t = tuan.find((x) => x.so_tuan === Number(m[1]));
      if (t) cot.set(i, String(t.id)); else loi.push(`Không có ${chu(o.value)} trong năm học.`);
    });
    if (!cot.size) throw new LoiNghiepVu("Không thấy cột tuần nào (tiêu đề phải là “Tuần 1”, “Tuần 2”…). Hãy dùng file mẫu.");
    const o: O[] = [];
    ws.eachRow((r, so) => {
      if (so === 1) return;
      const ten = chu(r.getCell(1).value);
      if (!ten) return;
      const l = lop.find((x) => x.ten.toLowerCase() === ten.toLowerCase());
      if (!l) { loi.push(`Hàng ${so}: không có lớp “${ten}”.`); return; }
      for (const [i, tuanId] of cot) {
        const v = chu(r.getCell(i).value).replace(",", ".");
        if (!v) continue;
        if (!/^-?\d+(\.\d{1,2})?$/.test(v)) { loi.push(`Hàng ${so} (${ten}), cột ${i}: “${v}” không phải điểm hợp lệ.`); continue; }
        o.push({ tuanId, lopId: l.id, diem: v });
      }
    });
    if (loi.length) throw new LoiNghiepVu(`File có lỗi, chưa nhập gì:\n${loi.slice(0, 15).join("\n")}${loi.length > 15 ? `\n… và ${loi.length - 15} lỗi khác` : ""}`);
    if (!o.length) throw new LoiNghiepVu("File chưa có điểm nào.");
    const soO = await ghiNhieu(c, p, nh.id, o, lyDo?.trim() || null, ip);
    return { soO, soTuan: new Set(o.map((x) => x.tuanId)).size, loi };
  });
}
