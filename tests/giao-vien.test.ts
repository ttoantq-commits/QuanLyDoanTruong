import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import * as nh from "@/lib/services/nam-hoc";
import * as cd from "@/lib/services/cham-diem";
import * as hs from "@/lib/services/hoc-sinh";
import * as gv from "@/lib/services/giao-vien";
import * as tcd from "@/lib/services/to-chuc-doan";
import { taoTaiKhoan } from "@/lib/services/tai-khoan";
import { doiMatKhau, type PhienTruong } from "@/lib/services/xac-thuc";
import { dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";
import { soSanhHoTen } from "@/lib/dinh-dang";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, B: T, ptA: PhienTruong, dtA: PhienTruong, ptB: PhienTruong, lop: nh.Lop[];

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
  ptA = await taoNguoi(A, "ptgv", ["PHU_TRACH"]);
  dtA = await taoNguoi(A, "dtgv", ["DOAN_TRUONG"]);
  ptB = await taoNguoi(B, "ptgvb", ["PHU_TRACH"]);
  await nh.taoNamHoc(ptA, { ten: "2026-2027", tuNgay: "2026-09-07", denNgay: "2027-05-30", cheDoCham: "NHAP_TONG", hienTai: true });
  await nh.taoNamHoc(ptB, { ten: "2026-2027", tuNgay: "2026-09-07", denNgay: "2027-05-30", cheDoCham: "NHAP_TONG", hienTai: true });
  ptA = await lamMoi(ptA, A); dtA = await lamMoi(dtA, A); ptB = await lamMoi(ptB, B);
  await nh.taoNhieuLop(ptA, "10A1\n10A2\n10A3");
  lop = await nh.danhSachLop(ptA);
});
afterAll(async () => { await dongPool(); });

describe("Tên kiểu Việt", () => {
  it("xếp theo Tên rồi Họ đệm", () => {
    const ds = ["Trần Văn Bình", "Nguyễn Thị An", "Lê Ánh", "Phạm An"].sort(soSanhHoTen);
    expect(ds).toEqual(["Nguyễn Thị An", "Phạm An", "Lê Ánh", "Trần Văn Bình"]);
  });
});

describe("Giáo viên", () => {
  it("thêm nhiều, phân GVCN (mỗi lớp một), GV bộ môn lấy môn mặc định", async () => {
    expect((await gv.themNhieuGiaoVien(ptA, "Nguyễn Văn An; 001080000001; Toán; 0912345678\nTrần Thị Bình;001080000002;Ngữ văn\nLê Cường; 001080000003")).them).toBe(3);
    const ds = await gv.danhSachGiaoVien(ptA);
    expect(ds.map((g) => g.hoTen)).toEqual(["Nguyễn Văn An", "Trần Thị Bình", "Lê Cường"]);
    await gv.datChuNhiem(ptA, lop[0].id, ds[0].id);
    await gv.datChuNhiem(ptA, lop[0].id, ds[1].id);
    await gv.themBoMon(ptA, { lopId: lop[0].id, giaoVienId: ds[0].id, mon: "" });
    await expect(gv.themBoMon(ptA, { lopId: lop[0].id, giaoVienId: ds[0].id, mon: "" })).rejects.toThrow(/đã dạy Toán/);
    const pc = await gv.phanCongTheoLop(ptA);
    expect(pc[0].chuNhiem?.hoTen).toBe("Trần Thị Bình");
    expect(pc[0].boMon.map((b) => [b.hoTen, b.mon])).toEqual([["Nguyễn Văn An", "Toán"]]);
    await gv.xoaBoMon(ptA, pc[0].boMon[0].id);
    await gv.datChuNhiem(ptA, lop[0].id, null);
    expect((await gv.phanCongTheoLop(ptA))[0]).toMatchObject({ chuNhiem: null, boMon: [] });
    await expect(gv.datChuNhiem(ptB, lop[1].id, ds[0].id)).rejects.toThrow(/Không tìm thấy lớp/);
  });
});

describe("Tổ chức Đoàn", () => {
  it("tên chức vụ theo giáo viên / lớp của học sinh; lớp trưởng chỉ cho học sinh", async () => {
    const g = (await gv.danhSachGiaoVien(ptA))[0];
    await hs.themNhieuHocSinh(ptA, lop[1].id, "Phạm Minh Đức; 001210000201");
    const h = (await hs.danhSachHocSinh(ptA, lop[1].id))[0];
    await tcd.luuChucVu(dtA, { loai: "GV", nguoiId: g.id, chucVu: ["BI_THU_CD", "BI_THU"] });
    await tcd.luuChucVu(dtA, { loai: "HS", nguoiId: h.id, chucVu: ["LOP_TRUONG", "PHO_BI_THU_CD"] });
    await expect(tcd.luuChucVu(dtA, { loai: "GV", nguoiId: g.id, chucVu: ["LOP_TRUONG"] })).rejects.toThrow(/chỉ chọn cho học sinh/);
    const ds = await tcd.danhSachToChucDoan(ptA);
    expect(ds.map((t) => t.tenChucVu)).toEqual([
      ["Bí thư Đoàn trường", "Bí thư chi đoàn Giáo viên"],
      ["Phó Bí thư chi đoàn lớp 10A2", "Lớp trưởng lớp 10A2"],
    ]);
    await tcd.luuChucVu(dtA, { loai: "HS", nguoiId: h.id, chucVu: [] });
    expect((await tcd.danhSachToChucDoan(ptA)).length).toBe(1);
  });
});

describe("Phân công theo phạm vi", () => {
  it("học kỳ 1 = tuần 1–18, cả năm = mọi tuần mở", async () => {
    const t = await cd.danhSachTuanNhap(ptA);
    expect((await cd.sinhPhanCongTheoPhamVi(ptA, "HK1", t[0].id)).soTuan).toBe(18);
    expect((await cd.sinhPhanCongTheoPhamVi(ptA, "NAM", t[0].id)).soTuan).toBe(t.length);
    expect((await cd.danhSachPhanCong(ptA, t[20].id)).length).toBe(3);
  });
  it("khóa phân công: không phân công lại / sửa tay được; phạm vi bỏ qua tuần đã khóa; mở khóa được", async () => {
    const t = await cd.danhSachTuanNhap(ptA);
    expect(await cd.khoaPhanCong(ptA, { phamVi: "TUAN", tuanId: t[1].id, khoa: true })).toBe(1);
    await expect(cd.khoaPhanCong(ptA, { phamVi: "TUAN", tuanId: t[1].id, khoa: true })).rejects.toThrow(/đã được khóa/);
    await expect(cd.sinhPhanCongTheoPhamVi(ptA, "TUAN", t[1].id)).rejects.toThrow(/đã khóa/);
    const pc = await cd.danhSachPhanCong(ptA, t[1].id);
    await expect(cd.doiPhanCong(ptA, { tuanId: t[1].id, lopBiChamId: pc[0].lopBiChamId, lopChamId: "", lyDo: "x" })).rejects.toThrow(/đã khóa/);
    expect((await cd.sinhPhanCongTheoPhamVi(ptA, "NAM", t[0].id)).soTuan).toBe(t.length - 1);
    expect((await cd.danhSachTuanNhap(ptA))[1].pcKhoa).toBe(true);
    expect(await cd.khoaPhanCong(ptA, { phamVi: "NAM", tuanId: t[0].id, khoa: false })).toBe(1);
  });
});

describe("Tạo tài khoản cờ đỏ khi thêm thành viên", () => {
  it("gợi ý tên c3mq.nguyenvanan, trùng thì thêm số, đăng nhập được bằng mật khẩu mặc định", async () => {
    const { tienToTruong, goiYTenDangNhap } = await import("@/lib/dinh-dang");
    expect(tienToTruong("Trường THPT Minh Quang")).toBe("c3mq");
    expect(goiYTenDangNhap("c3mq", "Nguyễn Văn Đức")).toBe("c3mq.nguyenvanduc");
    const a = await nh.themCoDo(ptA, { lopId: lop[0].id, hoTen: "Nguyễn Văn An", taoMoi: { tenDangNhap: "c3mq.nguyenvanan", matKhau: "c3mq@2026" } });
    await expect(nh.themCoDo(ptA, { lopId: lop[1].id, hoTen: "Người Lạ" })).rejects.toThrow(/không có trong danh sách/);
    const b = await nh.themCoDo(ptA, { lopId: lop[2].id, hoTen: "Nguyễn Văn An", taoMoi: { tenDangNhap: "c3mq.nguyenvanan", matKhau: "c3mq@2026" } });
    const tt = A.ma.toLowerCase();
    expect([a.tenDangNhap, b.tenDangNhap]).toEqual([`${tt}.c3mq.nguyenvanan`, `${tt}.c3mq.nguyenvanan2`]);
    const dn = await dangNhapLai("", `${tt}.c3mq.nguyenvanan`, "c3mq@2026");
    expect(dn.phien.nguoiDung.phaiDoiMk).toBe(true);
    expect(dn.phien.vaiTro.map((v) => v.vaiTro)).toEqual(["CO_DO"]);
  });
});

describe("Học kỳ", () => {
  it("mặc định HK1 = 18 tuần đầu; khai báo tay được; phân công HK theo ngày học kỳ", async () => {
    expect(nh.hocKyMacDinh("2026-09-07", "2027-05-30")).toEqual({ hk1Tu: "2026-09-07", hk1Den: "2027-01-10", hk2Tu: "2027-01-11", hk2Den: "2027-05-30" });
    const n = (await nh.danhSachNamHoc(ptA))[0];
    expect(n.hocKy?.hk1Den).toBe("2027-01-10");
    await expect(nh.suaNamHoc(ptA, n.id, { tuNgay: n.tuNgay, denNgay: n.denNgay, cheDoCham: n.cheDoCham, hk1Tu: "2026-09-07", hk1Den: "2027-01-20", hk2Tu: "2027-01-15", hk2Den: "2027-05-30" }))
      .rejects.toThrow(/Học kỳ 2 phải bắt đầu sau/);
    await nh.suaNamHoc(ptA, n.id, { tuNgay: n.tuNgay, denNgay: n.denNgay, cheDoCham: n.cheDoCham, hk1Tu: "2026-09-07", hk1Den: "2026-12-27", hk2Tu: "2026-12-28", hk2Den: "2027-05-30" });
    const t = await cd.danhSachTuanNhap(ptA);
    expect((await cd.sinhPhanCongTheoPhamVi(ptA, "HK1", t[0].id)).soTuan).toBe(16);
  });
});

describe("Barem chia phần", () => {
  it("Nền nếp và Học tập có STT riêng; tiêu chí mặc định là Nền nếp", async () => {
    await nh.luuTieuChi(dtA, { stt: "1", ten: "Đi học muộn", noiDung: "", diem: "-2", ghiChu: "" });
    await nh.luuTieuChi(dtA, { phan: "HOC_TAP", stt: "1", ten: "Điểm 9-10", noiDung: "", diem: "1", ghiChu: "" });
    await nh.nhapNhieuTieuChi(dtA, "2\tĐiểm dưới 5\t\t-1", null, "HOC_TAP");
    const ds = await nh.danhSachTieuChi(ptA);
    expect(ds.map((t) => [t.phan, t.stt, t.ten])).toEqual([
      ["NEN_NEP", 1, "Đi học muộn"], ["HOC_TAP", 1, "Điểm 9-10"], ["HOC_TAP", 2, "Điểm dưới 5"],
    ]);
  });
});

describe("Giáo viên: chống trùng, xóa, Excel", () => {
  it("CCCD bắt buộc; trùng CCCD bỏ qua; thêm một người đủ thông tin; xóa người nhập nhầm; cập nhật theo file", async () => {
    await expect(gv.themNhieuGiaoVien(ptA, "Ai Đó; ; Toán")).rejects.toThrow(/CCCD/);
    const r = await gv.themNhieuGiaoVien(ptA, "nguyễn văn  an; 001080000001; Toán\nPhạm Thu Hà; 001080000009; Hóa học");
    expect(r).toEqual({ them: 1, boQua: ["nguyễn văn an"] });
    await expect(gv.themGiaoVien(ptA, { hoTen: "Hà Trùng", cccd: "001080000009", mon: "Sử", dienThoai: "0911111111" })).rejects.toThrow(/đã là của/);
    await expect(gv.themGiaoVien(ptA, { hoTen: "Thiếu Môn", cccd: "001080000010", mon: "", dienThoai: "0911111111" })).rejects.toThrow(/môn/);
    expect(await gv.themGiaoVien(ptA, { hoTen: "Vũ Lan", cccd: "1080000010", mon: "Sử", dienThoai: "0911111111" })).toBe("Vũ Lan");
    expect((await gv.danhSachGiaoVien(ptA)).find((g) => g.hoTen === "Vũ Lan")!.cccd).toBe("001080000010");
    const ha = (await gv.danhSachGiaoVien(ptA)).find((g) => g.hoTen === "Phạm Thu Hà")!;
    await expect(gv.suaGiaoVien(ptA, ha.id, { hoTen: "Phạm Thu Hà", cccd: "001080000001", mon: "", dienThoai: "", dangDung: true })).rejects.toThrow(/đã là của/);
    expect(await gv.xoaGiaoVien(ptA, ha.id)).toMatch(/Đã xóa/);
    const buf = await gv.xuatExcelGiaoVien(ptA);
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.worksheets[0];
    expect(ws.getRow(1).getCell(3).value).toBe("CCCD");
    // Cột CCCD trống thì báo lỗi; điền đủ thì cập nhật được
    for (let r = 2; r <= ws.rowCount; r++) if (!ws.getRow(r).getCell(3).value) ws.getRow(r).getCell(3).value = `00108000${String(100 + r).padStart(4, "0")}`;
    ws.addRow([99, "Đỗ Minh Khôi", "", "Tin học", "0987654321"]);
    await expect(gv.nhapExcelGiaoVien(ptA, (await wb.xlsx.writeBuffer()) as ArrayBuffer)).rejects.toThrow(/CCCD/);
    ws.getRow(ws.rowCount).getCell(3).value = "001080000099";
    ws.getRow(2).getCell(4).value = "Toán học";
    const kq = await gv.nhapExcelGiaoVien(ptA, (await wb.xlsx.writeBuffer()) as ArrayBuffer);
    expect(kq.them).toBe(1);
    expect(kq.capNhat).toBeGreaterThanOrEqual(1);
    ws.addRow([100, "Đỗ Minh Khôi", "001080000099", "", ""]);
    await expect(gv.nhapExcelGiaoVien(ptA, (await wb.xlsx.writeBuffer()) as ArrayBuffer)).rejects.toThrow(/trùng CCCD với dòng/);
  });
});
