import { afterAll, describe, expect, it } from "vitest";
import { dongPool } from "@/lib/db";
import { theoDoiTruong } from "@/lib/services/he-thong";
import { taoQtht, taoTruongVaQtt } from "./tien-ich";

afterAll(async () => { await dongPool(); });

describe("QTHT theo dõi các trường", () => {
  it("đếm tài khoản, người dùng 7 ngày, lần hoạt động cuối theo từng trường", async () => {
    const { phien } = await taoQtht();
    const a = await taoTruongVaQtt(phien);
    const ds = await theoDoiTruong(phien);
    const t = ds.find((x) => x.id === a.truongId)!;
    expect(t.soTaiKhoan).toBe(1);
    expect(t.theoVaiTro.QUAN_TRI_TRUONG).toBe(1);
    expect(t.dung7Ngay).toBe(1);
    expect(t.lanCuoi).toBeInstanceOf(Date);
    expect(t.tuDangKy).toBe(false);
    expect(t.moi30Ngay).toBe(true);
  });
});

describe("Quản trị hệ thống đăng nhập bằng email", () => {
  it("đăng nhập bằng email, Google, và quên mật khẩu qua email", async () => {
    const { dangNhapQtht, dangNhapQthtGoogle, docPhien, laEmailQtht } = await import("@/lib/services/xac-thuc");
    const { yeuCauDatLaiMatKhau, kiemTraLienKetDatLai, datLaiBangLienKet } = await import("@/lib/services/email-tai-khoan");
    const { admin } = await import("./tien-ich");
    process.env.SMTP_USER = "x"; process.env.SMTP_PASS = "y"; process.env.SMTP_GIA = "1";
    const hop: { den: string; noiDung: string }[] = [];
    (globalThis as { __emailDaGui?: unknown[] }).__emailDaGui = hop;
    const { tenDangNhap, matKhau } = await taoQtht();
    const email = `qt${Date.now()}@vidu.vn`;
    const db = await admin();
    await db.query(`UPDATE qldt.quan_tri_he_thong SET email = $2 WHERE ten_dang_nhap = $1`, [tenDangNhap, email]);
    await db.end();
    expect(await laEmailQtht(email.toUpperCase())).toBe(true);
    expect(await laEmailQtht("khongco@vidu.vn")).toBe(false);
    const r = await dangNhapQtht({ tenDangNhap: email, matKhau });
    expect((await docPhien(r.token))?.loai).toBe("HE_THONG");
    expect(await dangNhapQthtGoogle({ email, emailDaXacMinh: false })).toBeNull();
    // Mật khẩu mặc định (phải đổi): đăng nhập Google không bị bắt đổi, đăng nhập lại nhiều lần vẫn được
    const db2 = await admin();
    await db2.query(`UPDATE qldt.quan_tri_he_thong SET phai_doi_mk = true WHERE lower(email) = $1`, [email]);
    await db2.end();
    for (let i = 0; i < 2; i++) {
      const g = await dangNhapQthtGoogle({ email, emailDaXacMinh: true });
      expect(g?.phaiDoiMk).toBe(false);
      const pg = await docPhien(g!.token);
      expect(pg?.loai === "HE_THONG" && pg.qtht.phaiDoiMk).toBe(false);
    }
    expect((await dangNhapQtht({ tenDangNhap: email, matKhau })).phaiDoiMk).toBe(true);

    await yeuCauDatLaiMatKhau({ tenHoacEmail: email, goc: "http://x" });
    expect(hop.at(-1)?.den).toBe(email);
    const token = hop.at(-1)!.noiDung.match(/t=([\w-]+)/)![1];
    expect(token.startsWith("q-")).toBe(true);
    expect(await kiemTraLienKetDatLai(token)).toBe(email);
    await datLaiBangLienKet({ token, matKhauMoi: "MatKhauMoiQt789" });
    expect(await docPhien(r.token)).toBeNull();
    expect((await dangNhapQtht({ tenDangNhap: email, matKhau: "MatKhauMoiQt789" })).phaiDoiMk).toBe(false);
    await expect(datLaiBangLienKet({ token, matKhauMoi: "MatKhauKhac123" })).rejects.toThrow(/hết hạn|đã được dùng/);
  });
});
