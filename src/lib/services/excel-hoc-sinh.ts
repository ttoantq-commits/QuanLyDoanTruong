// Nhập danh sách học sinh cả trường từ file Excel.
// Cột (theo tên ở dòng tiêu đề, thứ tự tùy ý): STT, Họ và tên, Lớp, Ngày sinh, Giới tính, CCCD, Địa chỉ, Đoàn viên, Chỗ ở, Ghi chú.
// Tất cả hoặc không: có lỗi ở dòng nào thì không ghi dòng nào, báo rõ số dòng.
// Học sinh đã có (cùng lớp + họ tên + ngày sinh) thì cập nhật thông tin, không thêm trùng. Lớp chưa có thì tự tạo.
import ExcelJS from "exceljs";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { doanKhoi } from "@/lib/services/nam-hoc";
import type { PhienTruong } from "@/lib/services/xac-thuc";

export const COT_MAU = ["STT", "Họ và tên", "Lớp", "Ngày sinh", "Giới tính", "CCCD", "Địa chỉ", "Đoàn viên", "Chỗ ở", "Ghi chú"] as const;
type Khoa = "stt" | "hoTen" | "lop" | "ngaySinh" | "gioiTinh" | "cccd" | "diaChi" | "doanVien" | "choO" | "ghiChu";
const KHOA: Record<string, Khoa> = {
  stt: "stt", tt: "stt", "so thu tu": "stt",
  "ho va ten": "hoTen", "ho ten": "hoTen", "ten hoc sinh": "hoTen", "ho va ten hoc sinh": "hoTen",
  lop: "lop",
  "ngay sinh": "ngaySinh", "ngay thang nam sinh": "ngaySinh",
  "gioi tinh": "gioiTinh", "gt": "gioiTinh",
  cccd: "cccd", "so cccd": "cccd", "can cuoc cong dan": "cccd", "cmnd/cccd": "cccd", "dinh danh": "cccd", "ma dinh danh": "cccd",
  "dia chi": "diaChi", "que quan": "diaChi",
  "doan vien": "doanVien", "dv": "doanVien",
  "cho o": "choO", "noi o": "choO", "cho o hien nay": "choO",
  "ghi chu": "ghiChu",
};
const MAX_DONG = 3000;

export type DongHs = {
  dong: number; stt: number | null; hoTen: string; lop: string; ngaySinh: string | null; gioiTinh: "Nam" | "Nữ" | null;
  cccd: string | null; diaChi: string | null; doanVien: boolean | null; choO: string | null; ghiChu: string | null;
};

export const boDau = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/\s+/g, " ").trim();

function chu(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String(v.text);
    if ("result" in v) return chu(v.result as ExcelJS.CellValue);
    return "";
  }
  return String(v);
}

function docNgay(v: ExcelJS.CellValue): string | null | "sai" {
  if (v == null || v === "") return null;
  let iso: string | null = null;
  if (v instanceof Date) iso = new Date(v.getTime() + 12 * 3600_000).toISOString().slice(0, 10); // ExcelJS trả giờ UTC 0h
  else if (typeof v === "number") iso = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400_000).toISOString().slice(0, 10);
  else {
    const s = chu(v).trim();
    if (!s) return null;
    const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (m) iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    else if (/^\d{4}-\d{2}-\d{2}/.test(s)) iso = s.slice(0, 10);
  }
  if (!iso) return "sai";
  const d = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso || iso < "1990-01-01" || iso > "2025-12-31") return "sai";
  return iso;
}

/** Đọc file .xlsx → các dòng học sinh + danh sách lỗi (không chạm CSDL). */
export async function docExcelHocSinh(buf: ArrayBuffer): Promise<{ dong: DongHs[]; loi: string[] }> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf);
  } catch {
    throw new LoiNghiepVu("Không đọc được file. Hãy lưu file dạng Excel .xlsx (File → Save As → Excel Workbook).");
  }
  const ws = wb.worksheets.find((w) => w.rowCount > 0);
  if (!ws) throw new LoiNghiepVu("File không có dữ liệu.");

  // Tìm dòng tiêu đề (trong 10 dòng đầu) có cột "Họ và tên"
  let dongTieuDe = 0;
  const cot: Partial<Record<Khoa, number>> = {};
  for (let r = 1; r <= Math.min(10, ws.rowCount) && !dongTieuDe; r++) {
    const row = ws.getRow(r);
    const tam: Partial<Record<Khoa, number>> = {};
    row.eachCell((cell, c) => {
      const k = KHOA[boDau(chu(cell.value)).replace(/[:*]/g, "").trim()];
      if (k && tam[k] === undefined) tam[k] = c;
    });
    if (tam.hoTen && tam.lop) { dongTieuDe = r; Object.assign(cot, tam); }
  }
  if (!dongTieuDe) throw new LoiNghiepVu("Không thấy dòng tiêu đề có cột “Họ và tên” và “Lớp”. Hãy dùng file mẫu.");

  const dong: DongHs[] = [];
  const loi: string[] = [];
  for (let r = dongTieuDe + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const lay = (k: Khoa) => (cot[k] ? row.getCell(cot[k]!).value : null);
    const hoTen = chu(lay("hoTen")).replace(/\s+/g, " ").trim();
    const lop = chu(lay("lop")).replace(/\s+/g, "").trim().toUpperCase();
    if (!hoTen && !lop) continue; // dòng trống
    if (dong.length >= MAX_DONG) { loi.push(`File quá ${MAX_DONG} học sinh, hãy chia nhỏ.`); break; }
    const e: string[] = [];
    if (!hoTen) e.push("thiếu họ tên"); else if (hoTen.length > 100) e.push("họ tên quá dài");
    if (!lop) e.push("thiếu lớp"); else if (lop.length > 20) e.push("tên lớp quá dài");
    const ns = docNgay(lay("ngaySinh"));
    if (ns === "sai") e.push("ngày sinh không đúng (dd/mm/yyyy)");
    const gtRaw = boDau(chu(lay("gioiTinh")));
    const gioiTinh = !gtRaw ? null : ["nam", "m", "male"].includes(gtRaw) ? "Nam" : ["nu", "f", "female"].includes(gtRaw) ? "Nữ" : (e.push("giới tính phải là Nam/Nữ"), null);
    let cccd: string | null = chu(lay("cccd")).replace(/[\s.'’]/g, "");
    if (!cccd) { cccd = null; e.push("thiếu CCCD"); }
    else if (/^\d{9,12}$/.test(cccd)) { if (cccd.length > 9) cccd = cccd.padStart(12, "0"); } // ô số làm mất số 0 đầu
    else { e.push("CCCD phải gồm 12 chữ số"); cccd = null; }
    const dvRaw = boDau(chu(lay("doanVien")));
    const doanVien = !dvRaw ? null : ["x", "co", "c", "1", "true", "dv", "doan vien", "roi", "yes", "v", "✓"].includes(dvRaw) ? true
      : ["khong", "k", "0", "false", "chua", "no", "-"].includes(dvRaw) ? false : (e.push("cột Đoàn viên ghi x/Có hoặc để trống"), null);
    const sttS = chu(lay("stt")).trim();
    const stt = /^\d{1,3}$/.test(sttS) ? Number(sttS) : null;
    const cat = (k: Khoa, n: number) => { const s = chu(lay(k)).trim(); if (s.length > n) e.push(`${k === "diaChi" ? "địa chỉ" : k === "choO" ? "chỗ ở" : "ghi chú"} quá dài`); return s || null; };
    const v: DongHs = { dong: r, stt, hoTen, lop, ngaySinh: ns === "sai" ? null : ns, gioiTinh, cccd, diaChi: cat("diaChi", 300), doanVien, choO: cat("choO", 100), ghiChu: cat("ghiChu", 500) };
    if (e.length) loi.push(`Dòng ${r} (${hoTen || "?"}): ${e.join("; ")}.`);
    dong.push(v);
  }
  if (!dong.length && !loi.length) throw new LoiNghiepVu("File không có học sinh nào dưới dòng tiêu đề.");
  // CCCD trùng trong file
  const da = new Map<string, number>();
  for (const d of dong) if (d.cccd) { if (da.has(d.cccd)) loi.push(`Dòng ${d.dong}: CCCD trùng với dòng ${da.get(d.cccd)}.`); else da.set(d.cccd, d.dong); }
  return { dong, loi };
}

export type KetQuaNhap = { them: number; capNhat: number; lopMoi: string[] };

export async function nhapExcelHocSinh(p: PhienTruong, buf: ArrayBuffer, ip?: string | null): Promise<KetQuaNhap> {
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG");
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  if (buf.byteLength > 4 * 1024 * 1024) throw new LoiNghiepVu("File quá 4 MB. Hãy xóa các cột/ảnh không cần hoặc chia nhỏ file.");
  const { dong, loi } = await docExcelHocSinh(buf);
  if (loi.length) throw new LoiNghiepVu(`Chưa nhập gì vì có ${loi.length} lỗi:\n${loi.slice(0, 15).join("\n")}${loi.length > 15 ? `\n… và ${loi.length - 15} lỗi khác.` : ""}`);
  const namHocId = p.namHoc.id;
  return giaoDich(nguCanh(p), async (c) => {
    const lopCo = new Map<string, string>((await c.query(`SELECT id, ten FROM lop WHERE nam_hoc_id = $1`, [namHocId])).rows.map((x) => [String(x.ten).toUpperCase(), String(x.id)]));
    const lopMoi: string[] = [];
    for (const ten of [...new Set(dong.map((d) => d.lop))]) {
      if (lopCo.has(ten)) continue;
      const id = String((await c.query(`INSERT INTO lop (truong_id, nam_hoc_id, ten, khoi) VALUES ($1,$2,$3,$4) RETURNING id`, [p.truong.id, namHocId, ten, doanKhoi(ten)])).rows[0].id);
      lopCo.set(ten, id);
      lopMoi.push(ten);
    }
    const cu = (await c.query(`SELECT id, lop_id, ho_ten, ngay_sinh, cccd FROM hoc_sinh WHERE nam_hoc_id = $1`, [namHocId])).rows;
    const khoaHs = (lopId: string, ten: string, ns: string | null) => `${lopId}|${boDau(ten)}|${ns ?? ""}`;
    const daCo = new Map(cu.filter((x) => !x.cccd).map((x) => [khoaHs(String(x.lop_id), x.ho_ten, x.ngay_sinh), String(x.id)]));
    const theoCccd = new Map(cu.filter((x) => x.cccd).map((x) => [String(x.cccd), { id: String(x.id), hoTen: String(x.ho_ten), lopId: String(x.lop_id) }]));
    const tenLop = new Map([...lopCo].map(([t, i]) => [i, t]));
    const trung: string[] = [];
    let them = 0, capNhat = 0;
    for (const d of dong) {
      const lopId = lopCo.get(d.lop)!;
      // Cùng CCCD = cùng một em (sửa được họ tên); chưa có CCCD thì so họ tên + ngày sinh trong lớp.
      const k = theoCccd.get(d.cccd!);
      if (k && k.lopId !== lopId) { trung.push(`Dòng ${d.dong}: CCCD ${d.cccd} đã là của ${k.hoTen} lớp ${tenLop.get(k.lopId) ?? "khác"}.`); continue; }
      const id = k?.id ?? daCo.get(khoaHs(lopId, d.hoTen, d.ngaySinh));
      if (!k) daCo.delete(khoaHs(lopId, d.hoTen, d.ngaySinh));
      const gt = [d.stt, d.hoTen, d.ngaySinh, d.gioiTinh, d.cccd, d.diaChi, d.doanVien, d.choO, d.ghiChu];
      if (id) {
        await c.query(`UPDATE hoc_sinh SET stt = coalesce($2, stt), ho_ten = $3, ngay_sinh = $4, gioi_tinh = $5, cccd = $6, dia_chi = $7, doan_vien = $8, cho_o = $9, ghi_chu = $10, dang_dung = true WHERE id = $1`, [id, ...gt]);
        capNhat++;
      } else {
        await c.query(`INSERT INTO hoc_sinh (truong_id, nam_hoc_id, lop_id, stt, ho_ten, ngay_sinh, gioi_tinh, cccd, dia_chi, doan_vien, cho_o, ghi_chu)
                       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, [p.truong.id, namHocId, lopId, ...gt]);
        theoCccd.set(d.cccd!, { id: "moi", hoTen: d.hoTen, lopId });
        them++;
      }
    }
    if (trung.length) throw new LoiNghiepVu(`Chưa nhập gì vì có ${trung.length} lỗi:\n${trung.slice(0, 15).join("\n")}`);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "hoc_sinh", banGhiId: namHocId, hanhDong: "THEM", lyDo: "Nhập từ file Excel", moi: { them, capNhat, lopMoi } });
    return { them, capNhat, lopMoi };
  });
}

/** File mẫu .xlsx có sẵn dòng tiêu đề và 2 dòng ví dụ. */
export async function taoFileMau(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Học sinh");
  ws.addRow([...COT_MAU]);
  ws.addRow([1, "Nguyễn Văn An", "10A1", "15/03/2010", "Nam", "008210001234", "Thôn 1, xã Minh Quang", "x", "Ở nhà", ""]);
  ws.addRow([2, "Trần Thị Bình", "10A1", "02/11/2010", "Nữ", "008310005678", "Tổ 3, thị trấn", "", "Nội trú", "Lớp trưởng"]);
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
  [6, 24, 8, 12, 10, 16, 30, 10, 12, 20].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.getColumn(4).numFmt = "@";
  ws.getColumn(6).numFmt = "@"; // CCCD dạng chữ để giữ số 0 đầu
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const b = await wb.xlsx.writeBuffer();
  return b as ArrayBuffer;
}
