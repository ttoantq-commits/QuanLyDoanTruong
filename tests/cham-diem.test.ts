import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import * as nh from "@/lib/services/nam-hoc";
import * as cd from "@/lib/services/cham-diem";
import { taoTaiKhoan } from "@/lib/services/tai-khoan";
import { doiMatKhau, type PhienTruong } from "@/lib/services/xac-thuc";
import { admin, dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, B: T;
let ptA: PhienTruong, cd1: PhienTruong, cd2: PhienTruong, bghA: PhienTruong, ptB: PhienTruong, dtB: PhienTruong;
let lopA: nh.Lop[], tuanA: string, tuanA2: string, tuanB: string, lopB: nh.Lop[];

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
  ptA = await taoNguoi(A, "ptA", ["PHU_TRACH"]);
  cd1 = await taoNguoi(A, "codo1", ["CO_DO"]);
  cd2 = await taoNguoi(A, "codo2", ["CO_DO"]);
  bghA = await taoNguoi(A, "bghA", ["BGH"]);
  ptB = await taoNguoi(B, "ptB", ["PHU_TRACH"]);
  dtB = await taoNguoi(B, "dtB", ["DOAN_TRUONG"]);

  await nh.taoNamHoc(ptA, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
  await nh.taoNamHoc(ptB, { ten: "2026-2027", tuNgay: "2026-09-05", denNgay: "2027-05-31", cheDoCham: "THEO_TIEU_CHI", hienTai: true });
  ptA = await lamMoi(ptA, A); cd1 = await lamMoi(cd1, A); cd2 = await lamMoi(cd2, A); bghA = await lamMoi(bghA, A);
  ptB = await lamMoi(ptB, B); dtB = await lamMoi(dtB, B);

  await nh.taoNhieuLop(ptA, "10A1\n10A2\n11A1\n12A1");
  lopA = await nh.danhSachLop(ptA);
  tuanA = await nh.themTuan(ptA, { soTuan: "1", tuNgay: "2026-09-07", denNgay: "2026-09-13" });
  tuanA2 = await nh.themTuan(ptA, { soTuan: "2", tuNgay: "2026-09-14", denNgay: "2026-09-20" });
  await nh.themCoDo(ptA, { lopId: lopA[0].id, hoTen: "Học sinh 1", nguoiDungId: cd1.nguoiDung.id });
  await nh.themCoDo(ptA, { lopId: lopA[1].id, hoTen: "Học sinh 2", nguoiDungId: cd2.nguoiDung.id });

  await nh.taoNhieuLop(ptB, "6A\n6B\n7A");
  lopB = await nh.danhSachLop(ptB);
  tuanB = await nh.themTuan(ptB, { soTuan: "1", tuNgay: "2026-09-07", denNgay: "2026-09-13" });
});
afterAll(async () => { await dongPool(); });

describe("Tiện ích điểm", () => {
  it("cộng điểm theo phần trăm, không sai số dấu phẩy động", () => {
    expect(cd.tuXu(cd.sangXu("0.1") + cd.sangXu("0.2"))).toBe("0.3");
    expect(cd.tuXu(cd.sangXu("-2.5") * 3 + cd.sangXu("10"))).toBe("2.5");
    expect(cd.tuXu(cd.sangXu("-0.05"))).toBe("-0.05");
    expect(cd.tuXu(cd.sangXu("9.10"))).toBe("9.1");
    expect(cd.tuXu(0)).toBe("0");
  });
  it("xoay vòng: không lớp nào tự chấm, mỗi lớp bị chấm đúng 1 lần, đổi theo tuần", () => {
    for (const n of [2, 3, 5, 12]) {
      for (let w = 1; w <= 2 * n; w++) {
        const cap = cd.xoayVong(n, w);
        expect(cap.every(([i, j]) => i !== j)).toBe(true);
        expect(new Set(cap.map(([, j]) => j)).size).toBe(n);
      }
    }
    expect(cd.xoayVong(5, 1)).not.toEqual(cd.xoayVong(5, 2));
    expect(cd.xoayVong(1, 1)).toEqual([]);
  });
});

describe("Phân công", () => {
  it("PT sinh phân công xoay vòng; sinh lại thì thay phân công cũ; cờ đỏ không sinh được", async () => {
    await expect(cd.sinhPhanCong(cd1, tuanA)).rejects.toThrow(/quyền/);
    expect(await cd.sinhPhanCong(ptA, tuanA)).toBe(4);
    expect(await cd.sinhPhanCong(ptA, tuanA)).toBe(4);
    const ds = await cd.danhSachPhanCong(ptA, tuanA);
    expect(ds.length).toBe(4);
    // tuần 1, n = 4: k = 1 % 3 + 1 = 2 → 10A1 chấm 11A1
    expect(ds.find((x) => x.tenLopCham === "10A1")?.tenLopBiCham).toBe("11A1");
    expect(ds.every((x) => x.loai === "XOAY_VONG")).toBe(true);
  });
  it("sửa tay phải có lý do, không tự chấm mình", async () => {
    await expect(cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[3].id, lopChamId: lopA[0].id, lyDo: " " })).rejects.toThrow(/lý do/);
    await expect(cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[0].id, lopChamId: lopA[0].id, lyDo: "x" })).rejects.toThrow(/tự chấm/);
    await cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[3].id, lopChamId: lopA[0].id, lyDo: "Lớp 11A1 đi trại" });
    const ds = await cd.danhSachPhanCong(ptA, tuanA);
    expect(ds.filter((x) => x.tenLopCham === "10A1").map((x) => x.tenLopBiCham).sort()).toEqual(["11A1", "12A1"]);
    expect(ds.find((x) => x.tenLopBiCham === "12A1")).toMatchObject({ loai: "SUA_TAY", lyDo: "Lớp 11A1 đi trại" });
  });
});

describe("Nhập điểm tổng", () => {
  it("cờ đỏ chỉ thấy và nhập được lớp được phân công", async () => {
    const b1 = await cd.bangNhapDiem(cd1, tuanA);
    expect(b1.dong.map((d) => d.tenLop).sort()).toEqual(["11A1", "12A1"]);
    expect(b1.dong.every((d) => d.duocNhap)).toBe(true);
    await cd.luuDiem(cd1, { tuanId: tuanA, lopId: lopA[2].id, tinhTrang: "CO_DIEM", diem: "9,5" });
    await expect(cd.luuDiem(cd1, { tuanId: tuanA, lopId: lopA[1].id, tinhTrang: "CO_DIEM", diem: "9" })).rejects.toThrow(/không được phân công/);
    await expect(cd.luuDiem(bghA, { tuanId: tuanA, lopId: lopA[1].id, tinhTrang: "CO_DIEM", diem: "9" })).rejects.toThrow(/quyền/);
    // BGH xem được hết nhưng không nhập
    const bb = await cd.bangNhapDiem(bghA, tuanA);
    expect(bb.dong.length).toBe(4);
    expect(bb.dong.some((d) => d.duocNhap)).toBe(false);
  });
  it("ô trống ≠ 0; tối đa 2 chữ số thập phân; không chấm phải có lý do", async () => {
    await expect(cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[0].id, tinhTrang: "CO_DIEM", diem: "" })).rejects.toThrow(/số 0/);
    await expect(cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[0].id, tinhTrang: "CO_DIEM", diem: "8.123" })).rejects.toThrow(/2 chữ số/);
    expect(await cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[0].id, tinhTrang: "CO_DIEM", diem: "0" })).toBe("0");
    await expect(cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[1].id, tinhTrang: "KHONG_CHAM", lyDo: "" })).rejects.toThrow(/lý do/);
    expect(await cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[1].id, tinhTrang: "KHONG_CHAM", lyDo: "Lớp đi tham quan" })).toBeNull();
    const b = await cd.bangNhapDiem(ptA, tuanA);
    expect(b.dong.map((d) => [d.tenLop, d.diem?.tinhTrang ?? null, d.diem?.diem ?? null])).toEqual([
      ["10A1", "CO_DIEM", "0"], ["10A2", "KHONG_CHAM", null], ["11A1", "CO_DIEM", "9.5"], ["12A1", null, null],
    ]);
  });
  it("ngoài ngưỡng phải xác nhận lần 2 và được ghi lại", async () => {
    await nh.luuNguong(ptA, { cheDoCham: "NHAP_TONG", toiThieu: "5", toiDa: "10" });
    await expect(cd.luuDiem(cd1, { tuanId: tuanA, lopId: lopA[3].id, tinhTrang: "CO_DIEM", diem: "12" })).rejects.toBeInstanceOf(cd.CanXacNhan);
    expect(await cd.luuDiem(cd1, { tuanId: tuanA, lopId: lopA[3].id, tinhTrang: "CO_DIEM", diem: "12", xacNhanNgoaiNguong: true })).toBe("12");
    const d = (await cd.bangNhapDiem(ptA, tuanA)).dong.find((x) => x.tenLop === "12A1")!;
    expect(d.diem?.ngoaiNguong).toBe(true);
  });
  it("sửa điểm giữ lịch sử; xóa đưa về chưa nhập", async () => {
    await cd.luuDiem(cd1, { tuanId: tuanA, lopId: lopA[2].id, tinhTrang: "CO_DIEM", diem: "8", uuDiem: "Sạch sẽ" });
    await cd.xoaDiem(cd1, { tuanId: tuanA, lopId: lopA[3].id });
    const b = await cd.bangNhapDiem(ptA, tuanA);
    expect(b.dong.find((x) => x.tenLop === "11A1")?.diem).toMatchObject({ diem: "8", uuDiem: "Sạch sẽ" });
    expect(b.dong.find((x) => x.tenLop === "12A1")?.diem).toBeNull();
    const a = await admin();
    const r = await a.query(`SELECT diem::text, huy_luc IS NOT NULL AS huy FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 ORDER BY id`, [tuanA, lopA[2].id]);
    expect(r.rows).toEqual([{ diem: "9.5", huy: true }, { diem: "8", huy: false }]);
    await a.end();
  });
  it("tuần đã chốt thì không nhập/sửa được; tuần chưa phân công thì cờ đỏ không thấy lớp nào", async () => {
    const a = await admin();
    await a.query(`UPDATE tuan SET trang_thai = 'DA_CHOT' WHERE id = $1`, [tuanA]);
    await a.end();
    await expect(cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[3].id, tinhTrang: "CO_DIEM", diem: "7" })).rejects.toThrow(/đã chốt/);
    await expect(cd.sinhPhanCong(ptA, tuanA)).rejects.toThrow(/đã chốt/);
    expect((await cd.bangNhapDiem(ptA, tuanA)).dong.some((d) => d.duocNhap)).toBe(false);
    expect((await cd.bangNhapDiem(cd1, tuanA2)).dong).toEqual([]);
  });
  it("trường khác không thấy tuần/lớp của trường A", async () => {
    await expect(cd.bangNhapDiem(ptB, tuanA)).rejects.toThrow(/Không tìm thấy tuần/);
    await expect(cd.luuDiem(ptB, { tuanId: tuanB, lopId: lopA[0].id, tinhTrang: "CO_DIEM", diem: "5" })).rejects.toThrow();
  });
});

describe("Chấm theo tiêu chí", () => {
  it("điểm = điểm gốc + Σ số lần × điểm tiêu chí; điểm tiêu chí được chụp lại", async () => {
    const t1 = await nh.luuTieuChi(dtB, { stt: "1", ten: "Đi trễ", noiDung: "", diem: "-2", ghiChu: "" });
    const t2 = await nh.luuTieuChi(dtB, { stt: "2", ten: "Việc tốt", noiDung: "", diem: "1,5", ghiChu: "" });
    await cd.luuDiemGoc(dtB, "100");
    const kq = await cd.luuDiem(dtB, {
      tuanId: tuanB, lopId: lopB[0].id, tinhTrang: "CO_DIEM",
      chiTiet: [{ tieuChiId: t1, soLan: "3" }, { tieuChiId: t2, soLan: "1" }, { tieuChiId: t2.replace(/\d$/, "9"), soLan: "" }],
    });
    expect(kq).toBe("95.5");
    // Không vi phạm gì = đúng điểm gốc
    expect(await cd.luuDiem(dtB, { tuanId: tuanB, lopId: lopB[1].id, tinhTrang: "CO_DIEM", chiTiet: [] })).toBe("100");
    await nh.luuTieuChi(dtB, { id: t1, stt: "1", ten: "Đi học trễ", noiDung: "", diem: "-5", ghiChu: "" });
    const b = await cd.bangNhapDiem(ptB, tuanB);
    expect(b.cheDoCham).toBe("THEO_TIEU_CHI");
    const d = b.dong.find((x) => x.lopId === lopB[0].id)!;
    expect(d.diem?.diem).toBe("95.5");
    expect(d.diem?.chiTiet).toEqual([
      { tieuChiId: t1, ten: "Đi trễ", soLan: 3, diem: "-2" },
      { tieuChiId: t2, ten: "Việc tốt", soLan: 1, diem: "1.5" },
    ]);
    await expect(cd.luuDiem(dtB, { tuanId: tuanB, lopId: lopB[2].id, tinhTrang: "CO_DIEM", chiTiet: [{ tieuChiId: t1, soLan: "1.5" }] })).rejects.toThrow(/nguyên/);
  });
});
