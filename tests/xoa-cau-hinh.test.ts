import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import { doiMatKhau } from "@/lib/services/xac-thuc";
import * as nh from "@/lib/services/nam-hoc";
import * as hs from "@/lib/services/hoc-sinh";
import * as gv from "@/lib/services/giao-vien";
import * as xoa from "@/lib/services/xoa-cau-hinh";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { admin, dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, qtt: PhienTruong;
const lamMoi = async () => { qtt = (await dangNhapLai(A.ma, "qtt", A.matKhau)).phien; };
const hsMau = { stt: "", ngaySinh: "2010-03-15", gioiTinh: "Nam", diaChi: "Thôn 1", doanVien: true, choO: "", ghiChu: "" };

beforeAll(async () => {
  A = await taoTruongVaQtt((await taoQtht()).phien);
  const c = await admin();
  await c.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro) VALUES ($1,$2,'PHU_TRACH')`, [A.truongId, A.phien.nguoiDung.id]);
  await c.end();
  await lamMoi();
  await nh.taoNamHoc(qtt, { ten: "2026-2027", tuNgay: "2026-09-07", denNgay: "2027-05-30", cheDoCham: "THEO_TIEU_CHI", hienTai: true });
  await nh.taoNamHoc(qtt, { ten: "2030-2031", tuNgay: "2030-09-02", denNgay: "2031-05-30", cheDoCham: "THEO_TIEU_CHI" });
  await lamMoi();
});
afterAll(async () => { await dongPool(); });

describe("Thêm đủ thông tin, xóa mục cấu hình", () => {
  it("lớp: nhập đủ tên, khối, sĩ số, GVCN; xóa lớp trống thì mất hẳn, lớp có học sinh thì chuyển Ngừng", async () => {
    await expect(nh.taoLop(qtt, { ten: "10A1", khoi: "", siSo: "40" }, null)).rejects.toThrow(/khối/);
    await expect(nh.taoLop(qtt, { ten: "10A1", khoi: "11", siSo: "40" }, null)).rejects.toThrow(/không thuộc khối/);
    await expect(nh.taoLop(qtt, { ten: "10A1", khoi: "10", siSo: "" }, null)).rejects.toThrow(/sĩ số/);
    const a = await nh.taoLop(qtt, { ten: "10a1", khoi: "10", siSo: "40" });
    const b = await nh.taoLop(qtt, { ten: "10A2", khoi: "10", siSo: "38" });
    await gv.themGiaoVien(qtt, { hoTen: "Trần Hoa", cccd: "001080000001", mon: "Toán", dienThoai: "0911111111" });
    const hoa = (await gv.danhSachGiaoVien(qtt))[0];
    await gv.datChuNhiem(qtt, b, hoa.id);
    expect((await nh.danhSachLop(qtt)).map((l) => l.ten)).toEqual(["10A1", "10A2"]);

    await expect(hs.themHocSinh(qtt, a, { ...hsMau, hoTen: "Nguyễn An", cccd: "" })).rejects.toThrow(/CCCD/);
    await expect(hs.themHocSinh(qtt, a, { ...hsMau, hoTen: "Nguyễn An", cccd: "001210000001", diaChi: "" })).rejects.toThrow(/địa chỉ/);
    await hs.themHocSinh(qtt, a, { ...hsMau, hoTen: "Nguyễn An", cccd: "001210000001" });
    await expect(hs.themHocSinh(qtt, b, { ...hsMau, hoTen: "Lê Bình", cccd: "001210000001" })).rejects.toThrow(/đã là của Nguyễn An lớp 10A1/);
    const an = (await hs.danhSachHocSinh(qtt, a))[0];
    expect(an).toMatchObject({ stt: 1, cccd: "001210000001", ngaySinh: "2010-03-15", gioiTinh: "Nam", diaChi: "Thôn 1", doanVien: true });
    await hs.suaChiTietHocSinh(qtt, an.id, { ...hsMau, hoTen: "Nguyễn Văn An", cccd: "001210000001", gioiTinh: "Nữ", dangDung: true });
    expect((await hs.danhSachHocSinh(qtt, a))[0]).toMatchObject({ hoTen: "Nguyễn Văn An", gioiTinh: "Nữ" });

    expect(await xoa.xoaLop(qtt, b)).toMatch(/Đã xóa/);
    expect(await xoa.xoaLop(qtt, a)).toMatch(/Ngừng/);
    expect((await nh.danhSachLop(qtt)).map((l) => [l.ten, l.dangDung])).toEqual([["10A1", false]]);
    expect(await xoa.xoaHocSinh(qtt, an.id)).toMatch(/Đã xóa/);
    expect(await xoa.xoaLop(qtt, a)).toMatch(/Đã xóa/);
  });

  it("năm học: không xóa năm hiện tại; năm chưa dùng thì xóa được", async () => {
    const ds = await nh.danhSachNamHoc(qtt);
    const hien = ds.find((n) => n.hienTai)!;
    const khac = ds.find((n) => !n.hienTai)!;
    await expect(xoa.xoaNamHoc(qtt, hien.id)).rejects.toThrow(/hiện tại/);
    expect(await xoa.xoaNamHoc(qtt, khac.id)).toMatch(/Đã xóa/);
    expect((await nh.danhSachNamHoc(qtt)).map((n) => n.ten)).toEqual(["2026-2027"]);
  });
});

describe("Phạm vi xem của GVCN", () => {
  it("GVCN chỉ thấy chức vụ cấp Đoàn trường và lớp mình; không thấy CCCD, SĐT giáo viên", async () => {
    const tcd = await import("@/lib/services/to-chuc-doan");
    const { taoTaiKhoan } = await import("@/lib/services/tai-khoan");
    const a = await nh.taoLop(qtt, { ten: "11A1", khoi: "11", siSo: "40" });
    const b = await nh.taoLop(qtt, { ten: "11A2", khoi: "11", siSo: "40" });
    await hs.themHocSinh(qtt, a, { ...hsMau, hoTen: "Lan A", cccd: "001210000011" });
    await hs.themHocSinh(qtt, b, { ...hsMau, hoTen: "Mai B", cccd: "001210000012" });
    await gv.themGiaoVien(qtt, { hoTen: "Bí Thư", cccd: "001080000011", mon: "Văn", dienThoai: "0912222222" });
    const ds = await gv.danhSachGiaoVien(qtt);
    const bt = ds.find((g) => g.hoTen === "Bí Thư")!;
    const lan = (await hs.danhSachHocSinh(qtt, a))[0], mai = (await hs.danhSachHocSinh(qtt, b))[0];
    await tcd.luuChucVu(qtt, { loai: "GV", nguoiId: bt.id, chucVu: ["BI_THU"] });
    await tcd.luuChucVu(qtt, { loai: "HS", nguoiId: lan.id, chucVu: ["LOP_TRUONG"] });
    await tcd.luuChucVu(qtt, { loai: "HS", nguoiId: mai.id, chucVu: ["LOP_TRUONG"] });
    const tk = await taoTaiKhoan(qtt, { tenDangNhap: "gvcn11a1", hoTen: "GVCN 11A1", vaiTro: ["GVCN"], lopId: a });
    const p0 = (await dangNhapLai(A.ma, "gvcn11a1", tk.matKhauTam)).phien;
    await doiMatKhau(p0, { matKhauCu: tk.matKhauTam, matKhauMoi: "MatKhauMoi@2026" });
    const p = (await dangNhapLai(A.ma, "gvcn11a1", "MatKhauMoi@2026")).phien;
    expect((await tcd.danhSachToChucDoan(p)).map((t) => t.hoTen)).toEqual(["Bí Thư", "Lan A"]);
    expect((await tcd.danhSachToChucDoan(qtt)).length).toBe(3);
    const xem = (await gv.danhSachGiaoVien(p)).find((g) => g.hoTen === "Bí Thư")!;
    expect([xem.cccd, xem.dienThoai]).toEqual([null, null]);
  });
});
