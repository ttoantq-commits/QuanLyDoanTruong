import { afterAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { dongPool } from "@/lib/db";
import { docPhien, type PhienTruong } from "@/lib/services/xac-thuc";
import { cauHinhEmailTruong, datEmailCuaToi, datLaiBangLienKet, guiThuEmailTruong, kiemTraLienKetDatLai, luuCauHinhEmailTruong, yeuCauDatLaiMatKhau } from "@/lib/services/email-tai-khoan";
import { dangNhapEmail } from "@/lib/services/dang-ky";
import { datEmailTaiKhoan, datLaiMatKhau, taoTaiKhoan } from "@/lib/services/tai-khoan";
import { dangNhapLai, taoQtht, taoTruongVaQtt } from "./tien-ich";

afterAll(async () => { await dongPool(); });

describe("Email tài khoản & quên mật khẩu", () => {
  it("gắn email, quên mật khẩu gửi liên kết, đặt lại một lần, đăng nhập bằng email", async () => {
    process.env.SMTP_USER = "x"; process.env.SMTP_PASS = "y"; process.env.SMTP_GIA = "1";
    const hop: { den: string; noiDung: string }[] = [];
    (globalThis as { __emailDaGui?: unknown[] }).__emailDaGui = hop;
    const { phien: q } = await taoQtht();
    const t = await taoTruongVaQtt(q);
    const { matKhauTam } = await taoTaiKhoan(t.phien, { tenDangNhap: "nguyenvanan", hoTen: "Nguyễn Văn An", vaiTro: ["CO_DO"] });
    const tenDay = `${t.ma.toLowerCase()}.nguyenvanan`;
    const a = await dangNhapLai("", tenDay, matKhauTam);
    const email = `an${Date.now()}@vidu.vn`;
    await expect(datEmailCuaToi(a.phien, { email, matKhau: "sai" })).rejects.toThrow(/không đúng/);
    await datEmailCuaToi(a.phien, { email: email.toUpperCase(), matKhau: matKhauTam });
    // Email trùng bị từ chối khi quản trị gắn cho người khác
    const b = await taoTaiKhoan(t.phien, { tenDangNhap: "bgh1", hoTen: "B", vaiTro: ["BGH"] });
    const dsB = (await import("@/lib/services/tai-khoan")).danhSachTaiKhoan;
    const idB = (await dsB(t.phien)).find((x) => x.tenDangNhap.endsWith(".bgh1"))!.id;
    await expect(datEmailTaiKhoan(t.phien, idB, email)).rejects.toThrow(/tài khoản khác/);
    expect(b.matKhauTam).toBeTruthy();

    // Tài khoản không tồn tại: vẫn trả lời chung, không gửi
    await yeuCauDatLaiMatKhau({ tenHoacEmail: `${t.ma}.khongco`, goc: "http://x" });
    expect(hop.length).toBe(0);
    const tb = await yeuCauDatLaiMatKhau({ tenHoacEmail: tenDay, goc: "http://x" });
    expect(tb).toMatch(/Nếu tài khoản có gắn email/);
    expect(hop.length).toBe(1);
    expect(hop[0].den).toBe(email);
    const token = hop[0].noiDung.match(/t=([\w-]+)/)![1];
    expect(await kiemTraLienKetDatLai(token)).toBe(tenDay);
    await expect(datLaiBangLienKet({ token, matKhauMoi: "ngan" })).rejects.toThrow(/ít nhất 8/);
    await datLaiBangLienKet({ token, matKhauMoi: "MatKhauMoi2026" });
    expect(await docPhien(a.token)).toBeNull(); // phiên cũ bị thu hồi
    await expect(datLaiBangLienKet({ token, matKhauMoi: "MatKhauKhac2026" })).rejects.toThrow(/hết hạn|đã được dùng/);
    const r = await dangNhapEmail({ email, matKhau: "MatKhauMoi2026" });
    expect(((await docPhien(r.token)) as PhienTruong).nguoiDung.tenDangNhap).toBe(tenDay);

    // Gmail riêng của trường: lưu (mã hóa), gửi thư thử, thư quên mật khẩu đi từ Gmail đó
    await expect(luuCauHinhEmailTruong(t.phien, { diaChi: "dt@gmail.com", matKhau: "", tenHienThi: "" })).rejects.toThrow(/mật khẩu ứng dụng/);
    await luuCauHinhEmailTruong(t.phien, { diaChi: "dt@gmail.com", matKhau: "abcd efgh ijkl mnop", tenHienThi: "Đoàn trường" });
    expect(await cauHinhEmailTruong(t.phien)).toEqual({ diaChi: "dt@gmail.com", tenHienThi: "Đoàn trường", daCo: true, hoatDong: false });
    await luuCauHinhEmailTruong(t.phien, { diaChi: "dt@gmail.com", matKhau: "", tenHienThi: "Đoàn trường" }); // giữ mật khẩu cũ
    expect(await guiThuEmailTruong(t.phien)).toBe("dt@gmail.com");
    expect((await cauHinhEmailTruong(t.phien)).hoatDong).toBe(true);
    await luuCauHinhEmailTruong(t.phien, { diaChi: "dt@gmail.com", matKhau: "mat khau moi", tenHienThi: "" });
    expect((await cauHinhEmailTruong(t.phien)).hoatDong).toBe(false); // đổi mật khẩu → phải kiểm tra lại
    await guiThuEmailTruong(t.phien);
    await yeuCauDatLaiMatKhau({ tenHoacEmail: email, goc: "http://x" });
    expect((hop.at(-1) as unknown as { tu: string }).tu).toBe("dt@gmail.com");

    // Quản trị đặt mật khẩu cụ thể
    const k = await datLaiMatKhau(t.phien, idB, null, "abc123");
    expect(k.matKhauTam).toBe("abc123");
    expect((await dangNhapLai("", `${t.ma.toLowerCase()}.bgh1`, "abc123")).phien.nguoiDung.phaiDoiMk).toBe(true);
  });
});
