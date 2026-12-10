"use server";
import { revalidatePath } from "next/cache";
import { LoiNghiepVu, thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as cd from "@/lib/services/cham-diem";
import * as ct from "@/lib/services/chot-tuan";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

async function chay(fn: (p: Awaited<ReturnType<typeof batBuocDangNhap>>, ip: string | null) => Promise<string>): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    const thongBao = await fn(p, await layIp());
    revalidatePath("/", "layout");
    return { thongBao, lan: Date.now() };
  } catch (e) {
    if (e instanceof cd.CanXacNhan) return { canXacNhan: e.message, lan: Date.now() };
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}

export const hdSinhPhanCong = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const pv = (["TUAN", "HK1", "HK2", "NAM"] as const).find((x) => x === s(f, "phamVi")) ?? "TUAN";
    const kq = await cd.sinhPhanCongTheoPhamVi(p, pv, s(f, "tuanId"), ip);
    return pv === "TUAN" ? `Đã phân công xoay vòng ${kq.soLop} lớp.` : `Đã phân công xoay vòng ${kq.soLop} lớp cho ${kq.soTuan} tuần.`;
  });
export const hdKhoaPhanCong = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const pv = (["TUAN", "HK1", "HK2", "NAM"] as const).find((x) => x === s(f, "phamVi")) ?? "TUAN";
    const khoa = s(f, "khoa") === "1";
    const n = await cd.khoaPhanCong(p, { phamVi: pv, tuanId: s(f, "tuanId"), khoa }, ip);
    return `${khoa ? "Đã khóa" : "Đã mở khóa"} phân công ${n} tuần.`;
  });
export const hdDoiPhanCong = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await cd.doiPhanCong(p, { tuanId: s(f, "tuanId"), lopBiChamId: s(f, "lopBiChamId"), lopChamId: s(f, "lopChamId"), lyDo: s(f, "lyDo") }, ip);
    return "Đã đổi phân công.";
  });
export const hdLuuDiem = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const chiTiet = [...f.keys()].filter((k) => k.startsWith("sl_")).map((k) => ({ tieuChiId: k.slice(3), soLan: s(f, k) }));
    const d = await cd.luuDiem(p, {
      tuanId: s(f, "tuanId"), lopId: s(f, "lopId"), tinhTrang: s(f, "tinhTrang"), diem: s(f, "diem"), chiTiet,
      lyDo: s(f, "lyDo"), uuDiem: s(f, "uuDiem"), hanChe: s(f, "hanChe"), xacNhanNgoaiNguong: s(f, "xacNhan") === "1",
    }, ip);
    return d === null ? "Đã lưu: không chấm." : `Đã lưu ${d.replace(".", ",")} điểm.`;
  });
export const hdXoaDiem = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await cd.xoaDiem(p, { tuanId: s(f, "tuanId"), lopId: s(f, "lopId") }, ip);
    return "Đã xóa điểm, lớp trở về “chưa nhập”.";
  });
export const hdLuuDiemGoc = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await cd.luuDiemGoc(p, s(f, "diemGoc"), ip);
    return "Đã lưu điểm gốc.";
  });
export const hdLuuCoDoGapDoi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const bat = s(f, "bat") === "1";
    await cd.luuCoDoGapDoi(p, bat, ip);
    return bat ? "Đã BẬT: cờ đỏ vi phạm bị trừ điểm gấp đôi." : "Đã TẮT: cờ đỏ vi phạm bị trừ như học sinh bình thường.";
  });
export const hdGhiNhan = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const hs = f.getAll("hocSinhId").map(String).filter(Boolean);
    const d = await cd.ghiNhan(p, { tuanId: s(f, "tuanId"), lopId: s(f, "lopId"), hocSinhId: hs, tieuChiId: s(f, "tieuChiId"), ngay: s(f, "ngay"), ghiChu: s(f, "ghiChu") }, ip);
    return `Đã ghi nhận${hs.length > 1 ? ` cho ${hs.length} học sinh` : ""}. Điểm lớp: ${d.replace(".", ",")}.`;
  });
export const hdHuyGhiNhan = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const d = await cd.huyGhiNhan(p, s(f, "id"), ip);
    return `Đã hủy ghi nhận. Điểm lớp: ${d.replace(".", ",")}.`;
  });

// ----- Nhập điểm tổng kết trực tiếp
export const hdLuuTongKet = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { luuTongKetTuan } = await import("@/lib/services/diem-tong-ket");
    const diem: Record<string, string> = {};
    for (const [k, v] of f.entries()) if (k.startsWith("d_") && typeof v === "string") diem[k.slice(2)] = v;
    const n = await luuTongKetTuan(p, { tuanId: s(f, "tuanId"), diem, lyDo: s(f, "lyDo") }, ip);
    return n ? `Đã lưu điểm tổng kết ${n} lớp.` : "Điểm không thay đổi.";
  });
export const hdNhapExcelTongKet = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const { nhapExcelTongKet } = await import("@/lib/services/diem-tong-ket");
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) throw new LoiNghiepVu("Hãy chọn file Excel (.xlsx).");
    const r = await nhapExcelTongKet(p, await file.arrayBuffer(), s(f, "lyDo"), ip);
    return `Đã nhập ${r.soO} ô điểm của ${r.soTuan} tuần.`;
  });

// ---------- Chốt / mở chốt tuần ----------
export const hdChotTuan = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const kq = await ct.chotTuan(p, s(f, "tuanId"), ip);
    return `Đã chốt kết quả thi đua ${kq.ten} (${kq.soLop} lớp${kq.phienBan > 1 ? `, lần chốt thứ ${kq.phienBan}` : ""}).`;
  });
export const hdDeNghiMoChot = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await ct.deNghiMoChot(p, { tuanId: s(f, "tuanId"), lyDo: s(f, "lyDo") }, ip);
    return "Đã gửi đề nghị mở chốt. Chờ người có vai trò còn lại xác nhận.";
  });
export const hdXuLyMoChot = async (_: KetQua, f: FormData) =>
  chay((p, ip) => ct.xuLyMoChot(p, { id: s(f, "id"), dongY: s(f, "dongY") === "1", ghiChu: s(f, "ghiChu") }, ip));
export const hdRutMoChot = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await ct.rutDeNghiMoChot(p, s(f, "id"), ip);
    return "Đã rút lại đề nghị mở chốt.";
  });
