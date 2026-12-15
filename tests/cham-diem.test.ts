import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dongPool, giaoDich } from "@/lib/db";
import { nguCanh } from "@/lib/services/phan-quyen";
import * as nh from "@/lib/services/nam-hoc";
import * as cd from "@/lib/services/cham-diem";
import * as hs from "@/lib/services/hoc-sinh";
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
  [tuanA, tuanA2] = (await nh.danhSachTuan(ptA)).map((t) => t.id);
  await nh.themCoDo(ptA, { lopId: lopA[0].id, hoTen: "Học sinh 1", nguoiDungId: cd1.nguoiDung.id });
  await nh.themCoDo(ptA, { lopId: lopA[1].id, hoTen: "Học sinh 2", nguoiDungId: cd2.nguoiDung.id });

  await nh.taoNhieuLop(ptB, "6A\n6B\n7A");
  lopB = await nh.danhSachLop(ptB);
  tuanB = (await nh.danhSachTuan(ptB))[0].id;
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
    // Tuần 1: lớp i kiểm tra lớp i+1, lớp cuối kiểm tra lớp đầu; tuần 2: i kiểm tra i+2.
    expect(cd.xoayVong(4, 1)).toEqual([[0, 1], [1, 2], [2, 3], [3, 0]]);
    expect(cd.xoayVong(4, 2)).toEqual([[0, 2], [1, 3], [2, 0], [3, 1]]);
    expect(cd.xoayVong(4, 4)).toEqual(cd.xoayVong(4, 1)); // hết vòng (n − 1 tuần) thì quay lại, bỏ bước tự kiểm tra
  });
});

describe("Phân công", () => {
  it("PT sinh phân công xoay vòng; sinh lại thì thay phân công cũ; cờ đỏ không sinh được", async () => {
    await expect(cd.sinhPhanCong(cd1, tuanA)).rejects.toThrow(/quyền/);
    expect(await cd.sinhPhanCong(ptA, tuanA)).toBe(4);
    expect(await cd.sinhPhanCong(ptA, tuanA)).toBe(4);
    const ds = await cd.danhSachPhanCong(ptA, tuanA);
    expect(ds.length).toBe(4);
    // thứ tự xoay 10A1, 10A2, 11A1, 12A1; tuần 1: mỗi lớp kiểm tra lớp liền sau, lớp cuối quay về đầu
    expect(ds.map((x) => [x.tenLopCham, x.tenLopBiCham])).toEqual([["10A1", "10A2"], ["10A2", "11A1"], ["11A1", "12A1"], ["12A1", "10A1"]]);
    expect(ds.every((x) => x.loai === "XOAY_VONG")).toBe(true);
  });
  it("sửa tay phải có lý do, không tự chấm mình", async () => {
    await expect(cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[3].id, lopChamId: lopA[0].id, lyDo: " " })).rejects.toThrow(/lý do/);
    await expect(cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[0].id, lopChamId: lopA[0].id, lyDo: "x" })).rejects.toThrow(/tự chấm/);
    // Một lớp cờ đỏ chỉ kiểm tra một lớp: 10A1 đang kiểm tra 10A2 → không giao thêm 11A1.
    await expect(cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[2].id, lopChamId: lopA[0].id, lyDo: "Lớp 12A1 đi trại" })).rejects.toThrow(/chỉ kiểm tra 1 lớp/);
    // CSDL cũng chặn khi chèn thẳng.
    await expect(giaoDich(nguCanh(ptA), (c) => c.query(
      `INSERT INTO phan_cong (truong_id, nam_hoc_id, tuan_id, lop_cham_id, lop_bi_cham_id, loai, ly_do, nguoi_cap_id) VALUES ($1,$2,$3,$4,$5,'SUA_TAY','x',$6)`,
      [ptA.truong.id, ptA.namHoc!.id, tuanA, lopA[0].id, lopA[2].id, ptA.nguoiDung.id]))).rejects.toThrow(/một lớp/);
    await cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[1].id, lopChamId: "", lyDo: "Đổi lịch" });
    await cd.doiPhanCong(ptA, { tuanId: tuanA, lopBiChamId: lopA[2].id, lopChamId: lopA[0].id, lyDo: "Lớp 12A1 đi trại" });
    const ds = await cd.danhSachPhanCong(ptA, tuanA);
    expect(ds.filter((x) => x.tenLopCham === "10A1").map((x) => x.tenLopBiCham)).toEqual(["11A1"]);
    expect(ds.find((x) => x.tenLopBiCham === "11A1")).toMatchObject({ loai: "SUA_TAY", lyDo: "Lớp 12A1 đi trại" });
  });
});

describe("Nhập điểm tổng", () => {
  it("cờ đỏ chỉ thấy và nhập được lớp được phân công", async () => {
    const b1 = await cd.bangNhapDiem(cd1, tuanA);
    expect(b1.dong.map((d) => d.tenLop).sort()).toEqual(["11A1"]);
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
    await expect(cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[3].id, tinhTrang: "CO_DIEM", diem: "12" })).rejects.toBeInstanceOf(cd.CanXacNhan);
    expect(await cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[3].id, tinhTrang: "CO_DIEM", diem: "12", xacNhanNgoaiNguong: true })).toBe("12");
    const d = (await cd.bangNhapDiem(ptA, tuanA)).dong.find((x) => x.tenLop === "12A1")!;
    expect(d.diem?.ngoaiNguong).toBe(true);
  });
  it("sửa điểm giữ lịch sử; xóa đưa về chưa nhập", async () => {
    await cd.luuDiem(cd1, { tuanId: tuanA, lopId: lopA[2].id, tinhTrang: "CO_DIEM", diem: "8", uuDiem: "Sạch sẽ" });
    await cd.xoaDiem(ptA, { tuanId: tuanA, lopId: lopA[3].id });
    const b = await cd.bangNhapDiem(ptA, tuanA);
    expect(b.dong.find((x) => x.tenLop === "11A1")?.diem).toMatchObject({ diem: "8", uuDiem: "Sạch sẽ" });
    expect(b.dong.find((x) => x.tenLop === "12A1")?.diem).toBeNull();
    const a = await admin();
    const r = await a.query(`SELECT diem::text, huy_luc IS NOT NULL AS huy FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 ORDER BY id`, [tuanA, lopA[2].id]);
    expect(r.rows).toEqual([{ diem: "9.5", huy: true }, { diem: "8", huy: false }]);
    await a.end();
  });
  it("tuần đã chốt thì không nhập/sửa được; tuần chưa phân công thì hệ thống tự xoay vòng", async () => {
    const a = await admin();
    await a.query(`UPDATE tuan SET trang_thai = 'DA_CHOT' WHERE id = $1`, [tuanA]);
    await a.end();
    await expect(cd.luuDiem(ptA, { tuanId: tuanA, lopId: lopA[3].id, tinhTrang: "CO_DIEM", diem: "7" })).rejects.toThrow(/đã chốt/);
    await expect(cd.sinhPhanCong(ptA, tuanA)).rejects.toThrow(/đã chốt/);
    expect((await cd.bangNhapDiem(ptA, tuanA)).dong.some((d) => d.duocNhap)).toBe(false);
    const tu = await cd.bangNhapDiem(cd1, tuanA2);
    expect(tu.dong.map((d) => d.tenLop)).toHaveLength(1);
    expect((await cd.danhSachPhanCong(ptA, tuanA2)).length).toBe(4);
  });
  it("trường khác không thấy tuần/lớp của trường A", async () => {
    await expect(cd.bangNhapDiem(ptB, tuanA)).rejects.toThrow(/Không tìm thấy tuần/);
    await expect(cd.luuDiem(ptB, { tuanId: tuanB, lopId: lopA[0].id, tinhTrang: "CO_DIEM", diem: "5" })).rejects.toThrow();
  });
});

describe("Chấm theo tiêu chí: ghi lỗi / việc tốt cho từng học sinh", () => {
  it("điểm lớp = điểm gốc + Σ điểm ghi nhận; hủy ghi nhận thì tính lại; điểm tiêu chí được chụp lại", async () => {
    const t1 = await nh.luuTieuChi(dtB, { stt: "1", ten: "Đi học muộn", noiDung: "", diem: "-2", ghiChu: "" });
    const t2 = await nh.luuTieuChi(dtB, { stt: "2", ten: "Nhặt được của rơi", noiDung: "", diem: "1,5", ghiChu: "" });
    await cd.luuDiemGoc(dtB, "70", "30");
    expect(await hs.themNhieuHocSinh(ptB, lopB[0].id, "1\tNguyễn An\t001210000101\n2. Trần Bình; 001210000102\nLê Chi 001210000103")).toBe(3);
    const ds = await hs.danhSachHocSinh(ptB, lopB[0].id);
    expect(ds.map((x) => [x.stt, x.hoTen])).toEqual([[1, "Nguyễn An"], [2, "Trần Bình"], [3, "Lê Chi"]]);
    const an = ds[0].id;

    // Chưa có ghi nhận: lớp vẫn "chưa nhập"
    expect((await cd.bangNhapDiem(ptB, tuanB)).dong.find((d) => d.lopId === lopB[0].id)?.diem).toBeNull();
    expect(await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: an, tieuChiId: t1, ngay: "2026-09-08" })).toBe("98");
    expect(await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: an, tieuChiId: t1 })).toBe("96");
    const g3 = await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: ds[1].id, tieuChiId: t2, ghiChu: "Trả ví" });
    expect(g3).toBe("97.5");
    // Ghi cho cả lớp (không chọn học sinh)
    expect(await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: "", tieuChiId: t1 })).toBe("95.5");
    // Học sinh lớp khác, ngày ngoài tuần bị từ chối
    await expect(cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[1].id, hocSinhId: an, tieuChiId: t1 })).rejects.toThrow(/không thuộc lớp/);
    await expect(cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: an, tieuChiId: t1, ngay: "2026-10-01" })).rejects.toThrow(/nằm trong/);

    // Sửa điểm tiêu chí sau đó không đổi điểm đã ghi
    await nh.luuTieuChi(dtB, { id: t1, stt: "1", ten: "Đi học trễ", noiDung: "", diem: "-5", ghiChu: "" });
    let b = await cd.bangNhapDiem(ptB, tuanB);
    let d = b.dong.find((x) => x.lopId === lopB[0].id)!;
    expect(d.diem?.diem).toBe("95.5");
    expect(d.diem?.chiTiet).toEqual([
      { tieuChiId: t1, ten: "Đi học muộn", soLan: 3, diem: "-2" },
      { tieuChiId: t2, ten: "Nhặt được của rơi", soLan: 1, diem: "1.5" },
    ]);
    const cuaAn = b.ghiNhan.filter((g) => g.hocSinhId === an);
    expect(cuaAn.length).toBe(2);
    expect(b.ghiNhan.find((g) => g.hocSinhId === null)?.tenHocSinh).toBeNull();

    // Hủy một lỗi → cộng lại 2 điểm
    expect(await cd.huyGhiNhan(dtB, cuaAn[0].id)).toBe("97.5");
    b = await cd.bangNhapDiem(ptB, tuanB);
    d = b.dong.find((x) => x.lopId === lopB[0].id)!;
    expect(d.diem?.diem).toBe("97.5");
    await expect(cd.huyGhiNhan(dtB, cuaAn[0].id)).rejects.toThrow(/đã hủy/);

    // Lớp không có lỗi nào: bấm lưu = điểm gốc
    expect(await cd.luuDiem(dtB, { tuanId: tuanB, lopId: lopB[1].id, tinhTrang: "CO_DIEM" })).toBe("100");
    // Lớp đánh dấu không chấm thì không ghi nhận được
    await cd.luuDiem(dtB, { tuanId: tuanB, lopId: lopB[2].id, tinhTrang: "KHONG_CHAM", lyDo: "Đi trải nghiệm" });
    await expect(cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[2].id, hocSinhId: "", tieuChiId: t2 })).rejects.toThrow(/không chấm/);
  });
  it("năm học nhập tổng điểm thì không ghi lỗi/việc tốt; GVCN chỉ sửa danh sách lớp mình", async () => {
    await expect(cd.ghiNhan(ptA, { tuanId: tuanA2, lopId: lopA[0].id, hocSinhId: "", tieuChiId: "1" })).rejects.toThrow();
    await expect(hs.themNhieuHocSinh(cd1, lopA[0].id, "Ai đó; 001210000104")).rejects.toThrow(/quyền/);
    expect(await hs.themNhieuHocSinh(ptA, lopA[0].id, "Phạm Dũng; 001210000105")).toBe(1);
    expect((await hs.danhSachHocSinh(cd1, lopA[0].id)).length).toBe(1);
  });
});

describe("Cờ đỏ chỉ thấy việc của mình", () => {
  it("danh sách phân công của cờ đỏ chỉ gồm lớp mình", async () => {
    const ds = await cd.danhSachPhanCong(cd1, tuanA2);
    expect(ds.length).toBe(1);
    expect(ds[0].tenLopCham).toBe("10A1");
  });
});

describe("Ghi nhận nhiều học sinh", () => {
  it("mỗi học sinh một ghi nhận, điểm lớp trừ theo số em", async () => {
    const tc = (await nh.danhSachTieuChi(dtB)).find((t) => t.dangDung && Number(t.diem) < 0)!;
    const ds = await hs.danhSachHocSinh(ptB, lopB[0].id);
    const truoc = (await cd.bangNhapDiem(ptB, tuanB)).dong.find((d) => d.lopId === lopB[0].id)!.diem!.diem!;
    const sau = await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: [ds[0].id, ds[1].id], tieuChiId: tc.id });
    expect(Number(sau)).toBeCloseTo(Number(truoc) + 2 * Number(tc.diem));
  });
});

describe("Cờ đỏ vi phạm trừ điểm gấp đôi", () => {
  it("bật: cờ đỏ bị trừ ×2 với lỗi âm, việc tốt và học sinh thường không đổi; tắt: trừ như thường", async () => {
    const ds = await hs.danhSachHocSinh(ptB, lopB[0].id);
    const tc = (await nh.danhSachTieuChi(dtB)).filter((t) => t.dangDung);
    const loi = tc.find((t) => Number(t.diem) < 0)!, tot = tc.find((t) => Number(t.diem) > 0)!;
    await nh.themCoDo(ptB, { lopId: lopB[0].id, hoTen: ds[2].hoTen });
    expect(await cd.layCoDoGapDoi(dtB)).toBe(false);
    await expect(cd.luuCoDoGapDoi(cd1, true)).rejects.toThrow(); // cờ đỏ không được đổi
    await cd.luuCoDoGapDoi(dtB, true);
    expect(await cd.layCoDoGapDoi(dtB)).toBe(true);
    const diem = async () => Number((await cd.bangNhapDiem(ptB, tuanB)).dong.find((d) => d.lopId === lopB[0].id)!.diem!.diem!);
    let truoc = await diem();
    await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: [ds[2].id, ds[0].id], tieuChiId: loi.id, ghiChu: "gấp đôi", ghiTrung: true });
    expect(await diem()).toBeCloseTo(truoc + 3 * Number(loi.diem)); // cờ đỏ ×2 + học sinh thường ×1
    truoc = await diem();
    await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: ds[2].id, tieuChiId: tot.id });
    expect(await diem()).toBeCloseTo(truoc + Number(tot.diem));
    const gn = (await cd.bangNhapDiem(ptB, tuanB)).ghiNhan.filter((g) => g.hocSinhId === ds[2].id && g.tieuChiId === loi.id);
    expect(gn.at(-1)!.gapDoi).toBe(true);
    expect(Number(gn.at(-1)!.diem)).toBeCloseTo(2 * Number(loi.diem));
    await cd.luuCoDoGapDoi(dtB, false);
    truoc = await diem();
    // Cùng em, cùng lỗi, cùng ngày đã có → báo trùng; xác nhận "lần khác" thì ghi.
    await expect(cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: ds[2].id, tieuChiId: loi.id })).rejects.toThrow(/^Trùng:.*đã ghi lúc/);
    expect(await diem()).toBeCloseTo(truoc);
    await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: ds[2].id, tieuChiId: loi.id, ghiTrung: true });
    expect(await diem()).toBeCloseTo(truoc + Number(loi.diem));
  });
});

describe("Kiểm tra số liệu thiếu trước khi tạo báo cáo", () => {
  it("liệt kê lớp chưa có điểm và chưa có báo cáo cờ đỏ; cờ đỏ không được gọi", async () => {
    const { kiemTraThieu, cauHoiThieu } = await import("@/lib/services/thieu-so-lieu");
    await expect(kiemTraThieu(cd1, "TUAN", tuanA)).rejects.toThrow();
    const ds = await kiemTraThieu(dtB, "NAM");
    const t = ds.find((x) => x.tuanId === tuanB)!;
    expect(t.chuaCoDiem).not.toContain(lopB[0].ten);       // lớp đã có điểm
    expect(t.chuaCoBaoCao).toContain(lopB[0].ten);         // chưa gửi báo cáo cờ đỏ
    expect(cauHoiThieu(ds, "gửi báo cáo")).toMatch(/SỐ LIỆU CHƯA ĐỦ[\s\S]*chưa có báo cáo cờ đỏ/);
    expect(cauHoiThieu([], "gửi")).toBeUndefined();
  });
});

describe("Báo cáo tuần, phản hồi, tin nhắn", () => {
  it("xếp hạng dense rank", async () => {
    const { xepHang } = await import("@/lib/services/bao-cao");
    expect(xepHang([9, 10, null, 9, 8])).toEqual([2, 1, null, 2, 3]);
  });
  it("báo cáo thống kê theo học sinh; GVCN chỉ thấy chi tiết lớp mình và gửi phản hồi; ĐT trả lời", async () => {
    const bc = await import("@/lib/services/bao-cao");
    const { matKhauTam } = await taoTaiKhoan(B.phien, { tenDangNhap: "gvcnB", hoTen: "GVCN B", vaiTro: ["GVCN"], lopId: lopB[0].id });
    const p1 = await dangNhapLai(B.ma, "gvcnB", matKhauTam);
    await doiMatKhau(p1.phien, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
    const gv = (await dangNhapLai(B.ma, "gvcnB", "MatKhau12345")).phien;
    const chua = await bc.baoCaoTuan(gv, tuanB); // Đoàn chưa tạo (chưa lưu nhận xét) → GVCN chưa xem
    expect(chua.chuaGui).toBe(true);
    expect(chua.dong).toHaveLength(0);
    await bc.luuNhanXetChung(dtB, tuanB, "Tuần này nền nếp tốt.");
    expect((await bc.baoCaoTuan(gv, tuanB)).chuaGui).toBe(true); // lưu chưa gửi → GVCN chưa xem
    await expect(bc.guiBaoCao(gv, tuanB, true)).rejects.toThrow(/quyền/);
    await bc.guiBaoCao(dtB, tuanB, true);
    const r = await bc.baoCaoTuan(gv, tuanB);
    expect(r.daGui).not.toBeNull();
    expect(r.nhanXetChung).toBe("Tuần này nền nếp tốt.");
    const l0 = r.dong.find((d) => d.lopId === lopB[0].id)!;
    expect(l0.xemChiTiet).toBe(true);
    expect(l0.thongKe.viPham.length).toBeGreaterThan(0);
    expect(r.dong.find((d) => d.lopId === lopB[1].id)!.xemChiTiet).toBe(false);
    await expect(bc.guiPhanHoi(gv, { tuanId: tuanB, lopId: lopB[1].id, noiDung: "x" })).rejects.toThrow(/GVCN/);
    const id = await bc.guiPhanHoi(gv, { tuanId: tuanB, lopId: lopB[0].id, noiDung: "Em An đã có giấy phép." });
    await bc.traLoiPhanHoi(dtB, id, { traLoi: "Đã xem, sẽ điều chỉnh.", trangThai: "DA_XU_LY" });
    const r2 = await bc.baoCaoTuan(gv, tuanB);
    expect(r2.gopY[0]).toMatchObject({ nguoiGui: "GVCN B", vaiTroGui: "GVCN" });
    expect(r2.dong.find((d) => d.lopId === lopB[0].id)!.phanHoi[0]).toMatchObject({ trangThai: "DA_XU_LY", traLoi: "Đã xem, sẽ điều chỉnh." });
    const x = await bc.xuatExcelBaoCao(dtB, tuanB);
    expect(x.buf.length).toBeGreaterThan(1000);
    // GVCN thấy cờ đỏ lớp nào (họ tên) kiểm tra lớp mình trong tuần.
    const ai = await cd.coDoChamLopToi(gv, tuanB);
    const pcB = (await cd.danhSachPhanCong(dtB, tuanB)).find((y) => y.lopBiChamId === lopB[0].id)!;
    expect(ai!.ds).toEqual([{ lop: pcB.tenLopBiCham, lopCham: pcB.tenLopCham, coDo: pcB.coDo }]);
  });
  it("tin nhắn: nhóm chung; cờ đỏ chỉ đọc hội thoại riêng của mình", async () => {
    const tn = await import("@/lib/services/tin-nhan");
    await tn.guiNhom(cd1, "Chào cả nhóm");
    await tn.guiNhom(ptA, "Chào các em");
    expect((await tn.docNhom(cd2)).map((m) => m.noiDung)).toEqual(["Chào cả nhóm", "Chào các em"]);
    await tn.guiRieng(cd1, cd1.nguoiDung.id, "Thầy ơi em hỏi");
    await tn.guiRieng(ptA, cd1.nguoiDung.id, "Thầy nghe");
    expect((await tn.docRieng(cd1, cd1.nguoiDung.id)).length).toBe(2);
    await expect(tn.docRieng(cd2, cd1.nguoiDung.id)).rejects.toThrow(/riêng của mình/);
    expect((await tn.dsHoiThoai(ptA))[0].cuoi).toBe("Thầy nghe");
    await expect(tn.docNhom(bghA)).rejects.toThrow(/cờ đỏ/);
    expect((await tn.docNhom(ptB)).length).toBe(0);
  });
});

describe("Kế hoạch tuần, xếp hạng đợt/kỳ/năm", () => {
  it("Đoàn trường nhập kế hoạch; mọi người góp ý; cờ đỏ không sửa được", async () => {
    const bc = await import("@/lib/services/bao-cao");
    await bc.luuKeHoach(ptA, tuanA2, "Thứ 2: chào cờ");
    // Chưa đặt hạn: mặc định 23:59 Chủ nhật của tuần (tuần đã qua thì hết hạn góp ý).
    const kh0 = await bc.docKeHoach(bghA, tuanA2);
    expect(kh0.hanGopY!.slice(11, 16)).toBe("16:59");
    expect(kh0.hetHanGopY).toBe(true);
    await expect(bc.gopYKeHoach(cd1, tuanA2, "Muộn")).rejects.toThrow(/hết thời gian/);
    await bc.luuKeHoach(ptA, tuanA2, "Thứ 2: chào cờ", null, new Date(Date.now() + 86400000));
    await expect(bc.luuKeHoach(cd1, tuanA2, "x")).rejects.toThrow(/quyền/);
    await bc.gopYKeHoach(cd1, tuanA2, "Thêm hoạt động lao động");
    const kh = await bc.docKeHoach(bghA, tuanA2);
    expect(kh.noiDung).toBe("Thứ 2: chào cờ");
    expect(kh.gopY.map((g) => g.noiDung)).toEqual(["Thêm hoạt động lao động"]);
    await bc.luuNhanXetChung(ptA, tuanA, { noiDung: "Chung", uuDiem: "Tốt", hanChe: "Muộn" });
    expect((await bc.baoCaoTuan(ptA, tuanA))).toMatchObject({ uuDiem: "Tốt", hanChe: "Muộn" });
  });
  it("xếp hạng năm = tổng điểm các tuần có điểm, dense rank", async () => {
    const xh = await import("@/lib/services/xep-hang");
    const a = await admin();
    const t = (await nh.danhSachTuan(ptA))[1].id;
    await a.query(`UPDATE tuan SET trang_thai = 'MO' WHERE id = $1`, [tuanA]);
    await a.end();
    await cd.luuDiem(ptA, { tuanId: t, lopId: lopA[2].id, tinhTrang: "CO_DIEM", diem: "10" });
    const tuan = await xh.xepHangTheo(ptA, "TUAN", t);
    expect(tuan.dong.find((d) => d.lopId === lopA[2].id)?.hang).toBe(1);
    const nam = await xh.xepHangTheo(ptA, "NAM");
    const l2 = nam.dong.find((d) => d.lopId === lopA[2].id)!;
    expect(l2.soTuan).toBe(2);
    expect(Number(l2.diem)).toBe(18);
    const hk2 = await xh.xepHangTheo(ptA, "HK2");
    expect(hk2.dong.every((d) => d.hang === null)).toBe(true);
  });
});

describe("Tổng quan: tiến độ cờ đỏ", () => {
  it("quản trị xem tiến độ từng phân công và nhắc cờ đỏ qua tin nhắn riêng", async () => {
    const { tienDoCoDo, nhacCoDo } = await import("@/lib/services/tien-do");
    const tn = await import("@/lib/services/tin-nhan");
    const ds = await tienDoCoDo(ptA, tuanA2);
    expect(ds).toHaveLength(4);
    const dong = ds.find((x) => x.lopChamId === lopA[0].id)!;
    expect(dong.coDo.map((c) => c.id)).toContain(cd1.nguoiDung.id);
    expect(await nhacCoDo(ptA, { tuanId: tuanA2, lopChamIds: [lopA[0].id], noiDung: "Nhắc chấm điểm tuần 2" })).toBe(1);
    await expect(nhacCoDo(cd1, { tuanId: tuanA2, lopChamId: lopA[0].id, noiDung: "x" })).rejects.toThrow(/quyền/);
    const cua = await tienDoCoDo(cd1, tuanA2);
    expect(cua.map((x) => x.lopChamId)).toEqual([lopA[0].id]);
    const rieng = await tn.docRieng(cd1, cd1.nguoiDung.id);
    expect(JSON.stringify(rieng)).toContain("Nhắc chấm điểm tuần 2");
  });
});

describe("Xuất báo cáo theo kỳ", () => {
  it("quản trị xem/gửi; GVCN chỉ xem sau khi gửi, DS học sinh chỉ lớp mình; xuất Excel", async () => {
    const k = await import("@/lib/services/bao-cao-ky");
    const { matKhauTam } = await taoTaiKhoan(B.phien, { tenDangNhap: "gvcnB2", hoTen: "GVCN B2", vaiTro: ["GVCN"], lopId: lopB[1].id });
    const p1 = await dangNhapLai(B.ma, "gvcnB2", matKhauTam);
    await doiMatKhau(p1.phien, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
    const gv = (await dangNhapLai(B.ma, "gvcnB2", "MatKhau12345")).phien;
    const ql = await k.baoCaoKy(dtB, "NAM", null);
    expect(ql.chuaGui).toBe(false);
    expect(ql.dong.length).toBeGreaterThan(0);
    expect(ql.viPham.length).toBeGreaterThan(0);
    expect((await k.baoCaoKy(gv, "NAM", null)).chuaGui).toBe(true); // chưa gửi
    await expect(k.guiBaoCaoKy(gv, "NAM", null, true)).rejects.toThrow(/quyền/);
    await k.guiBaoCaoKy(dtB, "NAM", null, true);
    const r = await k.baoCaoKy(gv, "NAM", null);
    expect(r.chuaGui).toBe(false);
    expect(r.dong.length).toBe(ql.dong.length);
    expect(r.viPham.every((x) => x.lopId === lopB[1].id)).toBe(true);
    expect((await k.xuatExcelKy(gv, "NAM", null)).buf.length).toBeGreaterThan(1000);
    await k.guiBaoCaoKy(dtB, "NAM", null, false);
    await expect(k.xuatExcelKy(gv, "NAM", null)).rejects.toThrow(/chưa/);
    expect((await k.baoCaoKy(ptA, "HK1", null)).tieuDe).toBe("Học kỳ 1");
    // Báo cáo tháng: tuần thuộc tháng theo ngày Thứ 2; tháng 9/2026 có tuần 1 (07/09) → 4 tuần.
    const thang = await k.baoCaoKy(dtB, "THANG", "2026-09");
    expect([thang.tieuDe, thang.soTuan]).toEqual(["Tháng 9/2026", 4]);
    await k.luuNhanXetKy(dtB, "THANG", "2026-09", { noiDung: "Tháng 9 tốt", uuDiem: "", hanChe: "", chuThich: "" });
    await k.guiBaoCaoKy(dtB, "THANG", "2026-09", true);
    expect((await k.baoCaoKy(gv, "THANG", "2026-09")).nhanXet.noiDung).toBe("Tháng 9 tốt");
    await expect(k.baoCaoKy(dtB, "THANG", "2026-13")).rejects.toThrow(/Tháng không hợp lệ/);

    // Tổng quan: toàn trường cho quản trị; GVCN chỉ thấy tên học sinh lớp mình.
    const tq = await import("@/lib/services/tong-quan-so-lieu");
    const s = (await tq.soLieuTongQuan(dtB, "NAM"))!;
    expect(s.ky).toBe("NAM");
    expect(s.tong.length).toBe(s.lop.length);
    expect(s.loiTruong.length).toBeGreaterThan(0);
    expect(Object.keys(s.hsLop)).toEqual([]);
    const sg = (await tq.soLieuTongQuan(gv, "NAM"))!;
    expect(Object.keys(sg.hsLop).every((l) => l === lopB[1].id)).toBe(true);
    expect(sg.tong).toEqual(s.tong);
    expect(await tq.soLieuTongQuan(cd1, "NAM")).toBeNull(); // cờ đỏ không xem xếp hạng
  });
});

describe("Chuông thông báo", () => {
  it("quản trị nhận tin nhắn của cờ đỏ; mở chuông thì hết mới; cờ đỏ thấy tin riêng gửi mình", async () => {
    const tb = await import("@/lib/services/thong-bao");
    const a = await tb.thongBao(ptA);
    expect(a.ds.some((x) => x.loai === "Tin nhắn nhóm" && x.noiDung.includes("Chào cả nhóm"))).toBe(true);
    expect(a.chuaDoc).toBeGreaterThan(0);
    await tb.daXemThongBao(ptA);
    expect((await tb.thongBao(ptA)).chuaDoc).toBe(0);
    const c = await tb.thongBao(cd1);
    expect(c.ds.some((x) => x.loai === "Tin nhắn riêng")).toBe(true);
    expect(c.ds.some((x) => x.noiDung.startsWith("Cờ đỏ 1:"))).toBe(false);
    expect((await tb.thongBao(ptB)).ds.some((x) => x.noiDung.includes("Chào cả nhóm"))).toBe(false);
  });

  it("xóa từng thông báo và xóa tất cả, chỉ ảnh hưởng người xóa", async () => {
    const tb = await import("@/lib/services/thong-bao");
    const truoc = (await tb.thongBao(ptA)).ds;
    expect(truoc.length).toBeGreaterThan(1);
    await tb.xoaThongBao(ptA, truoc[0].khoa);
    const sau = (await tb.thongBao(ptA)).ds;
    expect(sau.some((x) => x.khoa === truoc[0].khoa)).toBe(false);
    expect(sau).toHaveLength(truoc.length - 1);
    const cdTruoc = (await tb.thongBao(cd1)).ds.length;
    await tb.xoaThongBao(ptA);
    expect((await tb.thongBao(ptA)).ds).toHaveLength(0);
    expect((await tb.thongBao(cd1)).ds).toHaveLength(cdTruoc);
  });
});

describe("Báo cáo cờ đỏ", () => {
  it("cờ đỏ bấm Gửi thì Đoàn trường, GVCN mới đọc được; chỉ cờ đỏ lớp chấm gửi được", async () => {
    const b = await import("@/lib/services/bao-cao-co-do");
    const ds = await b.baoCaoCoDo(cd1, tuanA2);
    expect(ds.ds).toHaveLength(1);
    const lop = ds.ds[0].lopId;
    const { matKhauTam } = await taoTaiKhoan(A.phien, { tenDangNhap: "gvcnA", hoTen: "GVCN A", vaiTro: ["GVCN"], lopId: lop });
    const p1 = await dangNhapLai(A.ma, "gvcnA", matKhauTam);
    await doiMatKhau(p1.phien, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
    const gv = (await dangNhapLai(A.ma, "gvcnA", "MatKhau12345")).phien;
    await cd.luuDiem(cd1, { tuanId: tuanA2, lopId: lop, tinhTrang: "CO_DIEM", diem: "9", uuDiem: "Sạch đẹp" });
    expect((await b.baoCaoCoDo(gv, tuanA2)).ds).toHaveLength(0); // chưa gửi → GVCN chưa đọc được
    await expect(b.guiBaoCaoCoDo(cd2, { tuanId: tuanA2, lopId: lop, gui: true })).rejects.toThrow();
    await b.guiBaoCaoCoDo(cd1, { tuanId: tuanA2, lopId: lop, gui: true });
    const x = (await b.baoCaoCoDo(gv, tuanA2)).ds;
    expect(x).toHaveLength(1);
    expect(x[0]).toMatchObject({ diem: "9", uuDiem: "Sạch đẹp", guiDuoc: false });
    const { tienDoCoDo, nhomTienDo } = await import("@/lib/services/tien-do");
    expect(nhomTienDo((await tienDoCoDo(ptA, tuanA2)).find((r) => r.lopBiChamId === lop)!)).toBe("XONG");
  });
});

describe("Cá nhân", () => {
  it("tự sửa họ tên của mình", async () => {
    const { suaHoTenCuaToi } = await import("@/lib/services/tai-khoan");
    await suaHoTenCuaToi(cd1, "Nguyễn Văn Cờ Đỏ");
    const a = await admin();
    expect((await a.query(`SELECT ho_ten FROM nguoi_dung WHERE id = $1`, [cd1.nguoiDung.id])).rows[0].ho_ten).toBe("Nguyễn Văn Cờ Đỏ");
    await a.end();
    await expect(suaHoTenCuaToi(cd1, " ")).rejects.toThrow();
  });
});

describe("Tệp đính kèm tin nhắn", () => {
  it("gửi ảnh vào nhóm, đọc lại được; cờ đỏ khác không đọc được tệp chat riêng; chặn tệp lạ / quá lớn", async () => {
    const tn = await import("@/lib/services/tin-nhan");
    const png = Buffer.from("89504e470d0a1a0a", "hex");
    await tn.guiNhom(cd1, "", [{ ten: "anh.png", loai: "image/png", duLieu: png }]);
    const m = (await tn.docNhom(ptA)).at(-1)!;
    expect(m.noiDung).toBe("Tệp đính kèm: anh.png");
    expect(m.tep[0]).toMatchObject({ ten: "anh.png", kichThuoc: png.length });
    expect((await tn.docTep(cd2, m.tep[0].id)).duLieu.equals(png)).toBe(true);
    await tn.guiRieng(cd1, cd1.nguoiDung.id, "Biên bản", [{ ten: "bb.pdf", loai: "application/pdf", duLieu: Buffer.from("%PDF-1.4") }]);
    const r = (await tn.docRieng(cd1, cd1.nguoiDung.id)).at(-1)!;
    await expect(tn.docTep(cd2, r.tep[0].id)).rejects.toThrow(/không xem được/);
    expect((await tn.docTep(ptA, r.tep[0].id)).ten).toBe("bb.pdf");
    await expect(tn.guiNhom(cd1, "x", [{ ten: "a.exe", loai: "application/x-msdownload", duLieu: Buffer.from("MZ") }])).rejects.toThrow(/loại tệp/);
    await expect(tn.guiNhom(cd1, "x", [{ ten: "to.pdf", loai: "application/pdf", duLieu: Buffer.alloc(3 * 1024 * 1024 + 1) }])).rejects.toThrow(/quá lớn/);
    await expect(tn.guiNhom(cd1, "  ")).rejects.toThrow(/nội dung/);
  });
});

describe("Giao nhiệm vụ", () => {
  it("quản trị giao cho cờ đỏ; cờ đỏ thấy, chuông báo, đánh dấu xong; người khác không đánh dấu được", async () => {
    const nv = await import("@/lib/services/nhiem-vu");
    const tb = await import("@/lib/services/thong-bao");
    await expect(nv.giaoNhiemVu(cd1, { noiDung: "x", doiTuong: "CO_DO" })).rejects.toThrow(/quyền/);
    const id = await nv.giaoNhiemVu(ptA, { noiDung: "Nộp báo cáo trước thứ 6\nKiểm tra khu B", doiTuong: "CO_DO", han: "2027-01-15" });
    const cua = await nv.nhiemVuCuaToi(cd1);
    expect(cua.find((x) => x.id === id)).toMatchObject({ daXong: false, han: "2027-01-15" });
    expect((await tb.thongBao(cd1)).ds.some((x) => x.loai === "Nhiệm vụ mới")).toBe(true);
    expect((await nv.nhiemVuCuaToi(bghA)).some((x) => x.id === id)).toBe(false);
    await expect(nv.danhDauXong(bghA, id, true)).rejects.toThrow(/không giao/);
    await nv.danhDauXong(cd1, id, true);
    const g = (await nv.nhiemVuDaGiao(ptA)).find((x) => x.id === id)!;
    expect(g.soXong).toBe(1);
    expect(g.soNguoi).toBeGreaterThanOrEqual(2);
    const id2 = await nv.giaoNhiemVu(ptA, { noiDung: "Riêng BGH", doiTuong: "NGUOI", nguoiNhanId: bghA.nguoiDung.id });
    expect((await nv.nhiemVuCuaToi(bghA)).some((x) => x.id === id2)).toBe(true);
    await nv.huyNhiemVu(ptA, id2);
    expect((await nv.nhiemVuCuaToi(bghA)).some((x) => x.id === id2)).toBe(false);
  });
});

describe("Báo cáo tuần: chỉ công bố khi bấm Gửi", () => {
  it("tự điền, lưu chưa công bố; Gửi thì công bố", async () => {
    const bcm = await import("@/lib/services/bao-cao");
    const { danhSachTuanNhap } = await import("@/lib/services/cham-diem");
    const ds = await danhSachTuanNhap(ptA);
    const t = ds[0];
    // Tuần sau chỉ gửi được khi tuần liền trước đã chốt.
    await expect(bcm.guiBaoCao(ptA, ds.at(-1)!.id, true)).rejects.toThrow(/Cần chốt báo cáo Tuần \d+ trước/);
    const { chotTuan } = await import("@/lib/services/chot-tuan");
    await expect(chotTuan(ptA, ds.at(-1)!.id)).rejects.toThrow(/Cần chốt báo cáo Tuần \d+ trước/);
    await bcm.tuDienNhanXet(ptA, t.id);
    expect((await bcm.baoCaoTuan(ptA, t.id)).daGui).toBeNull();
    await bcm.luuNhanXetChung(ptA, t.id, { noiDung: "x", uuDiem: "", hanChe: "" });
    expect((await bcm.baoCaoTuan(ptA, t.id)).daGui).toBeNull();
    await bcm.guiBaoCao(ptA, t.id, true);
    expect((await bcm.baoCaoTuan(ptA, t.id)).daGui).not.toBeNull();
  });
});

describe("Nhập điểm tổng kết trực tiếp", () => {
  it("bảng theo tuần: ghi đè điểm từ ghi nhận, ghi nhận sau đó không làm đổi; cờ đỏ không sửa được; ô trống giữ nguyên", async () => {
    const tk = await import("@/lib/services/diem-tong-ket");
    await expect(tk.luuTongKetTuan(cd1, { tuanId: tuanA, diem: {} })).rejects.toThrow();
    const truoc = await tk.bangTongKet(dtB, tuanB);
    expect(truoc.dong.find((d) => d.lopId === lopB[0].id)).toMatchObject({ nhapTrucTiep: false });
    expect(await tk.luuTongKetTuan(dtB, { tuanId: tuanB, diem: { [lopB[0].id]: "92,5", [lopB[1].id]: "", [lopB[2].id]: "99" } })).toBe(2);
    expect(await tk.luuTongKetTuan(dtB, { tuanId: tuanB, diem: { [lopB[0].id]: "92.5" } })).toBe(0); // không đổi
    const sau = await tk.bangTongKet(dtB, tuanB);
    expect(sau.dong.find((d) => d.lopId === lopB[0].id)).toMatchObject({ diem: "92.5", nhapTrucTiep: true });
    expect(sau.dong.find((d) => d.lopId === lopB[1].id)).toMatchObject({ diem: "100", nhapTrucTiep: false });
    expect(sau.dong.find((d) => d.lopId === lopB[2].id)).toMatchObject({ diem: "99", tinhTrang: "CO_DIEM", nhapTrucTiep: true });
    // Ghi nhận thêm không đổi điểm tổng kết
    const tc = (await cd.bangNhapDiem(ptB, tuanB)).tieuChi[0];
    expect(await cd.ghiNhan(dtB, { tuanId: tuanB, lopId: lopB[0].id, hocSinhId: "", tieuChiId: tc.id })).toBe("92.5");
    await expect(tk.luuTongKetTuan(dtB, { tuanId: tuanB, diem: { [lopB[0].id]: "abc" } })).rejects.toThrow();
  });

  it("Excel: tải mẫu, điền nhiều tuần, tải lên; lỗi tên lớp thì không nhập gì", async () => {
    const tk = await import("@/lib/services/diem-tong-ket");
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await tk.mauExcelTongKet(dtB) as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    const tieuDe = (ws.getRow(1).values as unknown[]).slice(1).map(String);
    expect(tieuDe[0]).toBe("Lớp");
    const cotTuan = tieuDe.findIndex((x) => /^Tuần \d+$/.test(x)) + 1;
    expect(cotTuan).toBeGreaterThan(1);
    ws.getRow(2).getCell(cotTuan).value = 88;
    ws.getRow(3).getCell(cotTuan).value = "87,25";
    const tot = Buffer.from(await wb.xlsx.writeBuffer());
    const r = await tk.nhapExcelTongKet(dtB, tot.buffer.slice(tot.byteOffset, tot.byteOffset + tot.byteLength) as ArrayBuffer);
    expect(r.soO).toBeGreaterThanOrEqual(2);
    ws.getRow(4).getCell(1).value = "99Z9";
    const xau = Buffer.from(await wb.xlsx.writeBuffer());
    await expect(tk.nhapExcelTongKet(dtB, xau.buffer.slice(xau.byteOffset, xau.byteOffset + xau.byteLength) as ArrayBuffer)).rejects.toThrow(/không có lớp “99Z9”/);
  });
});

describe("An toàn và toàn vẹn dữ liệu (rà soát 2026-12)", () => {
  it("hai người cùng ghi nhận một lớp cùng lúc: điểm lớp khớp tổng ghi nhận, chỉ một dòng điểm hiệu lực", async () => {
    const tuan2 = (await nh.danhSachTuan(ptB))[1].id;
    const tc = (await cd.bangNhapDiem(ptB, tuan2)).tieuChi;
    await Promise.all([
      cd.ghiNhan(dtB, { tuanId: tuan2, lopId: lopB[1].id, hocSinhId: "", tieuChiId: tc[0].id, ghiChu: "a" }),
      cd.ghiNhan(ptB, { tuanId: tuan2, lopId: lopB[1].id, hocSinhId: "", tieuChiId: tc[1].id, ghiChu: "b", ghiTrung: true }),
      cd.ghiNhan(dtB, { tuanId: tuan2, lopId: lopB[1].id, hocSinhId: "", tieuChiId: tc[1].id, ghiChu: "c", ghiTrung: true }),
    ]);
    const { giaoDich } = await import("@/lib/db");
    const r = await giaoDich({ cheDo: "TRUONG", truongId: B.phien.truong.id, nguoiDungId: dtB.nguoiDung.id }, async (c) => ({
      dong: (await c.query(`SELECT diem::text FROM diem_tuan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL`, [tuan2, lopB[1].id])).rows,
      tong: (await c.query(`SELECT (SELECT diem_goc FROM nam_hoc WHERE id = $3) + coalesce(sum(diem_chup), 0) AS t FROM ghi_nhan WHERE tuan_id = $1 AND lop_id = $2 AND huy_luc IS NULL`,
        [tuan2, lopB[1].id, dtB.namHoc!.id])).rows[0].t,
    }));
    expect(r.dong).toHaveLength(1);
    expect(Number(r.dong[0].diem)).toBe(Number(r.tong));
  });

  it("gửi trùng (bấm Lưu 2 lần cùng lúc) chỉ tạo một ghi nhận", async () => {
    const tuan2 = (await nh.danhSachTuan(ptB))[1].id;
    const tc = (await cd.bangNhapDiem(ptB, tuan2)).tieuChi[0];
    const v = { tuanId: tuan2, lopId: lopB[2].id, hocSinhId: "", tieuChiId: tc.id, ghiChu: "trùng" };
    const [a, b] = await Promise.all([cd.ghiNhan(dtB, v), cd.ghiNhan(dtB, v)]);
    expect(a).toBe(b);
    const n = (await cd.bangNhapDiem(ptB, tuan2)).ghiNhan.filter((g) => g.lopId === lopB[2].id && g.ghiChu === "trùng");
    expect(n).toHaveLength(1);
  });

  it("mất kết nối database giữa giao dịch: không còn dữ liệu dở dang", async () => {
    const { giaoDich } = await import("@/lib/db");
    const nc = { cheDo: "TRUONG" as const, truongId: B.phien.truong.id, nguoiDungId: dtB.nguoiDung.id };
    await expect(giaoDich(nc, async (c) => {
      await c.query(`INSERT INTO lop (truong_id, nam_hoc_id, ten) VALUES ($1, $2, 'LOP_DO_DANG')`, [B.phien.truong.id, dtB.namHoc!.id]);
      await c.query(`SELECT pg_terminate_backend(pg_backend_pid())`);
    })).rejects.toThrow();
    const con = await giaoDich(nc, async (c) => (await c.query(`SELECT count(*)::int AS n FROM lop WHERE ten = 'LOP_DO_DANG'`)).rows[0].n);
    expect(con).toBe(0);
  });

  it("xếp hạng kỳ khớp dữ liệu chi tiết (tổng điểm các tuần có điểm)", async () => {
    const { xepHangTheo } = await import("@/lib/services/xep-hang");
    const kq = await xepHangTheo(dtB, "NAM");
    const { giaoDich } = await import("@/lib/db");
    const tb = await giaoDich({ cheDo: "TRUONG", truongId: B.phien.truong.id, nguoiDungId: dtB.nguoiDung.id }, async (c) =>
      (await c.query(`SELECT lop_id, sum(diem)::text AS tb FROM diem_tuan WHERE huy_luc IS NULL AND tinh_trang = 'CO_DIEM' GROUP BY lop_id`)).rows);
    for (const d of kq.dong.filter((x) => x.diem !== null)) {
      expect(Number(d.diem)).toBe(Number(tb.find((r) => String(r.lop_id) === d.lopId)!.tb));
    }
  });

  it("đăng xuất được ghi vào nhật ký", async () => {
    const { dangNhapTruong, dangXuat } = await import("@/lib/services/xac-thuc");
    const { token } = await dangNhapTruong({ maTruong: B.ma, tenDangNhap: "dtB", matKhau: "MatKhau12345", ip: "10.0.0.9" });
    await dangXuat(token, false, "10.0.0.9");
    const { giaoDich } = await import("@/lib/db");
    const n = await giaoDich({ cheDo: "TRUONG", truongId: B.phien.truong.id, nguoiDungId: dtB.nguoiDung.id }, async (c) =>
      (await c.query(`SELECT count(*)::int AS n FROM lich_su_thay_doi WHERE hanh_dong = 'DANG_XUAT' AND nguoi_id = $1`, [dtB.nguoiDung.id])).rows[0].n);
    expect(n).toBe(1);
  });

  it("tệp đính kèm giả dạng (đổi đuôi) bị từ chối; tệp thật được nhận", async () => {
    const { noiDungKhopLoai } = await import("@/lib/services/tin-nhan");
    expect(noiDungKhopLoai("image/png", Buffer.from("<script>alert(1)</script>"))).toBe(false);
    expect(noiDungKhopLoai("application/pdf", Buffer.from("MZ\x90\x00 exe"))).toBe(false);
    expect(noiDungKhopLoai("image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toBe(true);
    expect(noiDungKhopLoai("application/pdf", Buffer.from("%PDF-1.7 ..."))).toBe(true);
    expect(noiDungKhopLoai("text/plain", Buffer.from("xin chào"))).toBe(true);
  });

  it("migration có lệnh xóa dữ liệu bị chặn, trừ khi được đánh dấu đã duyệt; các migration hiện có đều hợp lệ", async () => {
    const { kiemTraMigration } = await import("../scripts/migrate");
    expect(() => kiemTraMigration("x.sql", "DROP TABLE lop;")).toThrow(/mất dữ liệu/);
    expect(() => kiemTraMigration("x.sql", "ALTER TABLE lop DROP COLUMN ten;")).toThrow();
    expect(() => kiemTraMigration("x.sql", "TRUNCATE diem_tuan;")).toThrow();
    expect(() => kiemTraMigration("x.sql", "DELETE FROM ghi_nhan;")).toThrow();
    expect(() => kiemTraMigration("x.sql", "DROP POLICY p ON lop; ALTER TABLE lop DROP CONSTRAINT c; -- DROP TABLE trong chú thích")).not.toThrow();
    expect(() => kiemTraMigration("x.sql", "-- CHO-PHEP-NGUY-HIEM: đã sao lưu 10/12\nDROP TABLE tam;")).not.toThrow();
    const fs = await import("node:fs");
    for (const f of fs.readdirSync("db/migrations")) expect(() => kiemTraMigration(f, fs.readFileSync(`db/migrations/${f}`, "utf8"))).not.toThrow();
  });
});

describe("Hạn góp ý kế hoạch tuần", () => {
  it("đổi giờ VN đúng và kiểm tra dữ liệu", async () => {
    const { hanGopY } = await import("@/lib/services/bao-cao");
    expect(hanGopY("17:00", "2026-12-20")!.toISOString()).toBe("2026-12-20T10:00:00.000Z");
    expect(hanGopY("", "")).toBeNull();
    expect(hanGopY("", "2026-12-20")!.toISOString()).toBe("2026-12-20T16:59:00.000Z");
    expect(() => hanGopY("25:00", "2026-12-20")).toThrow(/Giờ/);
    expect(() => hanGopY("17:00", "sai")).toThrow(/Ngày/);
  });
});
