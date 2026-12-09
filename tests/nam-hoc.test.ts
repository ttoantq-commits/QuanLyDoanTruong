import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import * as nh from "@/lib/services/nam-hoc";
import { taoTaiKhoan } from "@/lib/services/tai-khoan";
import { docPhien, type PhienTruong } from "@/lib/services/xac-thuc";
import { admin, dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";
import { doiMatKhau } from "@/lib/services/xac-thuc";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, B: T;
let ptA: PhienTruong, ptB: PhienTruong, dtA: PhienTruong, cdA: PhienTruong;

async function taoNguoi(t: T, ten: string, vaiTro: string[]) {
  const { matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: ten, hoTen: ten.toUpperCase(), vaiTro });
  const p1 = await dangNhapLai(t.ma, ten, matKhauTam);
  await doiMatKhau(p1.phien, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
  return (await dangNhapLai(t.ma, ten, "MatKhau12345")).phien;
}
/** Đọc lại phiên để thấy năm học hiện tại mới. */
async function lamMoi(p: PhienTruong, t: T) {
  return (await dangNhapLai(t.ma, p.nguoiDung.tenDangNhap, "MatKhau12345")).phien;
}

beforeAll(async () => {
  const q = await taoQtht();
  A = await taoTruongVaQtt(q.phien);
  B = await taoTruongVaQtt(q.phien);
  ptA = await taoNguoi(A, "ptA", ["PHU_TRACH"]);
  dtA = await taoNguoi(A, "dtA", ["DOAN_TRUONG"]);
  cdA = await taoNguoi(A, "cdA", ["CO_DO"]);
  ptB = await taoNguoi(B, "ptB", ["PHU_TRACH"]);
  void docPhien;
});
afterAll(async () => { await dongPool(); });

describe("Năm học", () => {
  it("chỉ PT tạo được; tên phải dạng 2026-2027 liên tiếp; mỗi trường một năm hiện tại", async () => {
    await expect(nh.taoNamHoc(dtA, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG" })).rejects.toThrow(/quyền/);
    await expect(nh.taoNamHoc(ptA, { ten: "2026-2028", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG" })).rejects.toThrow(/lớn hơn năm trước 1/);
    await nh.taoNamHoc(ptA, { ten: "2025-2026", tuNgay: "2025-09-05", denNgay: "2026-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
    await nh.taoNamHoc(ptA, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
    const ds = await nh.danhSachNamHoc(ptA);
    expect(ds.filter((x) => x.hienTai).map((x) => x.ten)).toEqual(["2026-2027"]);
    await expect(nh.taoNamHoc(ptA, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG" })).rejects.toMatchObject({ constraint: "nam_hoc_ten_uq" });
    // Trường B tạo cùng tên năm học vẫn được, và không thấy năm học của A
    await nh.taoNamHoc(ptB, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "THEO_TIEU_CHI", hienTai: true });
    expect((await nh.danhSachNamHoc(ptB)).map((x) => x.ten)).toEqual(["2026-2027"]);
    ptA = await lamMoi(ptA, A); dtA = await lamMoi(dtA, A); cdA = await lamMoi(cdA, A); ptB = await lamMoi(ptB, B);
    expect(ptA.namHoc?.ten).toBe("2026-2027");
  });
});

describe("Lớp", () => {
  it("tạo nhiều lớp một lần, tự đoán khối, kèm sĩ số; trùng tên bị từ chối và không ghi gì", async () => {
    expect(await nh.taoNhieuLop(ptA, "10A1;42\n10A2 40\n11B1\n12C1")).toBe(4);
    const ds = await nh.danhSachLop(ptA);
    expect(ds.map((l) => [l.ten, l.khoi, l.siSo])).toEqual([["10A1", 10, 42], ["10A2", 10, 40], ["11B1", 11, null], ["12C1", 12, null]]);
    await expect(nh.taoNhieuLop(ptA, "10A3\n10a1")).rejects.toThrow(/10a1.*đã có/);
    expect((await nh.danhSachLop(ptA)).length).toBe(4);
    await expect(nh.taoNhieuLop(ptA, "10A5\n10A5")).rejects.toThrow(/lặp/);
  });
  it("trường B không thấy lớp của A và không sửa được lớp của A", async () => {
    expect(await nh.danhSachLop(ptB)).toEqual([]);
    const idA = (await nh.danhSachLop(ptA))[0].id;
    await expect(nh.suaLop(ptB, idA, { ten: "X", siSo: "", dangDung: true })).rejects.toThrow(/Không tìm thấy/);
  });
});

describe("Tuần", () => {
  it("tạo năm học là tự sinh tuần Thứ Hai–Chủ nhật trong năm học; chạy lại không sinh trùng", async () => {
    const ds = await nh.danhSachTuan(ptA);
    expect(ds[0]).toMatchObject({ soTuan: 1, ten: "Tuần 1", tuNgay: "2026-09-07", denNgay: "2026-09-13" }); // 05/09/2026 là Thứ Bảy → Thứ Hai đầu tiên 07/09
    for (const t of ds) expect(new Date(t.tuNgay + "T00:00:00Z").getUTCDay()).toBe(1);
    expect(ds.at(-1)).toMatchObject({ tuNgay: "2027-05-31", denNgay: "2027-06-06" }); // 31/05/2027 là Thứ Hai
    expect(ds.length).toBe(39);
    expect(nh.tuanTuDong("2026-09-07", "2026-09-20").map((t) => t.tuNgay)).toEqual(["2026-09-07", "2026-09-14"]);
    expect(await nh.sinhTuan(ptA)).toBe(0);
  });
  it("tuần chồng ngày bị từ chối; hủy tuần rồi sinh lại", async () => {
    await expect(nh.themTuan(ptA, { soTuan: "50", tuNgay: "2026-09-02", denNgay: "2026-09-08" })).rejects.toMatchObject({ code: "23P01" });
    const ds = await nh.danhSachTuan(ptA);
    await nh.huyTuan(ptA, ds.at(-1)!.id);
    expect((await nh.danhSachTuan(ptA)).length).toBe(ds.length - 1);
    expect(await nh.sinhTuan(ptA)).toBe(1);
  });
});

describe("Đợt", () => {
  it("các đợt được dùng chung tuần; hủy đợt bỏ tuần khỏi đợt", async () => {
    const t = await nh.danhSachTuan(ptA);
    const d1 = await nh.luuDot(ptA, { ten: "Đợt 1", tuanIds: [t[0].id, t[1].id, t[2].id] });
    await nh.luuDot(ptA, { id: d1, ten: "Đợt 1", tuanIds: [t[0].id, t[1].id] });
    await nh.luuDot(ptA, { ten: "Đợt 2", tuanIds: [t[0].id, t[1].id, t[2].id, t[3].id] });
    expect((await nh.danhSachDot(ptA)).map((d) => [d.ten, d.tuanIds.length])).toEqual([["Đợt 1", 2], ["Đợt 2", 4]]);
    const t2 = await nh.danhSachTuan(ptA);
    expect(t2.length).toBe(t.length);
    expect(t2[0].tenDot).toBe("Đợt 1, Đợt 2");
    await expect(nh.huyTuan(ptA, t[0].id)).rejects.toThrow(/thuộc Đợt 1, Đợt 2/);
    await nh.huyDot(ptA, d1);
    await nh.luuDot(ptA, { ten: "Đợt 1 mới", tuanIds: [t[0].id] });
  });
  it("PT trường B không gắn được tuần của trường A vào đợt", async () => {
    const t = await nh.danhSachTuan(ptA);
    await expect(nh.luuDot(ptB, { ten: "X", tuanIds: [t[5].id] })).rejects.toThrow(/không thuộc năm học/);
  });
});

describe("Cờ đỏ, ngưỡng", () => {
  it("thêm cờ đỏ gắn tài khoản có vai trò Cờ đỏ; tài khoản không phải cờ đỏ bị từ chối", async () => {
    const lop = await nh.danhSachLop(ptA);
    await nh.themCoDo(ptA, { lopId: lop[0].id, hoTen: "Nguyễn Văn A", nguoiDungId: cdA.nguoiDung.id });
    await expect(nh.themCoDo(ptA, { lopId: lop[0].id, hoTen: "B", nguoiDungId: dtA.nguoiDung.id })).rejects.toThrow(/không có vai trò Cờ đỏ/);
    await nh.themCoDo(ptA, { lopId: lop[1].id, hoTen: "Trần Thị B" });
    expect((await nh.danhSachCoDo(ptA)).map((c) => [c.tenLop, c.hoTen, c.tenDangNhap])).toEqual([["10A1", "Nguyễn Văn A", `${ptA.truong.ma.toLowerCase()}.cdA`], ["10A2", "Trần Thị B", null]]);
  });
  it("ngưỡng: được để trống, nhận dấu phẩy, tối thiểu ≤ tối đa, tối đa 2 chữ số thập phân", async () => {
    await nh.luuNguong(ptA, { cheDoCham: "NHAP_TONG", toiThieu: "50,5", toiDa: "" });
    expect((await nh.layNguong(ptA)).NHAP_TONG).toEqual({ toiThieu: "50.5", toiDa: null });
    await expect(nh.luuNguong(ptA, { cheDoCham: "NHAP_TONG", toiThieu: "90", toiDa: "80" })).rejects.toThrow(/nhỏ hơn hoặc bằng/);
    await expect(nh.luuNguong(ptA, { cheDoCham: "NHAP_TONG", toiThieu: "1.234", toiDa: "" })).rejects.toThrow(/2 chữ số/);
    await nh.luuNguong(ptA, { cheDoCham: "NHAP_TONG", toiThieu: "", toiDa: "100" });
    expect((await nh.layNguong(ptA)).NHAP_TONG).toEqual({ toiThieu: null, toiDa: "100" });
  });
});

describe("Tiêu chí (Q15)", () => {
  it("Đoàn trường nhập tiêu chí: STT, Tên, Nội dung, Điểm âm/dương, Ghi chú", async () => {
    await nh.luuTieuChi(dtA, { stt: "1", ten: "Đi học muộn", noiDung: "Mỗi học sinh đi muộn", diem: "-2", ghiChu: "Tính theo lượt" });
    await nh.luuTieuChi(ptA, { stt: "2", ten: "Việc tốt", noiDung: "", diem: "5,5", ghiChu: "" });
    const ds = await nh.danhSachTieuChi(ptA);
    expect(ds.map((x) => [x.stt, x.ten, x.diem, x.ghiChu])).toEqual([[1, "Đi học muộn", "-2", "Tính theo lượt"], [2, "Việc tốt", "5.5", null]]);
  });
  it("từ chối: trùng STT, điểm 0, quá 2 chữ số thập phân, vai trò Cờ đỏ", async () => {
    await expect(nh.luuTieuChi(dtA, { stt: "1", ten: "X", noiDung: "", diem: "1", ghiChu: "" })).rejects.toThrow(/STT 1 đã có/);
    await expect(nh.luuTieuChi(dtA, { stt: "3", ten: "X", noiDung: "", diem: "0", ghiChu: "" })).rejects.toThrow(/khác 0/);
    await expect(nh.luuTieuChi(dtA, { stt: "3", ten: "X", noiDung: "", diem: "1.005", ghiChu: "" })).rejects.toThrow(/2 chữ số/);
    await expect(nh.luuTieuChi(cdA, { stt: "3", ten: "X", noiDung: "", diem: "1", ghiChu: "" })).rejects.toThrow(/quyền/);
  });
  it("ngừng dùng thì STT được dùng lại; dán nhiều dòng từ Excel: lỗi một dòng thì không ghi dòng nào", async () => {
    const ds = await nh.danhSachTieuChi(ptA);
    await nh.datDungTieuChi(dtA, ds[0].id, false);
    await nh.luuTieuChi(dtA, { stt: "1", ten: "Đi học muộn (mới)", noiDung: "", diem: "-3", ghiChu: "" });
    await expect(nh.nhapNhieuTieuChi(dtA, "10\tA\t\t1\n11\tB\t\tabc")).rejects.toThrow(/Dòng 2/);
    expect((await nh.danhSachTieuChi(ptA, true)).length).toBe(2);
    expect(await nh.nhapNhieuTieuChi(dtA, "10\tVệ sinh bẩn\tLớp bẩn\t-5\tGhi chú\n11\tHoa điểm 10\t\t1")).toBe(2);
    expect((await nh.danhSachTieuChi(ptA, true)).map((x) => x.stt)).toEqual([1, 2, 10, 11]);
  });
  it("trường B không thấy tiêu chí của A", async () => {
    expect(await nh.danhSachTieuChi(ptB)).toEqual([]);
    const db = await admin();
    const n = (await db.query(`SELECT count(*)::int AS n FROM tieu_chi WHERE truong_id = $1`, [A.truongId])).rows[0].n;
    await db.end();
    expect(n).toBe(5);
  });
});
