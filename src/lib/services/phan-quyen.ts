import { KhongCoQuyen } from "@/lib/loi";
import type { VaiTro } from "@/lib/vai-tro";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { NguoiThucHien } from "@/lib/services/nhat-ky";
import type { NguCanh } from "@/lib/db";

export function coVaiTro(p: PhienTruong, ...vt: VaiTro[]): boolean {
  return p.vaiTro.some((v) => vt.includes(v.vaiTro));
}

/** Kiểm tra quyền ở máy chủ. Trả về vai trò dùng để thao tác (ghi vào nhật ký). */
export function batBuocVaiTro(p: PhienTruong, ...vt: VaiTro[]): VaiTro {
  if (p.nguoiDung.phaiDoiMk) throw new KhongCoQuyen("Bạn cần đổi mật khẩu trước khi sử dụng.");
  const co = p.vaiTro.find((v) => vt.includes(v.vaiTro));
  if (!co) throw new KhongCoQuyen();
  return co.vaiTro;
}

export function nguCanh(p: PhienTruong): NguCanh {
  return { cheDo: "TRUONG", truongId: p.truong.id, nguoiDungId: p.nguoiDung.id };
}

export function nguoiThucHien(p: PhienTruong, vaiTro: string, ip?: string | null): NguoiThucHien {
  return { truongId: p.truong.id, nguoiDungId: p.nguoiDung.id, hoTen: p.nguoiDung.hoTen, vaiTro, ip };
}
