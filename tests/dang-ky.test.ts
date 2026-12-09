import { afterAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import * as dk from "@/lib/services/dang-ky";
import { docPhien, type PhienTruong } from "@/lib/services/xac-thuc";
import { layThongTinTruong, luuThongTinTruong } from "@/lib/services/thong-tin-truong";
import { taoTaiKhoan } from "@/lib/services/tai-khoan";
import { danhSachLop, taoNhieuLop } from "@/lib/services/nam-hoc";
import { ten } from "./tien-ich";

afterAll(async () => { await dongPool(); });

const mau = (ma: string, email: string) => ({
  hoTen: "Nguyễn Văn A", email, maTruong: ma, tenTruong: "Trường THPT Thử", tenDonVi: "Đoàn trường THPT Thử", capTren: "Huyện Đoàn X", diaDanh: "Tuyên Quang",
});

describe("Tự đăng ký trường", () => {
  it("năm học theo ngày: từ tháng 8 là năm học mới", () => {
    expect(dk.namHocTheoNgay("2026-12-09").ten).toBe("2026-2027");
    expect(dk.namHocTheoNgay("2027-03-01").ten).toBe("2026-2027");
    expect(dk.namHocTheoNgay("2027-08-01").ten).toBe("2027-2028");
  });

  it("đăng ký bằng email tạo trường, QTT + PT, năm học, tổ chức; đăng nhập lại bằng email hoặc mã trường", async () => {
    const ma = ten("DK").toUpperCase().slice(0, 20);
    const email = `${ma.toLowerCase()}@vidu.vn`;
    await expect(dk.dangKyTruong({ ...mau(ma, email), matKhau: "ngan" })).rejects.toThrow(/8 ký tự/);
    const r = await dk.dangKyTruong({ ...mau(ma.toLowerCase(), email.toUpperCase()), matKhau: "MatKhau12345" }, { ip: "203.0.113.7" });
    expect(r.maTruong).toBe(ma);
    const p = (await docPhien(r.token)) as PhienTruong;
    expect(p.truong.ma).toBe(ma);
    expect(p.nguoiDung.tenDangNhap).toBe(`${ma.toLowerCase()}.quantri`);
    expect(p.vaiTro.map((v) => v.vaiTro).sort()).toEqual(["PHU_TRACH", "QUAN_TRI_TRUONG"]);
    expect(p.namHoc?.ten).toMatch(/^\d{4}-\d{4}$/);
    const tt = await layThongTinTruong(p);
    expect(tt).toMatchObject({ tenDonVi: "Đoàn trường THPT Thử", capTren: "Huyện Đoàn X", email: email.toLowerCase() });

    // Dùng được ngay: tạo lớp, tạo tài khoản cờ đỏ
    await taoNhieuLop(p, "10A1\n10A2");
    expect((await danhSachLop(p)).length).toBe(2);
    const { matKhauTam } = await taoTaiKhoan(p, { tenDangNhap: "codo1", hoTen: "Cờ đỏ", vaiTro: ["CO_DO"] });
    expect(matKhauTam).toBeTruthy();

    // Đăng nhập lại bằng email (không phân biệt hoa thường) và sai mật khẩu
    expect((await dk.dangNhapEmail({ email: email.toUpperCase(), matKhau: "MatKhau12345" })).token).toBeTruthy();
    await expect(dk.dangNhapEmail({ email, matKhau: "sai-mat-khau" })).rejects.toThrow(/không đúng/);
    await expect(dk.dangNhapEmail({ email: "khongco@vidu.vn", matKhau: "MatKhau12345" })).rejects.toThrow(/không đúng/);

    // Trùng email / trùng mã trường
    await expect(dk.dangKyTruong({ ...mau(ma + "X", email), matKhau: "MatKhau12345" })).rejects.toThrow(/Email này đã đăng ký/);
    await expect(dk.dangKyTruong({ ...mau(ma, "khac" + email), matKhau: "MatKhau12345" })).rejects.toThrow(/Mã trường đã có/);

    // Sửa thông tin trường
    await luuThongTinTruong(p, { tenTruong: "Trường THPT Thử Mới", tenDonVi: "Đoàn trường Mới", capTren: "", diaDanh: "", biThu: "Trần B", hieuTruong: "" });
    expect(await layThongTinTruong(p)).toMatchObject({ tenTruong: "Trường THPT Thử Mới", tenDonVi: "Đoàn trường Mới", biThu: "Trần B", capTren: "" });
  });

  it("đăng ký bằng Google; lần sau Google vào thẳng; Google trùng email đã xác minh thì tự gắn", async () => {
    const ma = ten("GG").toUpperCase().slice(0, 20);
    const email = `${ma.toLowerCase()}@gmail.com`;
    expect(await dk.dangNhapGoogle({ sub: "sub-" + ma, email, emailDaXacMinh: true })).toBeNull();
    const r = await dk.dangKyTruong({ ...mau(ma, email), google: { sub: "sub-" + ma } });
    expect(r.token).toBeTruthy();
    expect(await dk.dangNhapGoogle({ sub: "sub-" + ma, email: "doi@gmail.com", emailDaXacMinh: true })).toBeTruthy();

    // Người đăng ký bằng email, sau đó bấm Google cùng email
    const ma2 = ten("EM").toUpperCase().slice(0, 20);
    const email2 = `${ma2.toLowerCase()}@gmail.com`;
    await dk.dangKyTruong({ ...mau(ma2, email2), matKhau: "MatKhau12345" });
    expect(await dk.dangNhapGoogle({ sub: "sub-" + ma2, email: email2, emailDaXacMinh: false })).toBeNull();
    expect(await dk.dangNhapGoogle({ sub: "sub-" + ma2, email: email2, emailDaXacMinh: true })).toBeTruthy();
    await expect(dk.dangNhapGoogle({ sub: "sub-khac", email: email2, emailDaXacMinh: true })).rejects.toThrow(/Google khác/);
  });

  it("giới hạn số lần đăng ký mỗi IP mỗi ngày", async () => {
    const ip = "198.51.100.9";
    for (let i = 0; i < 5; i++) {
      const ma = ten("IP").toUpperCase().slice(0, 20);
      await dk.dangKyTruong({ ...mau(ma, `${ma.toLowerCase()}@vidu.vn`), matKhau: "MatKhau12345" }, { ip });
    }
    const ma = ten("IP").toUpperCase().slice(0, 20);
    await expect(dk.dangKyTruong({ ...mau(ma, `${ma.toLowerCase()}@vidu.vn`), matKhau: "MatKhau12345" }, { ip })).rejects.toThrow(/quá nhiều/);
  });
});
