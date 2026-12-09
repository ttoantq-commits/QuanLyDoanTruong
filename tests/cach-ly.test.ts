// Nhóm kiểm thử cách ly dữ liệu giữa các trường (G0_FINAL 11.2, 12 nhóm 2).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
import { dongPool, giaoDich } from "@/lib/db";
import { khoaTaiKhoan, datLaiMatKhau, suaHoTen, taoTaiKhoan, danhSachTaiKhoan, xemNhatKy } from "@/lib/services/tai-khoan";
import { danhSachQtt } from "@/lib/services/he-thong";
import { admin, taoQtht, taoTruongVaQtt } from "./tien-ich";

type T = Awaited<ReturnType<typeof taoTruongVaQtt>>;
let A: T, B: T, qtht: Awaited<ReturnType<typeof taoQtht>>;
let lopB: string, namHocA: string;
let app: Client;

async function voiNguCanh<R>(cheDo: string, truongId: string | null, fn: () => Promise<R>): Promise<R> {
  await app.query("BEGIN");
  try {
    await app.query(`SELECT set_config('app.che_do',$1,true), set_config('app.truong_id',$2,true)`, [cheDo, truongId ?? ""]);
    return await fn();
  } finally {
    await app.query("ROLLBACK");
  }
}

beforeAll(async () => {
  qtht = await taoQtht();
  A = await taoTruongVaQtt(qtht.phien);
  B = await taoTruongVaQtt(qtht.phien);
  await taoTaiKhoan(A.phien, { tenDangNhap: "cungten", hoTen: "Người A", vaiTro: ["PHU_TRACH"] });
  await taoTaiKhoan(B.phien, { tenDangNhap: "cungten", hoTen: "Người B", vaiTro: ["PHU_TRACH"] });
  // Năm học + lớp tạo bằng superuser (chức năng năm học/lớp làm ở module 2)
  const db = await admin();
  namHocA = (await db.query(`INSERT INTO nam_hoc (truong_id, ten, tu_ngay, den_ngay, hien_tai) VALUES ($1,'2026-2027','2026-09-01','2027-05-31',true) RETURNING id`, [A.truongId])).rows[0].id;
  const nhB = (await db.query(`INSERT INTO nam_hoc (truong_id, ten, tu_ngay, den_ngay, hien_tai) VALUES ($1,'2026-2027','2026-09-01','2027-05-31',true) RETURNING id`, [B.truongId])).rows[0].id;
  lopB = (await db.query(`INSERT INTO lop (truong_id, nam_hoc_id, ten, khoi) VALUES ($1,$2,'10A1',10) RETURNING id`, [B.truongId, nhB])).rows[0].id;
  await db.end();
  app = new Client({ connectionString: process.env.APP_DATABASE_URL, options: "-c search_path=qldt" });
  await app.connect();
});

afterAll(async () => {
  await app.end();
  await dongPool();
});

describe("Cách ly trong CSDL (Row-Level Security)", () => {
  it("không đặt ngữ cảnh trường thì không thấy dòng nào", async () => {
    const r = await app.query("SELECT count(*)::int AS n FROM nguoi_dung");
    expect(r.rows[0].n).toBe(0);
    const r2 = await app.query("SELECT count(*)::int AS n FROM lich_su_thay_doi");
    expect(r2.rows[0].n).toBe(0);
  });

  it("ngữ cảnh trường A chỉ thấy tài khoản, năm học, lớp, nhật ký của A", async () => {
    await voiNguCanh("TRUONG", A.truongId, async () => {
      const nd = await app.query("SELECT DISTINCT truong_id::text FROM nguoi_dung");
      expect(nd.rows.map((x) => x.truong_id)).toEqual([A.truongId]);
      const lop = await app.query("SELECT count(*)::int AS n FROM lop WHERE id = $1", [lopB]);
      expect(lop.rows[0].n).toBe(0);
      const ls = await app.query("SELECT DISTINCT truong_id::text FROM lich_su_thay_doi");
      expect(ls.rows.map((x) => x.truong_id)).toEqual([A.truongId]);
    });
  });

  it("ngữ cảnh A không ghi được dòng mang truong_id của B", async () => {
    await expect(
      voiNguCanh("TRUONG", A.truongId, () =>
        app.query(`INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam) VALUES ($1,'xamnhap','X','x')`, [B.truongId]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("ngữ cảnh A không sửa được dòng của B (0 dòng bị ảnh hưởng)", async () => {
    const n = await voiNguCanh("TRUONG", A.truongId, async () =>
      (await app.query(`UPDATE nguoi_dung SET ho_ten = 'bi sua' WHERE truong_id = $1`, [B.truongId])).rowCount,
    );
    expect(n).toBe(0);
  });

  it("khóa ngoại kép chặn gắn lớp của trường B vào tài khoản trường A", async () => {
    await expect(
      voiNguCanh("TRUONG", A.truongId, () =>
        app.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro, lop_id) VALUES ($1,$2,'GVCN',$3)`,
          [A.truongId, A.phien.nguoiDung.id, lopB]),
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("tài khoản ứng dụng không xóa được dữ liệu, không sửa được nhật ký", async () => {
    await expect(voiNguCanh("TRUONG", A.truongId, () => app.query(`DELETE FROM nguoi_dung`))).rejects.toThrow(/permission denied/);
    await expect(voiNguCanh("TRUONG", A.truongId, () => app.query(`DELETE FROM lich_su_thay_doi`))).rejects.toThrow(/permission denied/);
    await expect(voiNguCanh("TRUONG", A.truongId, () => app.query(`UPDATE lich_su_thay_doi SET ly_do = 'x'`))).rejects.toThrow(/permission denied/);
    await expect(voiNguCanh("TRUONG", A.truongId, () => app.query(`UPDATE nguoi_dung SET truong_id = $1`, [B.truongId]))).rejects.toThrow(/permission denied/);
  });

  it("chế độ HE_THONG chỉ thấy tài khoản, không thấy năm học, lớp, nhật ký của trường", async () => {
    await voiNguCanh("HE_THONG", A.truongId, async () => {
      expect((await app.query("SELECT count(*)::int AS n FROM nguoi_dung")).rows[0].n).toBeGreaterThan(0);
      expect((await app.query("SELECT count(*)::int AS n FROM nam_hoc")).rows[0].n).toBe(0);
      expect((await app.query("SELECT count(*)::int AS n FROM lich_su_thay_doi")).rows[0].n).toBe(0);
    });
  });

  it("chế độ HE_THONG chỉ được cấp vai trò Quản trị trường", async () => {
    await expect(
      voiNguCanh("HE_THONG", A.truongId, () =>
        app.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro) VALUES ($1,$2,'PHU_TRACH')`, [A.truongId, A.phien.nguoiDung.id]),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("Cách ly ở lớp ứng dụng", () => {
  it("QTT trường A chỉ thấy tài khoản trường A, dù trường B có tài khoản cùng tên", async () => {
    const ds = await danhSachTaiKhoan(A.phien);
    expect(ds.find((x) => x.tenDangNhap.endsWith(".cungten"))?.hoTen).toBe("Người A");
    expect(ds.some((x) => x.hoTen === "Người B")).toBe(false);
  });

  it("QTT trường A dùng mã tài khoản của trường B thì nhận 'Không tìm thấy', dữ liệu B không đổi", async () => {
    const idB = B.phien.nguoiDung.id;
    await expect(khoaTaiKhoan(A.phien, idB, true)).rejects.toThrow(/Không tìm thấy/);
    await expect(datLaiMatKhau(A.phien, idB)).rejects.toThrow(/Không tìm thấy/);
    await expect(suaHoTen(A.phien, idB, "Bị sửa")).rejects.toThrow(/Không tìm thấy/);
    const db = await admin();
    const r = await db.query(`SELECT ho_ten, kich_hoat FROM nguoi_dung WHERE id = $1`, [idB]);
    await db.end();
    expect(r.rows[0]).toEqual({ ho_ten: "Quản trị trường", kich_hoat: true });
  });

  it("nhật ký của A không chứa thao tác của B", async () => {
    const nk = await xemNhatKy(A.phien);
    expect(nk.length).toBeGreaterThan(0);
    expect(nk.some((x) => x.hoTen === "Người B")).toBe(false);
  });

  it("phiên trường A bị giả truong_id trong ngữ cảnh: giaoDich luôn dùng truong của phiên", async () => {
    // Mô phỏng lỗi lập trình: truyền truongId của B nhưng nguoiDungId của A -> RLS chỉ trả dữ liệu B, không trộn với A
    const n = await giaoDich({ cheDo: "TRUONG", truongId: B.truongId, nguoiDungId: A.phien.nguoiDung.id }, async (c) =>
      (await c.query("SELECT count(*)::int AS n FROM nguoi_dung WHERE truong_id = $1", [A.truongId])).rows[0].n,
    );
    expect(n).toBe(0);
  });

  it("QTHT xem danh sách QTT theo từng trường, không lẫn trường khác", async () => {
    const ds = await danhSachQtt(qtht.phien, A.truongId);
    expect(ds.map((x) => x.tenDangNhap)).toEqual([`${A.ma.toLowerCase()}.qtt`]);
    expect(ds[0].id).toBe(A.phien.nguoiDung.id);
  });

  it("GVCN chỉ gán được với lớp của trường mình", async () => {
    await expect(taoTaiKhoan(A.phien, { tenDangNhap: "gvcn1", hoTen: "GV", vaiTro: ["GVCN"], lopId: lopB })).rejects.toThrow(/Không tìm thấy lớp/);
    void namHocA;
  });
});
