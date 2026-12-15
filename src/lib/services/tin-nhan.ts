// Tin nhắn trong trường: nhóm chung của đội cờ đỏ (cờ đỏ + quản trị) và chat riêng giữa từng cờ đỏ với quản trị.
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { coVaiTro, nguCanh } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";

export const QUAN_TRI_CHAT: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
export type TepDinhKem = { id: string; ten: string; loai: string; kichThuoc: number };
export type TinNhan = { id: string; nguoiGuiId: string; nguoiGui: string; laQuanTri: boolean; noiDung: string; guiLuc: string; tep: TepDinhKem[] };
/** Tệp gửi kèm (đã đọc từ form). */
export type TepMoi = { ten: string; loai: string; duLieu: Buffer };
export const TEP_TOI_DA = 3 * 1024 * 1024;
const LOAI_CHO_PHEP = /^(image\/(jpeg|png|webp|gif)|application\/pdf|application\/(msword|vnd\.openxmlformats-officedocument\..+|vnd\.ms-excel|vnd\.ms-powerpoint|zip|x-zip-compressed)|text\/plain)$/;

/** Kiểm tra nội dung thật của tệp (chữ ký đầu tệp) khớp loại khai báo — chặn tệp giả dạng ảnh/PDF/Office. */
export function noiDungKhopLoai(loai: string, b: Buffer): boolean {
  const dau = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (loai === "image/jpeg") return dau(0xff, 0xd8, 0xff);
  if (loai === "image/png") return dau(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (loai === "image/gif") return b.subarray(0, 6).toString("latin1") === "GIF87a" || b.subarray(0, 6).toString("latin1") === "GIF89a";
  if (loai === "image/webp") return b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP";
  if (loai === "application/pdf") return b.subarray(0, 5).toString("latin1") === "%PDF-";
  // docx/xlsx/pptx và zip: định dạng ZIP
  if (/^application\/(vnd\.openxmlformats-officedocument\..+|zip|x-zip-compressed)$/.test(loai)) return dau(0x50, 0x4b, 0x03, 0x04) || dau(0x50, 0x4b, 0x05, 0x06);
  // doc/xls/ppt đời cũ: OLE2
  if (/^application\/(msword|vnd\.ms-excel|vnd\.ms-powerpoint)$/.test(loai)) return dau(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
  if (loai === "text/plain") return !b.subarray(0, 4096).includes(0); // văn bản: không có byte 0
  return false;
}

function kiemTraTep(ds: TepMoi[]) {
  if (ds.length > 5) throw new LoiNghiepVu("Mỗi tin nhắn gửi tối đa 5 tệp.");
  for (const t of ds) {
    if (!t.duLieu.length) throw new LoiNghiepVu(`Tệp "${t.ten}" rỗng.`);
    if (t.duLieu.length > TEP_TOI_DA) throw new LoiNghiepVu(`Tệp "${t.ten}" quá lớn (tối đa 3 MB).`);
    if (!LOAI_CHO_PHEP.test(t.loai)) throw new LoiNghiepVu(`Không gửi được loại tệp của "${t.ten}". Chỉ nhận ảnh, PDF, Word, Excel, PowerPoint, ZIP, TXT.`);
    if (!noiDungKhopLoai(t.loai, t.duLieu)) throw new LoiNghiepVu(`Tệp "${t.ten}" có nội dung không đúng với loại tệp (có thể bị đổi đuôi). Không gửi được.`);
  }
}
const noiDungHoacTep = (noiDung: string, tep: TepMoi[]) =>
  !noiDung.trim() && tep.length ? `Tệp đính kèm: ${tep.map((t) => t.ten).join(", ")}`.slice(0, 2000) : noiDung;

async function luuTep(c: import("pg").PoolClient, truongId: string, tinNhanId: string, tep: TepMoi[]) {
  for (const t of tep) {
    await c.query(`INSERT INTO tep_tin_nhan (truong_id, tin_nhan_id, ten, loai, kich_thuoc, du_lieu) VALUES ($1,$2,$3,$4,$5,$6)`,
      [truongId, tinNhanId, t.ten.slice(0, 200), t.loai, t.duLieu.length, t.duLieu]);
  }
}
export type HoiThoai = { coDoId: string; hoTen: string; tenDangNhap: string; cuoi: string | null; cuoiLuc: string | null };

const NOI_DUNG = z.string().trim().min(1, "Chưa nhập nội dung.").max(2000, "Tin nhắn quá dài (tối đa 2000 ký tự).");

function quyen(p: PhienTruong) {
  const qt = coVaiTro(p, ...QUAN_TRI_CHAT);
  const cd = coVaiTro(p, "CO_DO");
  if (!qt && !cd) throw new KhongCoQuyen("Chỉ đội cờ đỏ và quản trị dùng được tin nhắn.");
  if (p.nguoiDung.phaiDoiMk) throw new KhongCoQuyen("Bạn cần đổi mật khẩu trước khi sử dụng.");
  return { qt, cd };
}

async function doc(p: PhienTruong, kenh: "NHOM_CO_DO" | "RIENG", chuDe: string | null): Promise<TinNhan[]> {
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT t.id, t.nguoi_gui_id, n.ho_ten, t.noi_dung, t.gui_luc,
              EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = t.nguoi_gui_id AND v.thu_hoi_luc IS NULL
                       AND v.vai_tro IN ('PHU_TRACH','DOAN_TRUONG','QUAN_TRI_TRUONG')) AS qt
         FROM tin_nhan t JOIN nguoi_dung n ON n.id = t.nguoi_gui_id
        WHERE t.kenh = $1 AND t.chu_de_id IS NOT DISTINCT FROM $2::bigint
        ORDER BY t.id DESC LIMIT 200`, [kenh, chuDe]);
    const ids = r.rows.map((x) => String(x.id));
    const tep = ids.length ? (await c.query(
      `SELECT id, tin_nhan_id, ten, loai, kich_thuoc FROM tep_tin_nhan WHERE tin_nhan_id = ANY($1::bigint[]) ORDER BY id`, [ids])).rows : [];
    return r.rows.reverse().map((x) => ({
      id: String(x.id), nguoiGuiId: String(x.nguoi_gui_id), nguoiGui: x.ho_ten, laQuanTri: x.qt, noiDung: x.noi_dung,
      guiLuc: new Date(x.gui_luc).toISOString(),
      tep: tep.filter((t) => String(t.tin_nhan_id) === String(x.id)).map((t) => ({ id: String(t.id), ten: t.ten, loai: t.loai, kichThuoc: t.kich_thuoc })),
    }));
  });
}

export async function docNhom(p: PhienTruong) {
  quyen(p);
  return doc(p, "NHOM_CO_DO", null);
}

export async function guiNhom(p: PhienTruong, noiDung: string, tep: TepMoi[] = []) {
  quyen(p);
  kiemTraTep(tep);
  const nd = kiemTra(NOI_DUNG, noiDungHoacTep(noiDung, tep));
  await giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(`INSERT INTO tin_nhan (truong_id, kenh, nguoi_gui_id, noi_dung) VALUES ($1,'NHOM_CO_DO',$2,$3) RETURNING id`, [p.truong.id, p.nguoiDung.id, nd]);
    await luuTep(c, p.truong.id, String(r.rows[0].id), tep);
  });
}

/** Cờ đỏ chỉ được vào hội thoại riêng của chính mình; quản trị vào được mọi hội thoại. */
function chuDeDuocPhep(p: PhienTruong, coDoId: string) {
  const { qt } = quyen(p);
  kiemTra(ID, coDoId);
  if (!qt && coDoId !== p.nguoiDung.id) throw new KhongCoQuyen("Bạn chỉ xem được tin nhắn riêng của mình.");
}

export async function docRieng(p: PhienTruong, coDoId: string) {
  chuDeDuocPhep(p, coDoId);
  return doc(p, "RIENG", coDoId);
}

export async function guiRieng(p: PhienTruong, coDoId: string, noiDung: string, tep: TepMoi[] = []) {
  chuDeDuocPhep(p, coDoId);
  kiemTraTep(tep);
  const nd = kiemTra(NOI_DUNG, noiDungHoacTep(noiDung, tep));
  await giaoDich(nguCanh(p), async (c) => {
    const la = (await c.query(
      `SELECT 1 FROM vai_tro_nguoi_dung WHERE nguoi_dung_id = $1 AND vai_tro = 'CO_DO' AND thu_hoi_luc IS NULL`, [coDoId])).rowCount;
    if (!la) throw new LoiNghiepVu("Người này không phải cờ đỏ.");
    const r = await c.query(`INSERT INTO tin_nhan (truong_id, kenh, chu_de_id, nguoi_gui_id, noi_dung) VALUES ($1,'RIENG',$2,$3,$4) RETURNING id`,
      [p.truong.id, coDoId, p.nguoiDung.id, nd]);
    await luuTep(c, p.truong.id, String(r.rows[0].id), tep);
  });
}

/** Id tin mới nhất của một kênh (để khung chat chỉ tải lại khi có tin mới). */
export async function tinCuoi(p: PhienTruong, coDoId: string | null): Promise<string | null> {
  if (coDoId) chuDeDuocPhep(p, coDoId); else quyen(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(`SELECT max(id) AS id FROM tin_nhan WHERE kenh = $1 AND chu_de_id IS NOT DISTINCT FROM $2::bigint`,
      [coDoId ? "RIENG" : "NHOM_CO_DO", coDoId]);
    return r.rows[0]?.id == null ? null : String(r.rows[0].id);
  });
}

/** Danh sách hội thoại riêng (quản trị: mọi cờ đỏ; cờ đỏ: chỉ của mình). Có tin mới nhất lên đầu. */
export async function dsHoiThoai(p: PhienTruong): Promise<HoiThoai[]> {
  const { qt } = quyen(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT n.id, n.ho_ten, n.ten_dang_nhap, m.noi_dung, m.gui_luc
         FROM nguoi_dung n
         LEFT JOIN LATERAL (SELECT noi_dung, gui_luc FROM tin_nhan WHERE kenh = 'RIENG' AND chu_de_id = n.id ORDER BY id DESC LIMIT 1) m ON true
        WHERE n.kich_hoat AND EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = n.id AND v.vai_tro = 'CO_DO' AND v.thu_hoi_luc IS NULL)
          ${qt ? "" : "AND n.id = $1"}
        ORDER BY m.gui_luc DESC NULLS LAST, n.ho_ten`, qt ? [] : [p.nguoiDung.id]);
    return r.rows.map((x) => ({
      coDoId: String(x.id), hoTen: x.ho_ten, tenDangNhap: x.ten_dang_nhap, cuoi: x.noi_dung,
      cuoiLuc: x.gui_luc ? new Date(x.gui_luc).toISOString() : null,
    }));
  });
}

/** Đọc một tệp đính kèm, kiểm tra người xem có quyền vào hội thoại chứa nó. */
export async function docTep(p: PhienTruong, id: string): Promise<{ ten: string; loai: string; duLieu: Buffer }> {
  const { qt } = quyen(p);
  kiemTra(ID, id);
  return giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(
      `SELECT f.ten, f.loai, f.du_lieu, t.kenh, t.chu_de_id FROM tep_tin_nhan f JOIN tin_nhan t ON t.id = f.tin_nhan_id WHERE f.id = $1`, [id])).rows[0];
    if (!r) throw new LoiNghiepVu("Không tìm thấy tệp.");
    if (r.kenh === "RIENG" && !qt && String(r.chu_de_id) !== p.nguoiDung.id) throw new KhongCoQuyen("Bạn không xem được tệp này.");
    return { ten: r.ten, loai: r.loai, duLieu: r.du_lieu };
  });
}

/** Cờ đỏ góp ý về barem chấm: gửi vào tin nhắn riêng của chính cờ đỏ đó với quản trị (Phụ trách / Đoàn trường / Quản trị trường). */
export async function gopYBarem(p: PhienTruong, tieuChi: string | null, noiDung: string) {
  const nd = noiDung.trim();
  if (nd.length < 3) throw new LoiNghiepVu("Hãy viết nội dung góp ý.");
  await guiRieng(p, p.nguoiDung.id, `[Góp ý barem${tieuChi ? ` – ${tieuChi}` : ""}]\n${nd}`);
}
