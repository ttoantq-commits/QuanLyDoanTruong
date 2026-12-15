"use server";
import { datChuNhiem } from "@/lib/services/giao-vien";
import { revalidatePath } from "next/cache";
import { thongDiepLoi } from "@/lib/loi";
import { LoiNghiepVu } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as xoa from "@/lib/services/xoa-cau-hinh";
import * as nh from "@/lib/services/nam-hoc";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");
const hocKy = (f: FormData) => ({ hk1Tu: s(f, "hk1Tu"), hk1Den: s(f, "hk1Den"), hk2Tu: s(f, "hk2Tu"), hk2Den: s(f, "hk2Den") });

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

export const hdTaoNamHoc = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.taoNamHoc(p, { ten: s(f, "ten"), tuNgay: s(f, "tuNgay"), denNgay: s(f, "denNgay"), cheDoCham: s(f, "cheDoCham"), hienTai: s(f, "hienTai") === "1", ...hocKy(f) }, ip);
    return `Đã tạo năm học ${s(f, "ten")} và tự sinh các tuần (Thứ Hai – Chủ nhật).`;
  });
export const hdSuaNamHoc = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.suaNamHoc(p, s(f, "id"), { tuNgay: s(f, "tuNgay"), denNgay: s(f, "denNgay"), cheDoCham: s(f, "cheDoCham"), ...hocKy(f) }, ip);
    return "Đã lưu.";
  });
export const hdDatNamHienTai = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.datNamHienTai(p, s(f, "id"), ip);
    return "Đã đổi năm học hiện tại.";
  });
export const hdTaoLop = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const id = await nh.taoLop(p, { ten: s(f, "ten"), khoi: s(f, "khoi"), siSo: s(f, "siSo") }, ip);
    if (s(f, "gvcn")) await datChuNhiem(p, id, s(f, "gvcn"), ip);
    return `Đã thêm lớp ${s(f, "ten").trim().toUpperCase()}.`;
  });
export const hdSuaLop = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.suaLop(p, s(f, "id"), { ten: s(f, "ten"), siSo: s(f, "siSo"), dangDung: s(f, "dangDung") === "1" }, ip);
    return "Đã lưu lớp.";
  });
export const hdSinhTuan = async () =>
  chay(async (p, ip) => {
    const n = await nh.sinhTuan(p, ip);
    return n ? `Đã sinh ${n} tuần.` : "Không có tuần nào cần sinh thêm (đã phủ đến hết năm học).";
  });
export const hdThemTuan = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.themTuan(p, { soTuan: s(f, "soTuan"), tuNgay: s(f, "tuNgay"), denNgay: s(f, "denNgay") }, ip);
    return "Đã thêm tuần.";
  });
export const hdSuaTuan = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.suaTuan(p, s(f, "id"), { tuNgay: s(f, "tuNgay"), denNgay: s(f, "denNgay") }, ip);
    return "Đã lưu tuần.";
  });
export const hdHuyTuan = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.huyTuan(p, s(f, "id"), ip);
    return "Đã hủy tuần.";
  });
export const hdLuuDot = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const tu = Number(s(f, "tuTuan")), den = Number(s(f, "denTuan"));
    let tuanIds = f.getAll("tuanId").map(String);
    if (tu && den) {
      if (tu > den) throw new LoiNghiepVu("Tuần bắt đầu phải nhỏ hơn hoặc bằng tuần kết thúc.");
      tuanIds = (await nh.danhSachTuan(p)).filter((t) => t.soTuan >= tu && t.soTuan <= den).map((t) => t.id);
      if (!tuanIds.length) throw new LoiNghiepVu("Không có tuần nào trong khoảng đã chọn.");
    }
    await nh.luuDot(p, { id: s(f, "id") || null, ten: s(f, "ten"), tuanIds }, ip);
    return `Đã lưu ${s(f, "ten").trim()}.`;
  });
export const hdHuyDot = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.huyDot(p, s(f, "id"), ip);
    return "Đã hủy đợt.";
  });
export const hdThemCoDo = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const moi = s(f, "nguoiDungId") === "__moi__";
    const kq = await nh.themCoDo(p, {
      lopId: s(f, "lopId"), hoTen: s(f, "hoTen"),
      nguoiDungId: moi ? null : s(f, "nguoiDungId") || null,
      taoMoi: moi ? { tenDangNhap: s(f, "tenDangNhap"), matKhau: s(f, "matKhau") } : null,
    }, ip);
    return kq.tenDangNhap
      ? `Đã thêm cờ đỏ và tạo tài khoản ${kq.tenDangNhap} (mật khẩu ${s(f, "matKhau")}; đổi mật khẩu ở lần đăng nhập đầu).`
      : "Đã thêm cờ đỏ.";
  });
export const hdSuaCoDo = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.suaCoDo(p, s(f, "id"), { hoTen: s(f, "hoTen"), nguoiDungId: s(f, "nguoiDungId") || null, dangDung: s(f, "dangDung") === "1" }, ip);
    return "Đã lưu.";
  });
export const hdLuuNguong = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.luuNguong(p, { cheDoCham: s(f, "cheDoCham"), toiThieu: s(f, "toiThieu"), toiDa: s(f, "toiDa") }, ip);
    return "Đã lưu ngưỡng.";
  });
export const hdLuuTieuChi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await nh.luuTieuChi(p, { id: s(f, "id") || null, phan: s(f, "phan") || "NEN_NEP", stt: s(f, "stt"), ten: s(f, "ten"), noiDung: s(f, "noiDung"), diem: s(f, "diem"), ghiChu: s(f, "ghiChu") }, ip);
    return "Đã lưu tiêu chí.";
  });
export const hdDungTieuChi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const dung = s(f, "dangDung") === "1";
    await nh.datDungTieuChi(p, s(f, "id"), dung, ip);
    return dung ? "Đã dùng lại tiêu chí." : "Đã ngừng dùng tiêu chí.";
  });
export const hdNhapNhieuTieuChi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => `Đã thêm ${await nh.nhapNhieuTieuChi(p, s(f, "vanBan"), ip, s(f, "phan") || "NEN_NEP")} tiêu chí.`);

export const hdXoaLop = async (_: KetQua, f: FormData) => chay((p, ip) => xoa.xoaLop(p, s(f, "id"), ip));
export const hdXoaCoDo = async (_: KetQua, f: FormData) => chay((p, ip) => xoa.xoaCoDo(p, s(f, "id"), ip));
export const hdXoaTieuChi = async (_: KetQua, f: FormData) => chay((p, ip) => xoa.xoaTieuChi(p, s(f, "id"), ip));
export const hdXoaNamHoc = async (_: KetQua, f: FormData) => chay((p, ip) => xoa.xoaNamHoc(p, s(f, "id"), ip));
