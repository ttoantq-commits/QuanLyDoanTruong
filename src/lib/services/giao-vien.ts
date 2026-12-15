// Giáo viên của năm học và phân công giáo viên chủ nhiệm / bộ môn cho từng lớp.
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { HO_TEN, ID, canCccd, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { xepTheoTen } from "@/lib/dinh-dang";
import ExcelJS from "exceljs";

/** Khóa so trùng: họ tên bỏ dấu, viết thường, gộp khoảng trắng. */
export const khoaTen = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/\s+/g, " ").trim();
const soDt = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");
type NguoiSo = { hoTen: string; dienThoai: string | null; cccd?: string | null };
/** Cùng một người: trùng CCCD. Khi một bên chưa có CCCD: trùng họ tên, trừ khi cả hai có SĐT khác nhau. */
const trungNguoi = (a: NguoiSo, b: NguoiSo) =>
  a.cccd && b.cccd ? a.cccd === b.cccd
    : khoaTen(a.hoTen) === khoaTen(b.hoTen) && (!soDt(a.dienThoai) || !soDt(b.dienThoai) || soDt(a.dienThoai) === soDt(b.dienThoai));

export const SUA_GV: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
const XEM_GV: VaiTro[] = [...SUA_GV, "BGH", "GVCN"];
const MON = z.string().trim().max(100, "Tên môn quá dài.");
const SDT = z.string().trim().regex(/^$|^[0-9+ .-]{8,15}$/, "Số điện thoại không hợp lệ.");

export type GiaoVien = { id: string; hoTen: string; cccd: string | null; mon: string | null; dienThoai: string | null; dangDung: boolean };

function namHoc(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}
const rongThanhNull = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

export async function danhSachGiaoVien(p: PhienTruong, chiDangDung = false): Promise<GiaoVien[]> {
  batBuocVaiTro(p, ...XEM_GV);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, ho_ten, cccd, mon, dien_thoai, dang_dung FROM giao_vien WHERE nam_hoc_id = $1 ${chiDangDung ? "AND dang_dung" : ""}`, [nh.id]);
    const day = coVaiTro(p, ...SUA_GV, "BGH"); // GVCN không xem CCCD, SĐT của người khác
    return xepTheoTen(r.rows, (x) => x.ho_ten).map((x) => ({
      id: String(x.id), hoTen: x.ho_ten, cccd: day ? x.cccd : null, mon: x.mon, dienThoai: day ? x.dien_thoai : null, dangDung: x.dang_dung,
    }));
  });
}

/** Thêm nhiều giáo viên: mỗi dòng "Họ tên; CCCD; Môn; Số điện thoại" (dấu ; hoặc Tab; môn và SĐT có thể bỏ trống). */
export async function themNhieuGiaoVien(p: PhienTruong, vanBan: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  const dong = vanBan.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!dong.length) throw new LoiNghiepVu("Chưa có giáo viên nào.");
  if (dong.length > 200) throw new LoiNghiepVu("Mỗi lần thêm tối đa 200 giáo viên.");
  const ds = dong.map((d, i) => {
    const [ten, so, mon, sdt] = d.split(/\t|;/).map((s) => s.trim());
    try {
      return { hoTen: kiemTra(HO_TEN, (ten ?? "").replace(/\s+/g, " ")), cccd: canCccd(so), mon: rongThanhNull(kiemTra(MON, mon ?? "")), dienThoai: rongThanhNull(kiemTra(SDT, sdt ?? "")) };
    } catch (e) {
      throw new LoiNghiepVu(`Dòng ${i + 1}: ${(e as Error).message}`);
    }
  });
  return giaoDich(nguCanh(p), async (c) => {
    const co = (await c.query(`SELECT id, ho_ten, dien_thoai, cccd FROM giao_vien WHERE nam_hoc_id = $1`, [nh.id])).rows
      .map((x) => ({ id: String(x.id), hoTen: x.ho_ten as string, dienThoai: x.dien_thoai as string | null, cccd: x.cccd as string | null }));
    const boQua: string[] = [];
    let them = 0;
    for (const g of ds) {
      const x = co.find((x) => trungNguoi(x, g));
      if (x) {
        // Người cũ chưa có CCCD: bổ sung luôn.
        if (!x.cccd) { await c.query(`UPDATE giao_vien SET cccd = $2 WHERE id = $1`, [x.id, g.cccd]); x.cccd = g.cccd; }
        boQua.push(g.hoTen); continue;
      }
      const r = await c.query(
        `INSERT INTO giao_vien (truong_id, nam_hoc_id, ho_ten, cccd, mon, dien_thoai) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [p.truong.id, nh.id, g.hoTen, g.cccd, g.mon, g.dienThoai]);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: g });
      co.push({ id: String(r.rows[0].id), ...g });
      them++;
    }
    return { them, boQua };
  });
}

/** Thêm một giáo viên, nhập đủ: họ tên, CCCD, môn, số điện thoại. */
export async function themGiaoVien(p: PhienTruong, v: { hoTen: string; cccd: string; mon: string; dienThoai: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  const g = {
    hoTen: kiemTra(HO_TEN, v.hoTen.replace(/\s+/g, " ")), cccd: canCccd(v.cccd),
    mon: kiemTra(MON.min(1, "Chưa nhập môn dạy."), v.mon), dienThoai: kiemTra(SDT.min(1, "Chưa nhập số điện thoại."), v.dienThoai),
  };
  return giaoDich(nguCanh(p), async (c) => {
    const x = (await c.query(`SELECT ho_ten FROM giao_vien WHERE nam_hoc_id = $1 AND cccd = $2`, [nh.id, g.cccd])).rows[0];
    if (x) throw new LoiNghiepVu(`CCCD ${g.cccd} đã là của giáo viên ${x.ho_ten}.`);
    const r = await c.query(
      `INSERT INTO giao_vien (truong_id, nam_hoc_id, ho_ten, cccd, mon, dien_thoai) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [p.truong.id, nh.id, g.hoTen, g.cccd, g.mon, g.dienThoai]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: g });
    return g.hoTen;
  });
}

export async function suaGiaoVien(p: PhienTruong, id: string, v: { hoTen: string; cccd: string; mon: string; dienThoai: string; dangDung: boolean }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  kiemTra(ID, id);
  const moi = { hoTen: kiemTra(HO_TEN, v.hoTen), cccd: canCccd(v.cccd), mon: rongThanhNull(kiemTra(MON, v.mon)), dienThoai: rongThanhNull(kiemTra(SDT, v.dienThoai)), dangDung: v.dangDung };
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT ho_ten, cccd, mon, dien_thoai, dang_dung FROM giao_vien WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy giáo viên.");
    const khac = (await c.query(`SELECT ho_ten, dien_thoai, cccd FROM giao_vien WHERE nam_hoc_id = (SELECT nam_hoc_id FROM giao_vien WHERE id = $1) AND id <> $1`, [id])).rows;
    const trung = khac.find((x) => trungNguoi({ hoTen: x.ho_ten, dienThoai: x.dien_thoai, cccd: x.cccd }, moi));
    if (trung) throw new LoiNghiepVu(trung.cccd && trung.cccd === moi.cccd ? `CCCD ${moi.cccd} đã là của giáo viên ${trung.ho_ten}.`
      : `Đã có giáo viên ${trung.ho_ten}${trung.dien_thoai ? ` (${trung.dien_thoai})` : ""} chưa có CCCD. Hãy nhập CCCD cho người đó trước.`);
    await c.query(`UPDATE giao_vien SET ho_ten = $2, cccd = $3, mon = $4, dien_thoai = $5, dang_dung = $6 WHERE id = $1`,
      [id, moi.hoTen, moi.cccd, moi.mon, moi.dienThoai, moi.dangDung]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: id, hanhDong: "SUA", cu, moi });
  });
}

/** Xóa giáo viên nhập nhầm. Đã gắn phân công, chức vụ, nhiệm vụ hoặc tài khoản thì không xóa (chuyển sang Ngừng). */
export async function xoaGiaoVien(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  kiemTra(ID, id);
  return giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT ho_ten, mon, dien_thoai, nguoi_dung_id FROM giao_vien WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy giáo viên.");
    const dem = (await c.query(
      `SELECT (SELECT count(*) FROM phan_cong_gv WHERE giao_vien_id = $1)::int AS pc,
              (SELECT count(*) FROM chuc_vu_doan WHERE giao_vien_id = $1)::int AS cv,
              (SELECT count(*) FROM nhiem_vu_nguoi WHERE giao_vien_id = $1)::int AS nv`, [id])).rows[0];
    const ly = [dem.pc && "phân công lớp", dem.cv && "chức vụ Đoàn", dem.nv && "nhiệm vụ", cu.nguoi_dung_id && "tài khoản"].filter(Boolean);
    if (ly.length) {
      await c.query(`UPDATE giao_vien SET dang_dung = false WHERE id = $1`, [id]);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: id, hanhDong: "SUA", cu, moi: { dangDung: false }, lyDo: "Xóa nhưng còn dữ liệu liên quan" });
      return `${cu.ho_ten} còn ${ly.join(", ")} nên chuyển sang Ngừng (không xóa hẳn).`;
    }
    await c.query(`DELETE FROM giao_vien WHERE id = $1`, [id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: id, hanhDong: "HUY", cu, lyDo: "Xóa giáo viên" });
    return `Đã xóa ${cu.ho_ten}.`;
  });
}

// ---------- Excel: tải danh sách / cập nhật theo file ----------
const COT_GV = ["STT", "Họ và tên", "CCCD", "Môn dạy", "Số điện thoại"] as const;
const chuO = (v: ExcelJS.CellValue): string => {
  if (v == null) return "";
  if (typeof v === "object" && "richText" in v) return v.richText.map((r) => r.text).join("");
  if (typeof v === "object" && "text" in v) return String(v.text);
  if (typeof v === "object" && "result" in v) return String(v.result ?? "");
  return String(v);
};

/** File Excel danh sách giáo viên hiện tại (dùng luôn làm file mẫu: sửa rồi tải lên lại). */
export async function xuatExcelGiaoVien(p: PhienTruong): Promise<ArrayBuffer> {
  const ds = await danhSachGiaoVien(p);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Giáo viên");
  ws.addRow([...COT_GV]);
  const mau = ds.length ? ds.filter((g) => g.dangDung) : [{ hoTen: "Nguyễn Văn An", cccd: "008080001234", mon: "Toán", dienThoai: "0912345678" }, { hoTen: "Trần Thị Bình", cccd: "008180005678", mon: "Ngữ văn", dienThoai: "" }];
  mau.forEach((g, i) => ws.addRow([i + 1, g.hoTen, g.cccd ?? "", g.mon ?? "", g.dienThoai ?? ""]));
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
  [6, 28, 16, 16, 16].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.getColumn(3).numFmt = "@";
  ws.getColumn(5).numFmt = "@";
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/** Cập nhật theo file Excel: trùng người thì cập nhật môn / SĐT, chưa có thì thêm. Có lỗi thì không ghi gì. */
export async function nhapExcelGiaoVien(p: PhienTruong, buf: ArrayBuffer, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  if (buf.byteLength > 4 * 1024 * 1024) throw new LoiNghiepVu("File quá 4 MB.");
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch { throw new LoiNghiepVu("Không đọc được file. Hãy lưu dạng Excel .xlsx."); }
  const ws = wb.worksheets.find((w) => w.rowCount > 0);
  if (!ws) throw new LoiNghiepVu("File không có dữ liệu.");
  const ten: Record<string, "hoTen" | "cccd" | "mon" | "dienThoai"> = {
    "ho va ten": "hoTen", "ho ten": "hoTen", "ten giao vien": "hoTen", "giao vien": "hoTen",
    cccd: "cccd", "so cccd": "cccd", "can cuoc cong dan": "cccd", "cmnd/cccd": "cccd", "ma dinh danh": "cccd",
    "mon day": "mon", mon: "mon", "mon hoc": "mon", "so dien thoai": "dienThoai", "dien thoai": "dienThoai", sdt: "dienThoai",
  };
  let dau = 0;
  const cot: Partial<Record<"hoTen" | "cccd" | "mon" | "dienThoai", number>> = {};
  for (let r = 1; r <= Math.min(10, ws.rowCount) && !dau; r++) {
    const tam: typeof cot = {};
    ws.getRow(r).eachCell((cell, c) => { const k = ten[khoaTen(chuO(cell.value)).replace(/[:*]/g, "").trim()]; if (k && !tam[k]) tam[k] = c; });
    if (tam.hoTen) { dau = r; Object.assign(cot, tam); }
  }
  if (!dau) throw new LoiNghiepVu("Không thấy cột “Họ và tên”. Hãy dùng file tải về từ trang này.");
  const dong: { r: number; hoTen: string; cccd: string; mon: string | null; dienThoai: string | null }[] = [];
  const loi: string[] = [];
  for (let r = dau + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const lay = (k: keyof typeof cot) => (cot[k] ? chuO(row.getCell(cot[k]!).value).replace(/\s+/g, " ").trim() : "");
    const hoTen = lay("hoTen");
    if (!hoTen) continue;
    try {
      dong.push({ r, hoTen: kiemTra(HO_TEN, hoTen), cccd: canCccd(lay("cccd")), mon: rongThanhNull(kiemTra(MON, lay("mon"))), dienThoai: rongThanhNull(kiemTra(SDT, lay("dienThoai"))) });
    } catch (e) { loi.push(`Dòng ${r} (${hoTen}): ${(e as Error).message}`); }
  }
  for (let i = 0; i < dong.length; i++) {
    const j = dong.findIndex((x, k) => k < i && trungNguoi(x, dong[i]));
    if (j >= 0) loi.push(`Dòng ${dong[i].r}: ${dong[i].hoTen} trùng CCCD với dòng ${dong[j].r}.`);
  }
  if (!dong.length && !loi.length) throw new LoiNghiepVu("File không có giáo viên nào.");
  if (dong.length > 500) loi.push("Tối đa 500 giáo viên mỗi lần.");
  if (loi.length) throw new LoiNghiepVu(`Chưa cập nhật gì vì có ${loi.length} lỗi:\n${loi.slice(0, 15).join("\n")}`);
  return giaoDich(nguCanh(p), async (c) => {
    const co = (await c.query(`SELECT id, ho_ten, cccd, mon, dien_thoai, dang_dung FROM giao_vien WHERE nam_hoc_id = $1`, [nh.id])).rows
      .map((x) => ({ id: String(x.id), hoTen: x.ho_ten as string, cccd: x.cccd as string | null, mon: x.mon as string | null, dienThoai: x.dien_thoai as string | null, dangDung: x.dang_dung as boolean }));
    let them = 0, capNhat = 0, giuNguyen = 0;
    for (const d of dong) {
      const x = co.find((g) => trungNguoi(g, d));
      if (x) {
        const moi = { hoTen: d.hoTen, cccd: d.cccd, mon: d.mon ?? x.mon, dienThoai: d.dienThoai ?? x.dienThoai };
        if (moi.hoTen === x.hoTen && moi.cccd === x.cccd && moi.mon === x.mon && moi.dienThoai === x.dienThoai && x.dangDung) { giuNguyen++; continue; }
        await c.query(`UPDATE giao_vien SET ho_ten = $2, cccd = $3, mon = $4, dien_thoai = $5, dang_dung = true WHERE id = $1`, [x.id, moi.hoTen, moi.cccd, moi.mon, moi.dienThoai]);
        Object.assign(x, moi, { dangDung: true });
        capNhat++;
      } else {
        const r = await c.query(`INSERT INTO giao_vien (truong_id, nam_hoc_id, ho_ten, cccd, mon, dien_thoai) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [p.truong.id, nh.id, d.hoTen, d.cccd, d.mon, d.dienThoai]);
        co.push({ id: String(r.rows[0].id), ...d, dangDung: true });
        them++;
      }
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: nh.id, hanhDong: "THEM", lyDo: "Cập nhật từ file Excel", moi: { them, capNhat } });
    return { them, capNhat, giuNguyen };
  });
}

// ---------- Phân công theo lớp ----------
export type PhanCongLop = {
  lopId: string; tenLop: string;
  chuNhiem: { id: string; giaoVienId: string; hoTen: string } | null;
  boMon: { id: string; giaoVienId: string; hoTen: string; mon: string | null }[];
};

export async function phanCongTheoLop(p: PhienTruong): Promise<PhanCongLop[]> {
  batBuocVaiTro(p, ...XEM_GV);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const lop = await c.query(`SELECT id, ten FROM lop WHERE nam_hoc_id = $1 AND dang_dung ORDER BY khoi NULLS LAST, length(ten), ten`, [nh.id]);
    const pc = await c.query(
      `SELECT pc.id, pc.lop_id, pc.giao_vien_id, pc.loai, pc.mon, g.ho_ten
         FROM phan_cong_gv pc JOIN giao_vien g ON g.id = pc.giao_vien_id WHERE pc.nam_hoc_id = $1 ORDER BY pc.mon NULLS LAST, pc.id`, [nh.id]);
    const kq = new Map<string, PhanCongLop>(lop.rows.map((l) => [String(l.id), { lopId: String(l.id), tenLop: l.ten, chuNhiem: null, boMon: [] }]));
    for (const x of pc.rows) {
      const l = kq.get(String(x.lop_id));
      if (!l) continue;
      const m = { id: String(x.id), giaoVienId: String(x.giao_vien_id), hoTen: x.ho_ten as string };
      if (x.loai === "CHU_NHIEM") l.chuNhiem = m;
      else l.boMon.push({ ...m, mon: x.mon });
    }
    return [...kq.values()];
  });
}

async function kiemTraLopGv(c: PoolClient, namHocId: string, lopId: string, gvId: string) {
  const l = (await c.query(`SELECT ten FROM lop WHERE id = $1 AND nam_hoc_id = $2`, [lopId, namHocId])).rows[0];
  if (!l) throw new LoiNghiepVu("Không tìm thấy lớp trong năm học hiện tại.");
  const g = (await c.query(`SELECT ho_ten FROM giao_vien WHERE id = $1 AND nam_hoc_id = $2 AND dang_dung`, [gvId, namHocId])).rows[0];
  if (!g) throw new LoiNghiepVu("Không tìm thấy giáo viên trong năm học hiện tại.");
  return { tenLop: l.ten as string, hoTen: g.ho_ten as string };
}

/** Vai trò GVCN của tài khoản giáo viên luôn theo phân công chủ nhiệm (trang Lớp / Giáo viên). */
export async function dongBoVaiTroGvcn(c: PoolClient, truongId: string, namHocId: string) {
  // Tài khoản GVCN tạo tay (chưa gắn hồ sơ giáo viên): gắn theo họ tên nếu trùng đúng một người.
  const chuaGan = (await c.query(`SELECT id, ho_ten FROM giao_vien WHERE nam_hoc_id = $1 AND nguoi_dung_id IS NULL`, [namHocId])).rows;
  if (chuaGan.length) {
    const tk = (await c.query(
      `SELECT DISTINCT n.id, n.ho_ten FROM nguoi_dung n JOIN vai_tro_nguoi_dung v ON v.nguoi_dung_id = n.id
        WHERE v.vai_tro = 'GVCN' AND v.thu_hoi_luc IS NULL
          AND n.id NOT IN (SELECT nguoi_dung_id FROM giao_vien WHERE nam_hoc_id = $1 AND nguoi_dung_id IS NOT NULL)`, [namHocId])).rows;
    for (const g of chuaGan) {
      const k = khoaTen(g.ho_ten);
      const tkKhop = tk.filter((t) => khoaTen(t.ho_ten) === k), gvKhop = chuaGan.filter((x) => khoaTen(x.ho_ten) === k);
      if (tkKhop.length === 1 && gvKhop.length === 1)
        await c.query(`UPDATE giao_vien SET nguoi_dung_id = $2 WHERE id = $1`, [g.id, tkKhop[0].id]);
    }
  }
  const can = (await c.query(
    `SELECT g.id AS gv, g.nguoi_dung_id AS nd, pc.lop_id FROM phan_cong_gv pc JOIN giao_vien g ON g.id = pc.giao_vien_id
      WHERE pc.loai = 'CHU_NHIEM' AND pc.nam_hoc_id = $1 AND g.nguoi_dung_id IS NOT NULL`, [namHocId])).rows;
  const muon = new Map(can.map((r) => [`${r.nd}:${r.lop_id}`, r]));
  const co = (await c.query(
    `SELECT v.id, v.nguoi_dung_id AS nd, v.lop_id FROM vai_tro_nguoi_dung v
      WHERE v.vai_tro = 'GVCN' AND v.thu_hoi_luc IS NULL
        AND (v.nguoi_dung_id IN (SELECT nguoi_dung_id FROM giao_vien WHERE nam_hoc_id = $1 AND nguoi_dung_id IS NOT NULL)
             OR v.lop_id IN (SELECT pc.lop_id FROM phan_cong_gv pc JOIN giao_vien g ON g.id = pc.giao_vien_id
                              WHERE pc.loai = 'CHU_NHIEM' AND pc.nam_hoc_id = $1 AND g.nguoi_dung_id IS NOT NULL))`, [namHocId])).rows;
  const dangCo = new Set<string>();
  for (const v of co) {
    const k = `${v.nd}:${v.lop_id}`;
    if (muon.has(k)) { dangCo.add(k); continue; }
    await c.query(`UPDATE vai_tro_nguoi_dung SET thu_hoi_luc = now() WHERE id = $1`, [v.id]);
  }
  for (const [k, r] of muon) {
    if (dangCo.has(k)) continue;
    const id = String((await c.query(
      `INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro, lop_id) VALUES ($1,$2,'GVCN',$3) RETURNING id`,
      [truongId, r.nd, r.lop_id])).rows[0].id);
    // Nhiệm vụ GVCN của giáo viên này: chuyển sang lớp mới.
    const nv = (await c.query(`SELECT * FROM nhiem_vu_nguoi WHERE giao_vien_id = $1 AND loai = 'GVCN'`, [r.gv])).rows;
    for (const x of nv) {
      await c.query(
        `INSERT INTO nhiem_vu_nguoi (truong_id, nam_hoc_id, giao_vien_id, loai, lop_id, tu_ngay, den_ngay, ghi_chu, vai_tro_id, tao_vai_tro)
         VALUES ($1,$2,$3,'GVCN',$4,$5,$6,$7,$8,true)`,
        [x.truong_id, x.nam_hoc_id, r.gv, r.lop_id, x.tu_ngay, x.den_ngay, x.ghi_chu, id]);
      await c.query(`DELETE FROM nhiem_vu_nguoi WHERE id = $1`, [x.id]);
    }
  }
}

/** Sửa dữ liệu cũ lệch giữa vai trò GVCN và phân công chủ nhiệm (chạy nền khi quản trị mở trang Lớp). */
export async function dongBoGvcn(p: PhienTruong) {
  if (!coVaiTro(p, ...SUA_GV)) return;
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), (c) => dongBoVaiTroGvcn(c, p.truong.id, nh.id));
}

/** Đặt (hoặc bỏ, khi giaoVienId rỗng) giáo viên chủ nhiệm của lớp. Mỗi lớp một GVCN. */
export async function datChuNhiem(p: PhienTruong, lopId: string, giaoVienId: string | null, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  kiemTra(ID, lopId);
  if (giaoVienId) kiemTra(ID, giaoVienId);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`DELETE FROM phan_cong_gv WHERE lop_id = $1 AND loai = 'CHU_NHIEM' RETURNING giao_vien_id`, [lopId])).rows[0];
    if (giaoVienId) {
      await kiemTraLopGv(c, nh.id, lopId, giaoVienId);
      await c.query(`INSERT INTO phan_cong_gv (truong_id, nam_hoc_id, lop_id, giao_vien_id, loai) VALUES ($1,$2,$3,$4,'CHU_NHIEM')`,
        [p.truong.id, nh.id, lopId, giaoVienId]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_cong_gv", banGhiId: lopId, hanhDong: "SUA",
      cu: { chuNhiem: cu?.giao_vien_id ?? null }, moi: { chuNhiem: giaoVienId } });
    await dongBoVaiTroGvcn(c, p.truong.id, nh.id);
  });
}

export async function themBoMon(p: PhienTruong, v: { lopId: string; giaoVienId: string; mon: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  const lopId = kiemTra(ID, v.lopId), gvId = kiemTra(ID, v.giaoVienId);
  return giaoDich(nguCanh(p), async (c) => {
    const { hoTen } = await kiemTraLopGv(c, nh.id, lopId, gvId);
    let mon = rongThanhNull(kiemTra(MON, v.mon));
    if (!mon) mon = (await c.query(`SELECT mon FROM giao_vien WHERE id = $1`, [gvId])).rows[0]?.mon ?? null;
    try {
      const r = await c.query(
        `INSERT INTO phan_cong_gv (truong_id, nam_hoc_id, lop_id, giao_vien_id, loai, mon) VALUES ($1,$2,$3,$4,'BO_MON',$5) RETURNING id`,
        [p.truong.id, nh.id, lopId, gvId, mon]);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_cong_gv", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: { lopId, gvId, mon } });
      return String(r.rows[0].id);
    } catch (e) {
      if ((e as { constraint?: string }).constraint === "pcgv_bo_mon_uq") throw new LoiNghiepVu(`${hoTen} đã dạy ${mon ?? "lớp"} này.`);
      throw e;
    }
  });
}

export async function xoaBoMon(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`DELETE FROM phan_cong_gv WHERE id = $1 AND loai = 'BO_MON' RETURNING lop_id, giao_vien_id, mon`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy phân công.");
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_cong_gv", banGhiId: id, hanhDong: "HUY", cu });
  });
}
