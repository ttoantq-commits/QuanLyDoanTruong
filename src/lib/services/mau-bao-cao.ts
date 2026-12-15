// Mẫu câu chữ của báo cáo tuần, học từ báo cáo tuần cũ (file Word .docx) của trường.
// Tự điền viết theo mẫu: câu mở đầu nhận xét chung, câu kết, dòng tiêu đề lớp, nhãn Nền nếp / Học tập, dòng ba tập thể dẫn đầu / xếp cuối.
// Dựa trên quy tắc (không dùng AI): đọc chữ trong file, tìm các dòng có dạng quen thuộc, thay số liệu bằng ô {…}.
import JSZip from "jszip";
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { QUAN_TRI_BAO_CAO } from "@/lib/services/bao-cao";

export type MauBaoCao = {
  moDau: string; ketLuan: string; dongLop: string;
  nhanNenNepTot: string; nhanHocTapTot: string; nhanNenNep: string; nhanHocTap: string;
  dongDauBang: string; dongCuoiBang: string;
};

export const MAU_MAC_DINH: MauBaoCao = {
  moDau: "Trong {tuan} (từ ngày {tu_ngay} đến ngày {den_ngay}), đội cờ đỏ đã theo dõi, chấm điểm thi đua {so_lop_cham}/{tong_lop} lớp; điểm trung bình toàn trường đạt {diem_tb} điểm.",
  ketLuan: "",
  dongLop: "- Lớp {lop} (xếp thứ {hang}):",
  nhanNenNepTot: "+ Nền nếp, việc tốt:",
  nhanHocTapTot: "+ Học tập:",
  nhanNenNep: "+ Nền nếp:",
  nhanHocTap: "+ Học tập:",
  dongDauBang: "- Ba tập thể dẫn đầu: {ds}.",
  dongCuoiBang: "- Ba tập thể xếp cuối: {ds}.",
};

export const NHAN_TRUONG_MAU: Record<keyof MauBaoCao, { nhan: string; goiY: string }> = {
  moDau: { nhan: "Câu mở đầu nhận xét chung", goiY: "{tuan} {tu_ngay} {den_ngay} {so_lop_cham} {tong_lop} {diem_tb}" },
  ketLuan: { nhan: "Câu kết nhận xét chung (có thể để trống)", goiY: "{tuan}" },
  dongLop: { nhan: "Dòng tiêu đề từng lớp", goiY: "{lop} {hang} (nhất, 2, 3…) {hang_so} {diem}" },
  nhanNenNepTot: { nhan: "Nhãn việc tốt về nền nếp (phần Ưu điểm)", goiY: "" },
  nhanHocTapTot: { nhan: "Nhãn học tập tốt (phần Ưu điểm)", goiY: "" },
  nhanNenNep: { nhan: "Nhãn vi phạm nền nếp (phần Hạn chế)", goiY: "" },
  nhanHocTap: { nhan: "Nhãn học tập chưa tốt (phần Hạn chế)", goiY: "" },
  dongDauBang: { nhan: "Dòng ba tập thể dẫn đầu", goiY: "{ds} = 10A2 (111 điểm), …" },
  dongCuoiBang: { nhan: "Dòng ba tập thể xếp cuối", goiY: "{ds}" },
};

const TRUONG = Object.keys(MAU_MAC_DINH) as (keyof MauBaoCao)[];

/** Thay {ten} bằng giá trị; ô không có giá trị thì để trống. */
export function dien(mau: string, gt: Record<string, string | number | null | undefined>): string {
  return mau.replace(/\{([a-z_]+)\}/g, (_, k) => (gt[k] == null ? "" : String(gt[k])));
}

// ================= Đọc file Word =================

const giaiMa = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Các đoạn văn (dòng) trong file .docx. */
export async function docDocx(buf: ArrayBuffer | Uint8Array): Promise<string[]> {
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(buf); } catch { throw new LoiNghiepVu("Không đọc được file. Hãy chọn file Word dạng .docx (Word 2007 trở lên)."); }
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new LoiNghiepVu("File không phải tài liệu Word .docx.");
  const doan: string[] = [];
  for (const p of xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
    const chu = (p.match(/<w:t(?: [^>]*)?>[\s\S]*?<\/w:t>|<w:tab\/>|<w:br\/>/g) ?? [])
      .map((t) => (t === "<w:tab/>" ? "\t" : t === "<w:br/>" ? "\n" : giaiMa(t.replace(/<[^>]+>/g, "")))).join("");
    for (const d of chu.split("\n")) doan.push(d.replace(/\s+/g, " ").trim());
  }
  return doan.filter(Boolean);
}

const TEN_LOP = /\b(\d{1,2}\s?[A-ZĐ]\d{0,2})\b/;
const NGAY = /\b\d{1,2}\/\d{1,2}\/\d{4}\b/g;

/** Đoán mẫu từ các dòng của một (hoặc nhiều) báo cáo tuần cũ. Trường nào không đoán được thì giữ mặc định. */
export function doanMau(dong: string[]): { mau: MauBaoCao; tim: (keyof MauBaoCao)[] } {
  const mau: MauBaoCao = { ...MAU_MAC_DINH };
  const tim = new Set<keyof MauBaoCao>();
  const vt = (re: RegExp, tu = 0) => { for (let i = tu; i < dong.length; i++) if (re.test(dong[i])) return i; return -1; };

  // Nhận xét chung: các dòng sau tiêu đề "I." đến "II."
  const i1 = vt(/^I\s*[.\-:)]\s*\S/i), i2 = vt(/^II\s*[.\-:)]\s*\S/i, Math.max(0, i1 + 1));
  if (i1 >= 0) {
    const khoi = dong.slice(i1 + 1, i2 > i1 ? i2 : i1 + 4).join(" ");
    const cau = khoi.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? (khoi ? [khoi] : []);
    if (cau[0]) {
      let ngay = 0;
      mau.moDau = cau[0]
        .replace(/\b(tuần|Tuần|TUẦN)\s+(\d{1,2})\b/, "{tuan}")
        .replace(NGAY, () => (ngay++ === 0 ? "{tu_ngay}" : "{den_ngay}"))
        .replace(/\b\d{1,3}\s*\/\s*\d{1,3}\s*(lớp|chi đoàn)/, "{so_lop_cham}/{tong_lop} $1")
        .replace(/\b\d{1,3}[,.]\d{1,2}\s*điểm/, "{diem_tb} điểm");
      tim.add("moDau");
    }
    const cuoi = cau[cau.length - 1];
    if (cau.length > 1 && cuoi && !TEN_LOP.test(cuoi) && !/xếp thứ|hạng/i.test(cuoi)) {
      mau.ketLuan = cuoi.replace(/\b(tuần|Tuần)\s+(\d{1,2})\b/, "{tuan}");
      tim.add("ketLuan");
    }
  }

  // Dòng tiêu đề lớp: "- Lớp 10A2 (xếp thứ nhất):", "* Chi đoàn 10A2 – 95 điểm, hạng 1:"
  const reLop = /^([-–•*+]?\s*)(Lớp|lớp|Chi đoàn|chi đoàn|Tập thể lớp|Tập thể)\s+(\d{1,2}\s?[A-ZĐ]\d{0,2})\b(.*?):\s*$/;
  const dLop = dong.find((d) => reLop.test(d));
  if (dLop) {
    const m = dLop.match(reLop)!;
    const duoi = m[4]
      .replace(/thứ\s+(nhất|nhì|ba|tư|năm|\d+)/i, "thứ {hang}")
      .replace(/hạng\s+\d+/i, "hạng {hang_so}")
      .replace(/\d+(?:[,.]\d+)?\s*điểm/i, "{diem} điểm");
    mau.dongLop = `${m[1].trim() ? `${m[1].trim()} ` : ""}${m[2]} {lop}${duoi}:`;
    tim.add("dongLop");
  }

  // Nhãn trong phần Ưu điểm / Hạn chế: "+ Nền nếp:", "+ Học tập:"
  const iUu = vt(/^(1\s*[.)]\s*)?Ưu điểm/i), iHan = vt(/^(2\s*[.)]\s*)?(Hạn chế|Tồn tại|Khuyết điểm)/i, Math.max(0, iUu + 1));
  const nhan = (tu: number, den: number) => {
    const ds = dong.slice(Math.max(0, tu), den > tu ? den : undefined)
      .map((d) => d.match(/^([+\-–•*]\s*[^:]{2,40}?):/)?.[1].replace(/\s+/g, " ").trim())
      .filter((x): x is string => !!x && !reLop.test(`${x}:`) && !/dẫn đầu|xếp cuối|cao nhất|thấp nhất/i.test(x));
    return { nn: ds.find((x) => /nền nếp|việc tốt|nề nếp|kỷ luật/i.test(x)), ht: ds.find((x) => /học tập/i.test(x)) };
  };
  if (iUu >= 0) {
    const a = nhan(iUu, iHan);
    if (a.nn) { mau.nhanNenNepTot = `${a.nn}:`; tim.add("nhanNenNepTot"); }
    if (a.ht) { mau.nhanHocTapTot = `${a.ht}:`; tim.add("nhanHocTapTot"); }
  }
  if (iHan >= 0) {
    const iSau = vt(/^III\s*[.\-:)]/i, iHan + 1);
    const b = nhan(iHan, iSau);
    if (b.nn) { mau.nhanNenNep = `${b.nn}:`; tim.add("nhanNenNep"); }
    if (b.ht) { mau.nhanHocTap = `${b.ht}:`; tim.add("nhanHocTap"); }
  }

  // Ba tập thể dẫn đầu / xếp cuối: phần trước dấu ":" giữ nguyên, danh sách lớp thay bằng {ds}.
  const dauBang = dong.find((d) => /(dẫn đầu|cao nhất|xếp đầu|tiêu biểu)/i.test(d) && TEN_LOP.test(d) && d.includes(":"));
  if (dauBang) { mau.dongDauBang = `${dauBang.slice(0, dauBang.indexOf(":") + 1)} {ds}.`; tim.add("dongDauBang"); }
  const cuoiBang = dong.find((d) => /(xếp cuối|thấp nhất|cần cố gắng)/i.test(d) && TEN_LOP.test(d) && d.includes(":"));
  if (cuoiBang) { mau.dongCuoiBang = `${cuoiBang.slice(0, cuoiBang.indexOf(":") + 1)} {ds}.`; tim.add("dongCuoiBang"); }
  return { mau, tim: [...tim] };
}

// ================= Lưu / đọc mẫu của trường =================

const CHUOI = z.string().trim().max(500, "Mỗi dòng mẫu tối đa 500 ký tự.");
const SCHEMA = z.object(Object.fromEntries(TRUONG.map((k) => [k, k === "ketLuan" ? CHUOI : CHUOI.min(1, "Không để trống dòng mẫu.")]))) as unknown as z.ZodType<MauBaoCao>;

export type MauDaLuu = { mau: MauBaoCao; tenTep: string | null; nguon: string | null; suaLuc: string | null; daCo: boolean };

export async function docMauBaoCao(p: PhienTruong): Promise<MauDaLuu> {
  return giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(`SELECT noi_dung, ten_tep, nguon, sua_luc FROM mau_bao_cao WHERE truong_id = $1`, [p.truong.id])).rows[0];
    return r
      ? { mau: { ...MAU_MAC_DINH, ...r.noi_dung }, tenTep: r.ten_tep, nguon: r.nguon, suaLuc: new Date(r.sua_luc).toISOString(), daCo: true }
      : { mau: MAU_MAC_DINH, tenTep: null, nguon: null, suaLuc: null, daCo: false };
  });
}

async function ghiMau(p: PhienTruong, mau: MauBaoCao, tenTep: string | null, nguon: string | null, ip?: string | null, giuNguon = false) {
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  await giaoDich(nguCanh(p), async (c) => {
    await c.query(
      `INSERT INTO mau_bao_cao (truong_id, noi_dung, ten_tep, nguon, nguoi_sua_id) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (truong_id) DO UPDATE SET noi_dung = EXCLUDED.noi_dung,
         ten_tep = CASE WHEN $6 THEN mau_bao_cao.ten_tep ELSE EXCLUDED.ten_tep END,
         nguon = CASE WHEN $6 THEN mau_bao_cao.nguon ELSE EXCLUDED.nguon END,
         nguoi_sua_id = EXCLUDED.nguoi_sua_id, sua_luc = now()`,
      [p.truong.id, JSON.stringify(mau), tenTep, nguon, p.nguoiDung.id, giuNguon]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "mau_bao_cao", hanhDong: "SUA", moi: { tenTep: giuNguon ? undefined : tenTep } });
  });
}

/** Nhập một hoặc nhiều báo cáo tuần cũ (.docx): đoán mẫu và lưu (người dùng xem lại, sửa sau). */
export async function nhapMauTuWord(p: PhienTruong, tep: { ten: string; buf: ArrayBuffer }[], ip?: string | null) {
  batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  if (!tep.length) throw new LoiNghiepVu("Hãy chọn ít nhất một file báo cáo tuần (.docx).");
  if (tep.length > 5) throw new LoiNghiepVu("Chọn tối đa 5 file.");
  const ketQua: MauBaoCao = { ...MAU_MAC_DINH };
  const daTim = new Set<keyof MauBaoCao>();
  const nguon: string[] = [];
  for (const t of tep) {
    if (t.buf.byteLength > 4 * 1024 * 1024) throw new LoiNghiepVu(`File ${t.ten} quá lớn (tối đa 4 MB).`);
    const dong = await docDocx(t.buf);
    nguon.push(`=== ${t.ten} ===`, ...dong);
    const { mau, tim } = doanMau(dong);
    for (const k of tim) if (!daTim.has(k)) { ketQua[k] = mau[k]; daTim.add(k); }
  }
  await ghiMau(p, ketQua, tep.map((t) => t.ten).join(", ").slice(0, 300), nguon.join("\n").slice(0, 60000), ip);
  return { soTruong: daTim.size, tongTruong: TRUONG.length };
}

export async function luuMauBaoCao(p: PhienTruong, v: Record<string, string>, ip?: string | null) {
  const mau = kiemTra(SCHEMA, Object.fromEntries(TRUONG.map((k) => [k, v[k] ?? ""])));
  await ghiMau(p, mau, null, null, ip, true);
}

export async function boMauBaoCao(p: PhienTruong, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...QUAN_TRI_BAO_CAO);
  await giaoDich(nguCanh(p), async (c) => {
    await c.query(`DELETE FROM mau_bao_cao WHERE truong_id = $1`, [p.truong.id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "mau_bao_cao", hanhDong: "HUY" });
  });
}
