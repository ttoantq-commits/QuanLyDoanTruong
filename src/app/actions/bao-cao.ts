"use server";
import { revalidatePath } from "next/cache";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as bc from "@/lib/services/bao-cao";
import * as tn from "@/lib/services/tin-nhan";
import { nhacCoDo } from "@/lib/services/tien-do";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");
async function chay(fn: (p: Awaited<ReturnType<typeof batBuocDangNhap>>, ip: string | null) => Promise<string>): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    const thongBao = await fn(p, await layIp());
    revalidatePath("/", "layout");
    return { thongBao, lan: Date.now() };
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}

export const hdLuuNhanXetChung = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await bc.luuNhanXetChung(p, s(f, "tuanId"), {
      noiDung: s(f, "noiDung"), uuDiem: s(f, "uuDiem"), hanChe: s(f, "hanChe"), ...(f.has("chuThich") ? { chuThich: s(f, "chuThich") } : {}),
    }, ip);
    return "Đã lưu nhận xét.";
  });
export const hdTuDienNhanXet = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await bc.tuDienNhanXet(p, s(f, "tuanId"), ip);
    return "Đã tự điền từ số liệu tuần. Xem lại, sửa, bấm Lưu rồi Gửi để GVCN xem.";
  });
export const hdGuiBaoCao = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const gui = s(f, "gui") === "1";
    await bc.guiBaoCao(p, s(f, "tuanId"), gui, ip);
    return gui ? "Đã gửi báo cáo. GVCN đã xem được." : "Đã thu hồi báo cáo.";
  });
export const hdLuuKeHoach = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => { await bc.luuKeHoach(p, s(f, "tuanId"), s(f, "noiDung"), ip, bc.hanGopY(s(f, "hanGio"), s(f, "hanNgay"))); return "Đã lưu kế hoạch tuần."; });
export const hdGopYKeHoach = async (_: KetQua, f: FormData) =>
  chay(async (p) => { await bc.gopYKeHoach(p, s(f, "tuanId"), s(f, "noiDung")); return "Đã gửi góp ý."; });
export const hdGuiPhanHoi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => { await bc.guiPhanHoi(p, { tuanId: s(f, "tuanId"), lopId: s(f, "lopId"), noiDung: s(f, "noiDung") }, ip); return "Đã gửi phản hồi tới Đoàn trường."; });
export const hdTraLoiPhanHoi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => { await bc.traLoiPhanHoi(p, s(f, "id"), { traLoi: s(f, "traLoi"), trangThai: s(f, "trangThai") }, ip); return "Đã trả lời."; });
export const hdGuiTinNhan = async (_: KetQua, f: FormData) =>
  chay(async (p) => {
    const coDoId = s(f, "coDoId");
    const tep: tn.TepMoi[] = [];
    for (const x of f.getAll("tep")) {
      if (typeof x === "string" || !x.size) continue;
      tep.push({ ten: x.name || "tep", loai: x.type || "application/octet-stream", duLieu: Buffer.from(await x.arrayBuffer()) });
    }
    if (coDoId) await tn.guiRieng(p, coDoId, s(f, "noiDung"), tep);
    else await tn.guiNhom(p, s(f, "noiDung"), tep);
    return "Đã gửi.";
  });
export const hdNhacCoDo = async (_: KetQua, f: FormData) =>
  chay(async (p) => `Đã nhắc ${await nhacCoDo(p, { tuanId: s(f, "tuanId"), lopChamIds: s(f, "lopChamIds").split(",").filter(Boolean), noiDung: s(f, "noiDung") })} cờ đỏ qua tin nhắn riêng.`);
export const hdGuiBaoCaoKy = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { guiBaoCaoKy } = await import("@/lib/services/bao-cao-ky");
    const gui = s(f, "gui") === "1";
    await guiBaoCaoKy(p, s(f, "loai") as "TUAN", s(f, "id") || null, gui, ip);
    return gui ? "Đã gửi. GVCN đã xem và in được báo cáo này." : "Đã thu hồi.";
  });
const LOAI_KY = ["DOT", "HK1", "HK2", "NAM"] as const;
export const hdLuuNhanXetKy = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { luuNhanXetKy } = await import("@/lib/services/bao-cao-ky");
    const loai = LOAI_KY.find((x) => x === s(f, "loai")) ?? "NAM";
    await luuNhanXetKy(p, loai, s(f, "id") || null,
      { noiDung: s(f, "noiDung"), uuDiem: s(f, "uuDiem"), hanChe: s(f, "hanChe"), chuThich: s(f, "chuThich") }, ip);
    return "Đã lưu nhận xét.";
  });
export const hdTuDienNhanXetKy = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { tuDienNhanXetKy } = await import("@/lib/services/bao-cao-ky");
    const loai = LOAI_KY.find((x) => x === s(f, "loai")) ?? "NAM";
    await tuDienNhanXetKy(p, loai, s(f, "id") || null, ip);
    return "Đã tự điền theo số liệu các tập thể lớp. Dòng bạn tự nhập được giữ lại; xem lại, sửa rồi bấm Lưu.";
  });
export const hdGuiBaoCaoCoDo = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { guiBaoCaoCoDo } = await import("@/lib/services/bao-cao-co-do");
    const gui = s(f, "gui") === "1";
    await guiBaoCaoCoDo(p, { tuanId: s(f, "tuanId"), lopId: s(f, "lopId"), gui }, ip);
    return gui ? "Đã gửi báo cáo. GVCN lớp đã xem được." : "Đã thu hồi báo cáo.";
  });
export const hdGiaoNhiemVu = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const nv = await import("@/lib/services/nhiem-vu");
    await nv.giaoNhiemVu(p, { noiDung: s(f, "noiDung"), doiTuong: s(f, "doiTuong") as "TAT_CA", nguoiNhanId: s(f, "nguoiNhanId") || undefined, han: s(f, "han") }, ip);
    return "Đã giao nhiệm vụ. Người nhận sẽ thấy ở Tổng quan và chuông thông báo.";
  });
export const hdHuyNhiemVu = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => { const nv = await import("@/lib/services/nhiem-vu"); await nv.huyNhiemVu(p, s(f, "id"), ip); return "Đã hủy nhiệm vụ."; });
export const hdXongNhiemVu = async (_: KetQua, f: FormData) =>
  chay(async (p) => { const nv = await import("@/lib/services/nhiem-vu"); await nv.danhDauXong(p, s(f, "id"), s(f, "xong") === "1"); return s(f, "xong") === "1" ? "Đã đánh dấu xong." : "Đã bỏ đánh dấu."; });
export const hdGopYBarem = async (_: KetQua, f: FormData) =>
  chay(async (p) => {
    await tn.gopYBarem(p, s(f, "tieuChi") || null, s(f, "noiDung"));
    return "Đã gửi góp ý tới Đoàn trường. Câu trả lời sẽ hiện trong Tin nhắn › Riêng.";
  });

// ---------- Mẫu báo cáo tuần (học từ file Word) ----------
export const hdNhapMauWord = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { nhapMauTuWord } = await import("@/lib/services/mau-bao-cao");
    const ds = f.getAll("tep").filter((x): x is File => x instanceof File && x.size > 0);
    const r = await nhapMauTuWord(p, await Promise.all(ds.map(async (x) => ({ ten: x.name, buf: await x.arrayBuffer() }))), ip);
    return `Đã đọc ${ds.length} file, nhận ra ${r.soTruong}/${r.tongTruong} dòng mẫu. Kiểm tra, sửa các dòng bên dưới rồi bấm Lưu mẫu. Lần Tự điền tới sẽ viết theo mẫu này.`;
  });
export const hdLuuMau = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { luuMauBaoCao } = await import("@/lib/services/mau-bao-cao");
    await luuMauBaoCao(p, Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)])), ip);
    return "Đã lưu mẫu báo cáo. Bấm Tự điền để viết lại báo cáo theo mẫu.";
  });
export const hdBoMau = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    void f;
    const { boMauBaoCao } = await import("@/lib/services/mau-bao-cao");
    await boMauBaoCao(p, ip);
    return "Đã bỏ mẫu, Tự điền quay về cách viết mặc định.";
  });
