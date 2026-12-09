import { afterAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import { dangNhapTruong, dangNhapQtht, docPhien, doiMatKhau, dangXuat, LOI_DANG_NHAP, LOI_KHOA_TAM, type PhienTruong } from "@/lib/services/xac-thuc";
import { suaTruong, khoaQtt, datLaiMatKhauQtt, taoTruong, taoQtt } from "@/lib/services/he-thong";
import { taoTaiKhoan, khoaTaiKhoan, datLaiMatKhau } from "@/lib/services/tai-khoan";
import { batBuocVaiTro } from "@/lib/services/phan-quyen";
import { admin, taoQtht, taoTruongVaQtt, ten } from "./tien-ich";

afterAll(async () => { await dongPool(); });

describe("Đăng nhập tài khoản trường", () => {
  it("đúng mã trường + tên + mật khẩu thì vào được; không phân biệt hoa thường ở mã trường và tên đăng nhập", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const { token } = await dangNhapTruong({ maTruong: t.ma.toLowerCase(), tenDangNhap: "QTT", matKhau: t.matKhau });
    const p = (await docPhien(token)) as PhienTruong;
    expect(p.loai).toBe("TRUONG");
    expect(p.truong.ma).toBe(t.ma);
    expect(p.vaiTro.map((v) => v.vaiTro)).toEqual(["QUAN_TRI_TRUONG"]);
  });

  it("sai mật khẩu, sai tên, sai mã trường đều trả về cùng một thông báo chung", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: "sai_mat_khau" })).rejects.toThrow(LOI_DANG_NHAP);
    await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "khongco", matKhau: t.matKhau })).rejects.toThrow(LOI_DANG_NHAP);
    await expect(dangNhapTruong({ maTruong: "KHONGCO", tenDangNhap: "qtt", matKhau: t.matKhau })).rejects.toThrow(LOI_DANG_NHAP);
  });

  it("sai 5 lần trong 15 phút thì bị chặn tạm, kể cả khi nhập đúng", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    for (let i = 0; i < 5; i++) {
      await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: "sai" + i })).rejects.toThrow(LOI_DANG_NHAP);
    }
    await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: t.matKhau })).rejects.toThrow(LOI_KHOA_TAM);
  });

  it("tài khoản mới phải đổi mật khẩu trước khi dùng chức năng", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const { matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: "pt1", hoTen: "Phụ trách", vaiTro: ["PHU_TRACH"] });
    const { token, phaiDoiMk } = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "pt1", matKhau: matKhauTam });
    expect(phaiDoiMk).toBe(true);
    const p = (await docPhien(token)) as PhienTruong;
    expect(() => batBuocVaiTro(p, "PHU_TRACH")).toThrow(/đổi mật khẩu/);
  });

  it("đổi mật khẩu: kiểm tra mật khẩu cũ, tối thiểu 8 ký tự, không trùng tên; thu hồi mọi phiên cũ", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const { matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: "doantruong1", hoTen: "Đoàn trường", vaiTro: ["DOAN_TRUONG"] });
    const a = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "doantruong1", matKhau: matKhauTam });
    const b = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "doantruong1", matKhau: matKhauTam });
    const pa = (await docPhien(a.token)) as PhienTruong;
    await expect(doiMatKhau(pa, { matKhauCu: "sai", matKhauMoi: "MatKhau12345" })).rejects.toThrow(/hiện tại không đúng/);
    await expect(doiMatKhau(pa, { matKhauCu: matKhauTam, matKhauMoi: "ngan" })).rejects.toThrow(/ít nhất 8/);
    await expect(doiMatKhau(pa, { matKhauCu: matKhauTam, matKhauMoi: "DOANTRUONG1" })).rejects.toThrow(/trùng tên đăng nhập/);
    await doiMatKhau(pa, { matKhauCu: matKhauTam, matKhauMoi: "MatKhau12345" });
    expect(await docPhien(a.token)).toBeNull();
    expect(await docPhien(b.token)).toBeNull();
    const c = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "doantruong1", matKhau: "MatKhau12345" });
    expect(c.phaiDoiMk).toBe(false);
  });

  it("khóa tài khoản: phiên đang mở bị từ chối ngay; đặt lại mật khẩu cũng thu hồi phiên", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const { id, matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: "cd1", hoTen: "Cờ đỏ", vaiTro: ["CO_DO"] });
    const a = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "cd1", matKhau: matKhauTam });
    expect(await docPhien(a.token)).not.toBeNull();
    await khoaTaiKhoan(t.phien, id, true);
    expect(await docPhien(a.token)).toBeNull();
    await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "cd1", matKhau: matKhauTam })).rejects.toThrow(LOI_DANG_NHAP);
    await khoaTaiKhoan(t.phien, id, false);
    const b = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "cd1", matKhau: matKhauTam });
    const { matKhauTam: mk2 } = await datLaiMatKhau(t.phien, id);
    expect(await docPhien(b.token)).toBeNull();
    await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "cd1", matKhau: matKhauTam })).rejects.toThrow(LOI_DANG_NHAP);
    expect((await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "cd1", matKhau: mk2 })).phaiDoiMk).toBe(true);
  });

  it("QTT không tự khóa mình được", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    await expect(khoaTaiKhoan(t.phien, t.phien.nguoiDung.id, true)).rejects.toThrow(/chính mình/);
  });

  it("đăng xuất thu hồi phiên; đăng xuất mọi thiết bị thu hồi tất cả", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const a = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: t.matKhau });
    const b = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: t.matKhau });
    await dangXuat(a.token);
    expect(await docPhien(a.token)).toBeNull();
    expect(await docPhien(b.token)).not.toBeNull();
    await dangXuat(b.token, true);
    expect(await docPhien(b.token)).toBeNull();
    expect(await docPhien(t.token)).toBeNull();
  });

  it("phiên hết hạn do không hoạt động quá 8 giờ thì bị từ chối", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const a = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: t.matKhau });
    const db = await admin();
    await db.query(`UPDATE phien_dang_nhap SET hoat_dong_luc = now() - interval '9 hours' WHERE nguoi_dung_id = $1`, [t.phien.nguoiDung.id]);
    await db.end();
    expect(await docPhien(a.token)).toBeNull();
  });

  it("mã phiên giả hoặc rỗng không hợp lệ", async () => {
    expect(await docPhien("")).toBeNull();
    expect(await docPhien("abc")).toBeNull();
    expect(await docPhien("x".repeat(500))).toBeNull();
  });
});

describe("Quản trị hệ thống", () => {
  it("tạm khóa trường: mọi phiên của trường bị từ chối, không đăng nhập được; mở lại thì dùng tiếp", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    await suaTruong(q, t.truongId, { trangThai: "TAM_KHOA" });
    expect(await docPhien(t.token)).toBeNull();
    await expect(dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: t.matKhau })).rejects.toThrow(LOI_DANG_NHAP);
    await suaTruong(q, t.truongId, { trangThai: "HOAT_DONG" });
    expect(await docPhien(t.token)).not.toBeNull();
  });

  it("mã trường trùng (không phân biệt hoa thường) bị từ chối", async () => {
    const { phien: q } = await taoQtht();
    const ma = ten("TR");
    await taoTruong(q, { ma, ten: "A", laGiaLap: false });
    await expect(taoTruong(q, { ma: ma.toLowerCase(), ten: "B", laGiaLap: false })).rejects.toMatchObject({ constraint: "truong_ma_uq" });
  });

  it("không tạo QTT cho trường đã ngừng hoạt động", async () => {
    const { phien: q } = await taoQtht();
    const id = await taoTruong(q, { ma: ten("N"), ten: "Ngừng", laGiaLap: false });
    await suaTruong(q, id, { trangThai: "NGUNG_HOAT_DONG" });
    await expect(taoQtt(q, id, { tenDangNhap: "qtt", hoTen: "A" })).rejects.toThrow(/ngừng hoạt động/);
  });

  it("khóa và đặt lại mật khẩu QTT", async () => {
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    await khoaQtt(q, t.truongId, t.phien.nguoiDung.id, true);
    expect(await docPhien(t.token)).toBeNull();
    const { matKhauTam } = await datLaiMatKhauQtt(q, t.truongId, t.phien.nguoiDung.id);
    const r = await dangNhapTruong({ maTruong: t.ma, tenDangNhap: "qtt", matKhau: matKhauTam });
    expect(r.phaiDoiMk).toBe(true);
  });

  it("QTHT đăng nhập ở trang riêng; tài khoản trường không đăng nhập vào trang QTHT được", async () => {
    const q = await taoQtht();
    const t = await taoTruongVaQtt(q.phien);
    await expect(dangNhapQtht({ tenDangNhap: "qtt", matKhau: t.matKhau })).rejects.toThrow(LOI_DANG_NHAP);
    const r = await dangNhapQtht({ tenDangNhap: q.tenDangNhap, matKhau: q.matKhau });
    expect((await docPhien(r.token))?.loai).toBe("HE_THONG");
  });
});
