// Lớp truy cập CSDL dùng chung. MỌI truy vấn dữ liệu nghiệp vụ phải đi qua giaoDich(), hàm này
// tự đặt ngữ cảnh (trường, người dùng, chế độ) bằng set_config(..., true) — chỉ có hiệu lực trong giao dịch.
// Row-Level Security trong CSDL dựa vào ngữ cảnh này để cách ly dữ liệu giữa các trường.
import { Pool, types, type PoolClient } from "pg";
import { urlUngDung } from "./ket-noi";

// Kiểu date trả về chuỗi "YYYY-MM-DD" (không đổi múi giờ); numeric trả về chuỗi để không mất độ chính xác.
types.setTypeParser(1082, (v) => v);

export type NguCanh =
  | { cheDo: "TRUONG"; truongId: string; nguoiDungId: string }
  | { cheDo: "HE_THONG"; qthtId: string; truongId?: string }
  | { cheDo: "KHONG" }; // trước khi đăng nhập: chỉ đọc được bảng hệ thống, không thấy dữ liệu trường

const g = globalThis as unknown as { __qldtPool?: Pool };

export function pool(): Pool {
  if (!g.__qldtPool) {
    // Không dùng tham số "options" khi kết nối: bộ gộp kết nối (PgBouncer của Neon) không hỗ trợ.
    g.__qldtPool = new Pool({ connectionString: urlUngDung(), max: process.env.VERCEL ? 3 : 10 });
  }
  return g.__qldtPool;
}

export async function dongPool() {
  if (g.__qldtPool) {
    await g.__qldtPool.end();
    g.__qldtPool = undefined;
  }
}

export async function giaoDich<T>(nc: NguCanh, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    await c.query(
      `SELECT set_config('search_path', 'qldt', true), set_config('app.che_do', $1, true), set_config('app.truong_id', $2, true),
              set_config('app.nguoi_dung_id', $3, true), set_config('app.qtht_id', $4, true)`,
      [
        nc.cheDo === "KHONG" ? "" : nc.cheDo,
        nc.cheDo === "KHONG" ? "" : (nc.truongId ?? ""),
        nc.cheDo === "TRUONG" ? nc.nguoiDungId : "",
        nc.cheDo === "HE_THONG" ? nc.qthtId : "",
      ],
    );
    const kq = await fn(c);
    await c.query("COMMIT");
    return kq;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
