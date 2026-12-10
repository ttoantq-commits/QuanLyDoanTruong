import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import * as nh from "@/lib/services/nam-hoc";
import * as cd from "@/lib/services/cham-diem";
import * as ct from "@/lib/services/chot-tuan";
import { thongBao } from "@/lib/services/thong-bao";
import { taoTaiKhoan } from "@/lib/services/tai-khoan";
import { doiMatKhau, type PhienTruong } from "@/lib/services/xac-thuc";
import { admin, dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, B: T;
let pt: PhienTruong, pt2: PhienTruong, dt: PhienTruong, coDo: PhienTruong, ptB: PhienTruong;
let lop: nh.Lop[], tuan: string, tuanB: string;

async function taoNguoi(t: T, ten: string, vaiTro: string[]) {
  const { matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: ten, hoTen: ten.toUpperCase(), vaiTro });
  const p1 = await dangNhapLai(t.ma, ten, matKhauTam);
  await doiMatKhau(p1.phien, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
  return (await dangNhapLai(t.ma, ten, "MatKhau12345")).phien;
}
const lamMoi = async (p: PhienTruong, t: T) => (await dangNhapLai(t.ma, p.nguoiDung.tenDangNhap, "MatKhau12345")).phien;

beforeAll(async () => {
  const q = await taoQtht();
  A = await taoTruongVaQtt(q.phien);
  B = await taoTruongVaQtt(q.phien);
  pt = await taoNguoi(A, "ptchot", ["PHU_TRACH"]);
  pt2 = await taoNguoi(A, "pt2", ["PHU_TRACH"]);
  dt = await taoNguoi(A, "dtchot", ["DOAN_TRUONG"]);
  coDo = await taoNguoi(A, "codo", ["CO_DO"]);
  ptB = await taoNguoi(B, "ptB", ["PHU_TRACH"]);
  await nh.taoNamHoc(pt, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
  await nh.taoNamHoc(ptB, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
  [pt, pt2, dt, coDo] = await Promise.all([pt, pt2, dt, coDo].map((x) => lamMoi(x, A)));
  ptB = await lamMoi(ptB, B);
  await nh.taoNhieuLop(pt, "10A1\n10A2\n11A1\n12A1");
  lop = await nh.danhSachLop(pt);
  tuan = (await nh.danhSachTuan(pt))[0].id;
  await nh.taoNhieuLop(ptB, "6A\n6B");
  tuanB = (await nh.danhSachTuan(ptB))[0].id;
});
afterAll(async () => { await dongPool(); });

describe("Chốt / mở chốt tuần", () => {
  it("cờ đỏ không chốt được; thiếu điểm thì báo rõ lớp nào", async () => {
    await expect(ct.chotTuan(coDo, tuan)).rejects.toThrow(/Phụ trách thi đua hoặc Đoàn trường/);
    await cd.luuDiem(pt, { tuanId: tuan, lopId: lop[0].id, tinhTrang: "CO_DIEM", diem: "9" });
    await cd.luuDiem(pt, { tuanId: tuan, lopId: lop[1].id, tinhTrang: "CO_DIEM", diem: "9" });
    await expect(ct.chotTuan(pt, tuan)).rejects.toThrow(/2 lớp chưa có điểm \(11A1, 12A1\)/);
  });

  it("đủ điểm thì chốt: lưu kết quả + thứ hạng dense; sau đó không ai sửa được điểm", async () => {
    await cd.luuDiem(pt, { tuanId: tuan, lopId: lop[2].id, tinhTrang: "CO_DIEM", diem: "8.5" });
    await cd.luuDiem(pt, { tuanId: tuan, lopId: lop[3].id, tinhTrang: "KHONG_CHAM", lyDo: "Đi trải nghiệm" });
    expect(await ct.chotTuan(pt, tuan)).toMatchObject({ soLop: 4, phienBan: 1 });
    await expect(ct.chotTuan(dt, tuan)).rejects.toThrow(/đã chốt rồi/);
    const a = await admin();
    const kq = await a.query(
      `SELECT k.ten_lop_chup, k.diem::text, k.thu_hang FROM ket_qua_tuan k JOIN ket_qua_tuan_phien_ban p ON p.id = k.phien_ban_id
        WHERE p.tuan_id = $1 AND p.hien_hanh ORDER BY k.ten_lop_chup`, [tuan]);
    await a.end();
    expect(kq.rows).toEqual([
      { ten_lop_chup: "10A1", diem: "9", thu_hang: 1 }, { ten_lop_chup: "10A2", diem: "9", thu_hang: 1 },
      { ten_lop_chup: "11A1", diem: "8.5", thu_hang: 2 }, { ten_lop_chup: "12A1", diem: null, thu_hang: null },
    ]);
    await expect(cd.luuDiem(dt, { tuanId: tuan, lopId: lop[2].id, tinhTrang: "CO_DIEM", diem: "10" })).rejects.toThrow(/đã chốt/);
    const tk = await import("@/lib/services/diem-tong-ket");
    await expect(tk.luuTongKetTuan(pt, { tuanId: tuan, diem: { [lop[2].id]: "10" } })).rejects.toThrow(/đã chốt/);
    expect((await ct.trangThaiChot(dt, tuan)).phienBan).toMatchObject({ so: 1, nguoiChot: "PTCHOT" });
  });

  it("mở chốt: phải có lý do, người cùng vai trò hoặc chính người đề nghị không xác nhận được", async () => {
    await expect(ct.deNghiMoChot(pt, { tuanId: tuan, lyDo: "sai" })).rejects.toThrow(/5 ký tự/);
    await ct.deNghiMoChot(pt, { tuanId: tuan, lyDo: "Nhập nhầm điểm lớp 11A1" });
    await expect(ct.deNghiMoChot(dt, { tuanId: tuan, lyDo: "Đề nghị thứ hai" })).rejects.toThrow(/đang chờ/);
    const yc = (await ct.trangThaiChot(dt, tuan)).yeuCau!;
    expect(yc).toMatchObject({ toiXacNhanDuoc: true, laCuaToi: false });
    expect((await ct.trangThaiChot(pt2, tuan)).yeuCau!.toiXacNhanDuoc).toBe(false);
    await expect(ct.xuLyMoChot(pt, { id: yc.id, dongY: true })).rejects.toThrow(/tự xác nhận/);
    await expect(ct.xuLyMoChot(pt2, { id: yc.id, dongY: true })).rejects.toThrow(/vai trò khác/);
    await expect(ct.xuLyMoChot(ptB, { id: yc.id, dongY: true })).rejects.toThrow(/không còn chờ/);
    expect((await thongBao(dt)).ds.some((x) => x.loai === "Đề nghị mở chốt")).toBe(true);
    expect((await ct.deNghiChoToi(dt)).map((x) => x.id)).toEqual([yc.id]);
    expect(await ct.deNghiChoToi(pt2)).toEqual([]);
  });

  it("Đoàn trường đồng ý thì tuần mở, sửa được; chốt lại thành phiên bản 2, phiên bản 1 vẫn giữ", async () => {
    const yc = (await ct.trangThaiChot(dt, tuan)).yeuCau!;
    expect(await ct.xuLyMoChot(dt, { id: yc.id, dongY: true })).toMatch(/Đã mở chốt/);
    expect((await thongBao(pt)).ds.some((x) => x.loai === "Mở chốt")).toBe(true);
    const tt = await ct.trangThaiChot(pt, tuan);
    expect(tt).toMatchObject({ trangThai: "MO", phienBan: null, yeuCau: null });
    expect(tt.lanMoGanNhat?.lyDo).toBe("Nhập nhầm điểm lớp 11A1");
    await cd.luuDiem(pt, { tuanId: tuan, lopId: lop[2].id, tinhTrang: "CO_DIEM", diem: "9.5" });
    expect(await ct.chotTuan(dt, tuan)).toMatchObject({ phienBan: 2 });
    const a = await admin();
    const pb = await a.query(`SELECT phien_ban, hien_hanh, chot_vai_tro FROM ket_qua_tuan_phien_ban WHERE tuan_id = $1 ORDER BY phien_ban`, [tuan]);
    const ls = await a.query(`SELECT hanh_dong FROM lich_su_thay_doi WHERE bang IN ('tuan','mo_chot') AND truong_id = $1 ORDER BY id`, [A.phien.truong.id]);
    await a.end();
    expect(pb.rows).toEqual([
      { phien_ban: 1, hien_hanh: false, chot_vai_tro: "PHU_TRACH" }, { phien_ban: 2, hien_hanh: true, chot_vai_tro: "DOAN_TRUONG" },
    ]);
    expect(ls.rows.map((r) => r.hanh_dong)).toEqual(expect.arrayContaining(["CHOT", "DE_NGHI_MO_CHOT", "XAC_NHAN_MO_CHOT"]));
  });

  it("từ chối / rút lại thì tuần vẫn chốt", async () => {
    await ct.deNghiMoChot(dt, { tuanId: tuan, lyDo: "Kiểm tra lại điểm" });
    const id1 = (await ct.trangThaiChot(pt, tuan)).yeuCau!.id;
    await ct.xuLyMoChot(pt2, { id: id1, dongY: false, ghiChu: "Điểm đúng" });
    await ct.deNghiMoChot(dt, { tuanId: tuan, lyDo: "Kiểm tra lại lần 2" });
    const id2 = (await ct.trangThaiChot(pt, tuan)).yeuCau!.id;
    await expect(ct.rutDeNghiMoChot(pt, id2)).rejects.toThrow(/không phải của bạn/);
    await ct.rutDeNghiMoChot(dt, id2);
    expect(await ct.trangThaiChot(pt, tuan)).toMatchObject({ trangThai: "DA_CHOT", yeuCau: null });
  });

  it("trường không có người giữ vai trò còn lại thì báo cần tạo tài khoản", async () => {
    await cd.luuDiem(ptB, { tuanId: tuanB, lopId: (await nh.danhSachLop(ptB))[0].id, tinhTrang: "CO_DIEM", diem: "9" });
    await cd.luuDiem(ptB, { tuanId: tuanB, lopId: (await nh.danhSachLop(ptB))[1].id, tinhTrang: "CO_DIEM", diem: "8" });
    await ct.chotTuan(ptB, tuanB);
    await expect(ct.deNghiMoChot(ptB, { tuanId: tuanB, lyDo: "Nhập nhầm điểm" })).rejects.toThrow(/chưa có tài khoản nào/);
    await expect(ct.trangThaiChot(ptB, tuan)).rejects.toThrow(/Không tìm thấy tuần/);
  });
});
