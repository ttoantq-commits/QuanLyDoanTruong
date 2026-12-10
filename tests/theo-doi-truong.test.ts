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
