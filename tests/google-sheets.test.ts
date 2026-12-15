import { afterAll, beforeAll, describe, expect, it } from "vitest";
process.env.GOOGLE_CLIENT_ID = "id-gia.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "bi-mat-gia";
import { dongPool } from "@/lib/db";
import * as nh from "@/lib/services/nam-hoc";
import * as cd from "@/lib/services/cham-diem";
import * as ct from "@/lib/services/chot-tuan";
import * as ds from "@/lib/services/dong-bo-sheet";
import { doiMa } from "@/lib/google/oauth";
import { thongBao } from "@/lib/services/thong-bao";
import { nguCanh } from "@/lib/services/phan-quyen";
import { taoTaiKhoan } from "@/lib/services/tai-khoan";
import { doiMatKhau, type PhienTruong } from "@/lib/services/xac-thuc";
import { admin, dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";
import { caiGoogleGia } from "./google-gia";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, B: T;
let dt: PhienTruong, pt: PhienTruong, dtB: PhienTruong;
let lop: nh.Lop[], tuan: string[], lopB: nh.Lop[], tuanB: string;
const gg = caiGoogleGia();
const URI = "https://vd.test/api/google/sheets/ve";
const nc = (p: PhienTruong) => nguCanh(p) as Parameters<typeof ds.chayYeuCau>[0];

async function taoNguoi(t: T, ten: string, vaiTro: string[]) {
  const { matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: ten, hoTen: ten.toUpperCase(), vaiTro });
  const p1 = await dangNhapLai(t.ma, ten, matKhauTam);
  await doiMatKhau(p1.phien, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
  return (await dangNhapLai(t.ma, ten, "MatKhau12345")).phien;
}
const lamMoi = async (p: PhienTruong, t: T) => (await dangNhapLai(t.ma, p.nguoiDung.tenDangNhap, "MatKhau12345")).phien;
const fileHienTai = async (truongId: string) => {
  const a = await admin();
  const r = await a.query(`SELECT spreadsheet_id FROM qldt.google_sheet WHERE truong_id = $1 AND hien_hanh`, [truongId]);
  await a.end();
  return r.rows[0]?.spreadsheet_id as string | undefined;
};
async function chamVaChot(p: PhienTruong, tuanId: string, ls: nh.Lop[], diem: string[]) {
  for (let i = 0; i < ls.length; i++) await cd.luuDiem(p, { tuanId, lopId: ls[i].id, tinhTrang: "CO_DIEM", diem: diem[i] });
  await ct.chotTuan(p, tuanId);
  await ds.yeuCauDongBo(p, { tuanId, loai: "SAU_CHOT" });
}

beforeAll(async () => {
  ds.LICH_THU_LAI.giay = [0, 0, 0];
  const q = await taoQtht();
  A = await taoTruongVaQtt(q.phien);
  B = await taoTruongVaQtt(q.phien);
  dt = await taoNguoi(A, "dtgs", ["DOAN_TRUONG"]);
  pt = await taoNguoi(A, "ptgs", ["PHU_TRACH"]);
  dtB = await taoNguoi(B, "dtgsb", ["DOAN_TRUONG"]);
  let ptB = await taoNguoi(B, "ptgsb", ["PHU_TRACH"]);
  await nh.taoNamHoc(pt, { ten: "2026-2027", tuNgay: "2026-09-07", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
  await nh.taoNamHoc(ptB, { ten: "2026-2027", tuNgay: "2026-09-07", denNgay: "2027-05-31", cheDoCham: "NHAP_TONG", hienTai: true });
  [dt, pt] = [await lamMoi(dt, A), await lamMoi(pt, A)];
  dtB = await lamMoi(dtB, B); ptB = await lamMoi(ptB, B);
  await nh.taoNhieuLop(pt, "10A1\n10A2\n11A1");
  lop = await nh.danhSachLop(pt);
  tuan = (await nh.danhSachTuan(pt)).map((t) => t.id);
  await nh.taoNhieuLop(ptB, "6A\n6B");
  lopB = await nh.danhSachLop(ptB);
  tuanB = (await nh.danhSachTuan(ptB))[0].id;
});
afterAll(async () => { gg.go(); await dongPool(); });

describe("Email Google của Đoàn trường (mục XV)", () => {
  it("chưa có email thì bắt bổ sung; sai định dạng bị từ chối", async () => {
    expect(await ds.canBoSungEmail(dt)).toBe(true);
    expect(await ds.canBoSungEmail(pt)).toBe(false); // chỉ áp dụng vai trò Đoàn trường
    await expect(ds.khaiBaoEmail(dt, "khong-phai-email")).rejects.toThrow(/định dạng/);
  });
  it("email chưa xác minh vẫn bị chặn; xác minh bằng tài khoản Google khác bị từ chối; đúng thì qua", async () => {
    await ds.khaiBaoEmail(dt, "DoanTruongA@gmail.com");
    expect(await ds.emailGoogleCuaToi(dt)).toMatchObject({ email: "doantruonga@gmail.com", daXacMinh: false });
    expect(await ds.canBoSungEmail(dt)).toBe(true);
    await expect(ds.chuanBiKetNoi(dt)).rejects.toThrow(/xác minh/);
    const sai = await doiMa(gg.dongY("nguoikhac@gmail.com"), URI);
    await expect(ds.xacMinhEmail(dt, sai)).rejects.toThrow(/khác email đã khai báo/);
    await ds.xacMinhEmail(dt, await doiMa(gg.dongY("doantruonga@gmail.com"), URI));
    expect(await ds.canBoSungEmail(dt)).toBe(false);
  });
  it("email đã gắn với tài khoản khác thì từ chối", async () => {
    await expect(ds.khaiBaoEmail(dtB, "doantruonga@gmail.com")).rejects.toThrow(/tài khoản khác/);
  });
});

describe("Kết nối và đồng bộ", () => {
  it("Phụ trách không được kết nối; chưa kết nối thì không tạo yêu cầu đồng bộ", async () => {
    await expect(ds.chuanBiKetNoi(pt)).rejects.toThrow(/quyền/i);
    expect(await ds.yeuCauDongBo(dt, { loai: "TOAN_BO" })).toBeNull();
  });
  it("chọn sai tài khoản Google / thiếu quyền drive.file / thiếu refresh token: từ chối, không lưu gì", async () => {
    await expect(ds.luuKetNoi(dt, await doiMa(gg.dongY("nguoikhac@gmail.com"), URI))).rejects.toThrow(/khác email đã xác minh/);
    await expect(ds.luuKetNoi(dt, await doiMa(gg.dongY("doantruonga@gmail.com", { scope: "openid email" }), URI))).rejects.toThrow(/chưa cấp quyền/);
    await expect(ds.luuKetNoi(dt, await doiMa(gg.dongY("doantruonga@gmail.com", { refresh: false }), URI))).rejects.toThrow(/lâu dài/);
    expect((await ds.trangThaiGoogle(dt)).ketNoi).toBeNull();
  });
  it("kết nối thành công: tạo file, ghi thử, token lưu dạng mã hóa", async () => {
    expect(await ds.luuKetNoi(dt, await doiMa(gg.dongY("doantruonga@gmail.com"), URI))).toMatch(/Kết nối thành công/);
    const st = await ds.trangThaiGoogle(dt);
    expect(st.ketNoi).toMatchObject({ email: "doantruonga@gmail.com", trangThai: "HOAT_DONG" });
    expect(st.file?.duongDan).toMatch(/docs\.google\.com/);
    const id = (await fileHienTai(A.truongId))!;
    const bang = gg.xem(id);
    expect(bang[2].slice(0, 3)).toEqual(["STT", "Lớp", "Tuần 1"]);
    expect(bang.slice(4).map((r) => r[1])).toEqual(["10A1", "10A2", "11A1"]);
    const a = await admin();
    const k = (await a.query(`SELECT refresh_mh FROM qldt.ket_noi_google WHERE truong_id = $1`, [A.truongId])).rows[0];
    await a.end();
    expect(Buffer.from(k.refresh_mh).toString("latin1")).not.toContain("rt|");
  });
  it("chốt tuần thì đồng bộ: điểm đúng cột, tổng HK1 và cả năm đúng; chạy lại nhiều lần không trùng", async () => {
    await chamVaChot(dt, tuan[0], lop, ["9", "8.5", "7"]);
    expect(await ds.chayYeuCau(nc(dt))).toMatchObject({ ok: true });
    await chamVaChot(dt, tuan[1], lop, ["8", "9.25", "10"]);
    expect(await ds.chayYeuCau(nc(dt))).toMatchObject({ ok: true });
    await ds.dongBoNgay(dt, { loai: "DONG_BO_LAI", tuanId: tuan[1] });
    await ds.dongBoNgay(dt, { loai: "TOAN_BO" });
    const bang = gg.xem((await fileHienTai(A.truongId))!);
    const n = tuan.length;
    const dong = bang.slice(4);
    expect(dong).toHaveLength(3);
    expect(dong[0].slice(0, 4)).toEqual([1, "10A1", 9, 8]);
    expect(dong[1].slice(2 + n, 5 + n)).toEqual([17.75, "", 17.75]);
    expect(bang[3][2]).toBe("HK1");
    const st = await ds.trangThaiGoogle(dt);
    expect(st.tuan.map((t) => t.trangThai)).toEqual(["THANH_CONG", "THANH_CONG"]);
    expect(st.lichSu[0]).toMatchObject({ trangThai: "THANH_CONG", soLop: 3, soThanhCong: 3, soThatBai: 0 });
  });
  it("mở chốt thì kết quả cũ không còn hiệu lực; chốt lại thì sheet cập nhật điểm mới", async () => {
    await ct.moChot(dt, { tuanId: tuan[0], lyDo: "Sửa điểm 10A1" });
    await cd.luuDiem(dt, { tuanId: tuan[0], lopId: lop[0].id, tinhTrang: "CO_DIEM", diem: "6" });
    await ct.chotTuan(dt, tuan[0]);
    await ds.dongBoNgay(dt, { loai: "SAU_CHOT", tuanId: tuan[0] });
    expect(gg.xem((await fileHienTai(A.truongId))!)[4][2]).toBe(6);
  });
  it("tuần chưa chốt: điểm tạm tính vẫn đồng bộ, cột ghi (tạm)", async () => {
    await cd.luuDiem(dt, { tuanId: tuan[2], lopId: lop[1].id, tinhTrang: "CO_DIEM", diem: "7.5" });
    expect(await ds.yeuCauSauNhapDiem(dt, tuan[2])).toBe(true);
    expect(await ds.chayYeuCau(nc(dt))).toMatchObject({ ok: true });
    const bang = gg.xem((await fileHienTai(A.truongId))!);
    expect(bang[2][4]).toBe("Tuần 3 (tạm)");
    expect(bang[5][4]).toBe(7.5);
    await cd.xoaDiem(dt, { tuanId: tuan[2], lopId: lop[1].id });
  });
  it("lỗi tạm thời của Google: chờ đồng bộ lại, kết quả chốt không mất; thử lại thì thành công", async () => {
    gg.g.loiTiep.push(503);
    await chamVaChot(dt, tuan[2], lop, ["5", "5", "5"]);
    const kq1 = await ds.chayYeuCau(nc(dt));
    expect(kq1).toMatchObject({ ok: false });
    expect((await ds.trangThaiGoogle(dt)).lichSu[0].trangThai).toBe("CHO_LAI");
    expect((await ct.trangThaiChot(dt, tuan[2])).trangThai).toBe("DA_CHOT");
    expect((await thongBao(dt)).ds.some((x) => x.loai === "Google Sheets")).toBe(true);
    gg.g.loiTiep.push(503);
    expect(await ds.chayCoThuLai(nc(dt))).toMatchObject({ ok: true });
  });
  it("file bị xóa trên Google: tự tạo file mới từ dữ liệu gốc", async () => {
    const cu = (await fileHienTai(A.truongId))!;
    gg.g.bang.get(cu)!.daXoa = true;
    expect(await ds.dongBoNgay(dt, { loai: "TOAN_BO" })).toMatchObject({ ok: true });
    const moi = (await fileHienTai(A.truongId))!;
    expect(moi).not.toBe(cu);
    expect(gg.xem(moi)[4][2]).toBe(6);
  });
  it("token bị thu hồi: cần kết nối lại, yêu cầu chờ; kết nối lại thì tự đồng bộ tồn đọng", async () => {
    for (const k of gg.g.refresh.keys()) gg.g.thuHoi.add(k);
    await ds.yeuCauDongBo(dt, { loai: "DONG_BO_LAI", tuanId: tuan[0] });
    expect(await ds.chayCoThuLai(nc(dt))).toMatchObject({ ok: false });
    expect((await ds.trangThaiGoogle(dt)).ketNoi?.trangThai).toBe("CAN_KET_NOI_LAI");
    expect((await thongBao(pt)).ds.some((x) => /kết nối lại/i.test(x.noiDung))).toBe(true);
    expect(await ds.yeuCauDongBo(dt, { loai: "TOAN_BO" })).not.toBeNull(); // vẫn xếp hàng, chờ lại
    await ds.luuKetNoi(dt, await doiMa(gg.dongY("doantruonga@gmail.com"), URI));
    const st = await ds.trangThaiGoogle(dt);
    expect(st.ketNoi?.trangThai).toBe("HOAT_DONG");
    expect(st.lichSu.filter((x) => x.trangThai === "CHO_LAI" || x.trangThai === "CHUA")).toEqual([]);
  });
});

describe("Hai trường, đổi email, ngắt kết nối, lịch chạy", () => {
  it("trường B kết nối email riêng, chỉ ghi vào file của mình; không thấy kết nối của A", async () => {
    await ds.khaiBaoEmail(dtB, "doantruongb@gmail.com");
    await ds.xacMinhEmail(dtB, await doiMa(gg.dongY("doantruongb@gmail.com"), URI));
    await ds.luuKetNoi(dtB, await doiMa(gg.dongY("doantruongb@gmail.com"), URI));
    const fa = (await fileHienTai(A.truongId))!, fb = (await fileHienTai(B.truongId))!;
    expect(gg.g.bang.get(fb)!.chu).toBe("doantruongb@gmail.com");
    expect(gg.g.bang.get(fa)!.chu).toBe("doantruonga@gmail.com");
    const truocA = JSON.stringify(gg.xem(fa));
    await chamVaChot(dtB, tuanB, lopB, ["9", "9"]);
    await ds.chayYeuCau(nc(dtB));
    expect(JSON.stringify(gg.xem(fa))).toBe(truocA);
    expect(gg.xem(fb).slice(4).map((r) => r[1])).toEqual(["6A", "6B"]);
    expect((await ds.trangThaiGoogle(dtB)).ketNoi?.email).toBe("doantruongb@gmail.com");
  });
  it("đổi email: file mới cho email mới, file cũ được chia sẻ và giữ lại, token cũ bị thu hồi", async () => {
    const cu = (await fileHienTai(A.truongId))!;
    await ds.khaiBaoEmail(dt, "doantruongmoi@gmail.com");
    await ds.xacMinhEmail(dt, await doiMa(gg.dongY("doantruongmoi@gmail.com"), URI));
    expect(await ds.luuKetNoi(dt, await doiMa(gg.dongY("doantruongmoi@gmail.com"), URI))).toMatch(/Đã đổi sang/);
    const moi = (await fileHienTai(A.truongId))!;
    expect(moi).not.toBe(cu);
    expect(gg.g.bang.get(moi)!.chu).toBe("doantruongmoi@gmail.com");
    expect(gg.g.bang.get(cu)!.chiaSe.has("doantruongmoi@gmail.com")).toBe(true);
    expect(gg.g.bang.get(cu)!.daXoa).toBeFalsy();
    const st = await ds.trangThaiGoogle(dt);
    expect(st.fileCu.length).toBeGreaterThanOrEqual(1);
    expect(st.ketNoi?.email).toBe("doantruongmoi@gmail.com");
  });
  it("lịch chạy hằng ngày xử lý yêu cầu tồn đọng của các trường", async () => {
    gg.g.loiTiep.push(503);
    await ds.dongBoNgay(dtB, { loai: "TOAN_BO" }).catch(() => null);
    gg.g.loiTiep.length = 0;
    await ds.yeuCauDongBo(dtB, { loai: "TOAN_BO" });
    const kq = await ds.chayTonDong();
    expect(kq.soTruong).toBeGreaterThanOrEqual(1);
    expect((await ds.trangThaiGoogle(dtB)).lichSu[0].trangThai).toBe("THANH_CONG");
  });
  it("ngắt kết nối: thu hồi token, không đồng bộ nữa, file vẫn còn", async () => {
    const f = (await fileHienTai(B.truongId))!;
    await expect(ds.ngatKetNoi(pt)).rejects.toThrow(/quyền/i);
    await ds.ngatKetNoi(dtB);
    expect((await ds.trangThaiGoogle(dtB)).ketNoi).toBeNull();
    expect(await ds.yeuCauDongBo(dtB, { loai: "TOAN_BO" })).toBeNull();
    expect(gg.g.bang.get(f)!.daXoa).toBeFalsy();
    expect(gg.g.thuHoi.size).toBeGreaterThan(0);
  });
});
