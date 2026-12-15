import { afterAll, beforeAll, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { dongPool } from "@/lib/db";
import * as nh from "@/lib/services/nam-hoc";
import * as hs from "@/lib/services/hoc-sinh";
import * as gv from "@/lib/services/giao-vien";
import * as tkn from "@/lib/services/tai-khoan-nguoi";
import { doiMatKhau, type PhienTruong } from "@/lib/services/xac-thuc";
import { admin, dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, qtt: PhienTruong, lop: nh.Lop[];
const lamMoi = async () => { qtt = (await dangNhapLai(A.ma, "qtt", A.matKhau)).phien; };

beforeAll(async () => {
  const q = await taoQtht();
  A = await taoTruongVaQtt(q.phien);
  qtt = A.phien;
  // QTT cần thêm quyền Phụ trách để tạo năm học, lớp.
  const c = await admin();
  await c.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro) VALUES ($1,$2,'PHU_TRACH')`, [A.truongId, qtt.nguoiDung.id]);
  await c.end();
  await lamMoi();
  await nh.taoNamHoc(qtt, { ten: "2026-2027", tuNgay: "2026-09-07", denNgay: "2027-05-30", cheDoCham: "THEO_TIEU_CHI", hienTai: true });
  await lamMoi();
  await nh.taoNhieuLop(qtt, "10A1\n10A2");
  lop = await nh.danhSachLop(qtt);
  await hs.themNhieuHocSinh(qtt, lop[0].id, "Ma Công Tuấn Anh; 001210000301\nNguyễn Văn Bình; 001210000302");
  await hs.themNhieuHocSinh(qtt, lop[1].id, "Ma Công Tuấn Anh; 001210000303");
  await gv.themNhieuGiaoVien(qtt, "Trần Thị Hoa; 001080000301; Toán");
});
afterAll(async () => { await dongPool(); });

const ma = () => A.ma.toLowerCase();

describe("Tài khoản theo người", () => {
  it("tên đăng nhập mặc định = mã trường.CCCD, mật khẩu mặc định; không tạo trùng cho cùng người", async () => {
    const ng = await tkn.nguoiDeChon(qtt);
    const [a1, b1] = ng.hocSinh.filter((h) => h.lopId === lop[0].id).sort((x, y) => x.hoTen.localeCompare(y.hoTen));
    const a2 = ng.hocSinh.find((h) => h.lopId === lop[1].id)!;
    const r1 = await tkn.taoTaiKhoanChoNguoi(qtt, { loai: "HS", nguoiId: a1.id, vaiTro: ["CAN_BO_LOP"] });
    expect(r1.tenDangNhap).toBe(`${ma()}.001210000301`);
    expect(r1.matKhau).toBe(tkn.matKhauMacDinh(A.ma));
    const r2 = await tkn.taoTaiKhoanChoNguoi(qtt, { loai: "HS", nguoiId: a2.id, vaiTro: [] });
    expect(r2.tenDangNhap).toBe(`${ma()}.001210000303`);
    await expect(tkn.taoTaiKhoanChoNguoi(qtt, { loai: "HS", nguoiId: a1.id, vaiTro: [] })).rejects.toThrow(/đã có tài khoản/);
    await expect(tkn.taoTaiKhoanChoNguoi(qtt, { loai: "HS", nguoiId: b1.id, tenDangNhap: "001210000301", vaiTro: [] })).rejects.toThrow(/đã có người dùng/);
    const r3 = await tkn.taoTaiKhoanChoNguoi(qtt, { loai: "HS", nguoiId: b1.id, tenDangNhap: "binh10a1", vaiTro: [] });
    expect(r3.tenDangNhap).toBe(`${ma()}.binh10a1`);

    // Cán bộ lớp đăng nhập được, vai trò gắn lớp của học sinh.
    const p = (await dangNhapLai(A.ma, r1.tenDangNhap, r1.matKhau)).phien;
    expect(p.nguoiDung.phaiDoiMk).toBe(true);
    expect(p.vaiTro).toEqual([{ vaiTro: "CAN_BO_LOP", lopId: lop[0].id, tenLop: "10A1" }]);
  });

  it("giao nhiệm vụ tự tạo tài khoản + cấp quyền; hết hạn thì mất quyền; bỏ nhiệm vụ thu hồi quyền", async () => {
    const ng = await tkn.nguoiDeChon(qtt);
    const hoa = ng.giaoVien[0];
    await expect(tkn.giaoNhiemVuNguoi(qtt, { loai: "GV", nguoiId: hoa.id, nhiemVu: "GVCN" })).rejects.toThrow(/chưa được đặt làm chủ nhiệm/);
    await expect(tkn.giaoNhiemVuNguoi(qtt, { loai: "GV", nguoiId: hoa.id, nhiemVu: "CO_DO" })).rejects.toThrow(/chỉ giao cho học sinh/);
    await gv.datChuNhiem(qtt, lop[1].id, hoa.id);
    const r = await tkn.giaoNhiemVuNguoi(qtt, { loai: "GV", nguoiId: hoa.id, nhiemVu: "GVCN", tuNgay: "2026-09-01" });
    expect(r.tenDangNhap).toBe(`${ma()}.001080000301`);
    expect(r.matKhau).toBe(tkn.matKhauMacDinh(A.ma));
    const p = (await dangNhapLai(A.ma, r.tenDangNhap, r.matKhau!)).phien;
    expect(p.vaiTro).toEqual([{ vaiTro: "GVCN", lopId: lop[1].id, tenLop: "10A2" }]);

    // Học sinh Bình (đã có tài khoản) làm cờ đỏ, hết hạn hôm qua → không còn quyền.
    const binh = ng.hocSinh.find((h) => h.hoTen === "Nguyễn Văn Bình")!;
    const rb = await tkn.giaoNhiemVuNguoi(qtt, { loai: "HS", nguoiId: binh.id, nhiemVu: "CO_DO", tuNgay: "2026-01-01", denNgay: "2026-01-02", ghiChu: "Đợt 1" });
    expect(rb.matKhau).toBeNull();
    const coDo = await nh.danhSachCoDo(qtt);
    expect(coDo.map((x) => [x.hoTen, x.tenLop, x.tenDangNhap])).toEqual([["Nguyễn Văn Bình", "10A1", `${ma()}.binh10a1`]]);
    const c = await admin();
    const mk = (await c.query(`SELECT mk_mac_dinh FROM nguoi_dung WHERE ten_dang_nhap = $1`, [`${ma()}.binh10a1`])).rows[0];
    expect(mk.mk_mac_dinh).toBe(true);
    const pb = (await dangNhapLai(A.ma, `${ma()}.binh10a1`, tkn.matKhauMacDinh(A.ma))).phien;
    expect(pb.vaiTro).toEqual([]);

    await tkn.giaoNhiemVuNguoi(qtt, { loai: "HS", nguoiId: binh.id, nhiemVu: "KHAC", tenKhac: "Phát thanh măng non" });
    const ds = await tkn.danhSachNhiemVuNguoi(qtt);
    expect(ds.map((x) => [x.hoTen, x.ten, x.hetHan])).toEqual([
      ["Nguyễn Văn Bình", "Cờ đỏ", true], ["Trần Thị Hoa", "GVCN 10A2", false], ["Nguyễn Văn Bình", "Phát thanh măng non", false],
    ]);

    // Đổi mật khẩu → cột mật khẩu mặc định thành dấu *.
    await doiMatKhau(p, { matKhauCu: r.matKhau!, matKhauMoi: "MatKhauMoi999" });
    expect((await c.query(`SELECT mk_mac_dinh FROM nguoi_dung WHERE ten_dang_nhap = $1`, [r.tenDangNhap])).rows[0].mk_mac_dinh).toBe(false);

    const buf = await tkn.xuatExcelTaiKhoan(qtt);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    const dong = (ten: string) => {
      for (let i = 4; i <= ws.rowCount; i++) if (ws.getRow(i).getCell(6).value === ten) return ws.getRow(i).values as unknown[];
      return null;
    };
    expect((ws.getRow(3).values as unknown[]).slice(1)).toEqual(
      ["STT", "Họ tên", "Ngày sinh", "Giới tính", "Lớp", "Tên tài khoản", "Mật khẩu mặc định", "Chức vụ", "Nhiệm vụ", "Từ ngày", "Đến ngày", "Ghi chú"]);
    expect(dong(r.tenDangNhap)!.slice(2, 12)).toEqual(["Trần Thị Hoa", "", "", "Giáo viên", r.tenDangNhap, "********", "", "GVCN 10A2", "01/09/2026", ""]);
    const db = dong(`${ma()}.binh10a1`)!;
    expect(db[7]).toBe(tkn.matKhauMacDinh(A.ma));
    expect(db[9]).toBe("Cờ đỏ\nPhát thanh măng non");
    expect(db[12]).toBe("Đợt 1");

    // Xuất theo nhóm: Cờ đỏ chỉ có Bình; GVCN chỉ có Hoa; BGH trống.
    const tenTheoNhom = async (nhom: tkn.NhomTk) => {
      const w = new ExcelJS.Workbook();
      await w.xlsx.load((await tkn.xuatExcelTaiKhoan(qtt, nhom)) as unknown as ArrayBuffer);
      const t = w.worksheets[0];
      return Array.from({ length: t.rowCount - 3 }, (_, i) => t.getRow(i + 4).getCell(6).value);
    };
    expect(await tenTheoNhom("CO_DO")).toEqual([`${ma()}.binh10a1`]);
    expect(await tenTheoNhom("GVCN")).toEqual([r.tenDangNhap]);
    expect(await tenTheoNhom("BGH")).toEqual([]);

    // Bỏ nhiệm vụ GVCN → thu hồi vai trò.
    await tkn.boNhiemVuNguoi(qtt, ds[1].id);
    expect((await dangNhapLai(A.ma, r.tenDangNhap, "MatKhauMoi999")).phien.vaiTro).toEqual([]);
    await c.end();
  });

  it("vai trò GVCN của tài khoản luôn theo phân công chủ nhiệm", async () => {
    const hoa = (await tkn.nguoiDeChon(qtt)).giaoVien[0];
    const tenDn = `${ma()}.001080000301`;
    const vt = async () => (await dangNhapLai(A.ma, tenDn, "MatKhauMoi999")).phien.vaiTro;
    await gv.datChuNhiem(qtt, lop[1].id, null);
    await gv.datChuNhiem(qtt, lop[0].id, hoa.id);
    expect(await vt()).toEqual([{ vaiTro: "GVCN", lopId: lop[0].id, tenLop: "10A1" }]);
    await gv.datChuNhiem(qtt, lop[0].id, null);
    expect(await vt()).toEqual([]);
  });
});

describe("GVCN tạo tay", () => {
  it("tài khoản GVCN tạo tay trùng họ tên giáo viên được gắn và theo phân công chủ nhiệm", async () => {
    const { taoTaiKhoan } = await import("@/lib/services/tai-khoan");
    await gv.themNhieuGiaoVien(qtt, "Lê Văn Tùng; 001080000399; Văn");
    const tung = (await tkn.nguoiDeChon(qtt)).giaoVien.find((g) => g.hoTen === "Lê Văn Tùng")!;
    const t = await taoTaiKhoan(qtt, { tenDangNhap: "levantung", hoTen: "Lê Văn Tùng", vaiTro: ["GVCN"], lopId: lop[1].id });
    const mk = t.matKhauTam;
    await gv.datChuNhiem(qtt, lop[0].id, tung.id);
    const vt = (await dangNhapLai(A.ma, `${ma()}.levantung`, mk)).phien.vaiTro;
    expect(vt).toEqual([{ vaiTro: "GVCN", lopId: lop[0].id, tenLop: "10A1" }]);
  });
});
