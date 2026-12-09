// Tin nhắn trong trường: nhóm chung của đội cờ đỏ (cờ đỏ + quản trị) và chat riêng giữa từng cờ đỏ với quản trị.
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { coVaiTro, nguCanh } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";

export const QUAN_TRI_CHAT: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
export type TinNhan = { id: string; nguoiGuiId: string; nguoiGui: string; laQuanTri: boolean; noiDung: string; guiLuc: string };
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
    return r.rows.reverse().map((x) => ({
      id: String(x.id), nguoiGuiId: String(x.nguoi_gui_id), nguoiGui: x.ho_ten, laQuanTri: x.qt, noiDung: x.noi_dung,
      guiLuc: new Date(x.gui_luc).toISOString(),
    }));
  });
}

export async function docNhom(p: PhienTruong) {
  quyen(p);
  return doc(p, "NHOM_CO_DO", null);
}

export async function guiNhom(p: PhienTruong, noiDung: string) {
  quyen(p);
  const nd = kiemTra(NOI_DUNG, noiDung);
  await giaoDich(nguCanh(p), (c) =>
    c.query(`INSERT INTO tin_nhan (truong_id, kenh, nguoi_gui_id, noi_dung) VALUES ($1,'NHOM_CO_DO',$2,$3)`, [p.truong.id, p.nguoiDung.id, nd]));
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

export async function guiRieng(p: PhienTruong, coDoId: string, noiDung: string) {
  chuDeDuocPhep(p, coDoId);
  const nd = kiemTra(NOI_DUNG, noiDung);
  await giaoDich(nguCanh(p), async (c) => {
    const la = (await c.query(
      `SELECT 1 FROM vai_tro_nguoi_dung WHERE nguoi_dung_id = $1 AND vai_tro = 'CO_DO' AND thu_hoi_luc IS NULL`, [coDoId])).rowCount;
    if (!la) throw new LoiNghiepVu("Người này không phải cờ đỏ.");
    await c.query(`INSERT INTO tin_nhan (truong_id, kenh, chu_de_id, nguoi_gui_id, noi_dung) VALUES ($1,'RIENG',$2,$3,$4)`,
      [p.truong.id, coDoId, p.nguoiDung.id, nd]);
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
