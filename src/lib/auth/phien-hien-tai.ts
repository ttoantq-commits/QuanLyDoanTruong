// Lớp nối với Next.js: đọc/ghi cookie phiên, lấy IP, bắt buộc đăng nhập.
import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isIP } from "node:net";
import { CAU_HINH } from "@/lib/cau-hinh";
import { docPhien, type PhienQtht, type PhienTruong } from "@/lib/services/xac-thuc";

export async function layIp(): Promise<string | null> {
  const h = await headers();
  const xff = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = xff || h.get("x-real-ip") || null;
  return ip && isIP(ip) ? ip : null;
}

export async function layThietBi(): Promise<string | null> {
  return (await headers()).get("user-agent");
}

function cookieAnToan() {
  return process.env.COOKIE_SECURE === "true" || !!process.env.VERCEL; // Vercel luôn chạy HTTPS
}

export async function datCookiePhien(loai: "TRUONG" | "HE_THONG", token: string) {
  const ten = loai === "TRUONG" ? CAU_HINH.tenCookie : CAU_HINH.tenCookieQtht;
  const ngay = loai === "TRUONG" ? CAU_HINH.phien.toiDaNgay : CAU_HINH.phienQtht.toiDaNgay;
  (await cookies()).set(ten, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieAnToan(),
    path: "/",
    maxAge: ngay * 24 * 3600,
  });
}

export async function xoaCookiePhien(loai: "TRUONG" | "HE_THONG") {
  (await cookies()).delete(loai === "TRUONG" ? CAU_HINH.tenCookie : CAU_HINH.tenCookieQtht);
}

export async function layToken(loai: "TRUONG" | "HE_THONG") {
  return (await cookies()).get(loai === "TRUONG" ? CAU_HINH.tenCookie : CAU_HINH.tenCookieQtht)?.value;
}

export const layPhienTruong = cache(async (): Promise<PhienTruong | null> => {
  const p = await docPhien(await layToken("TRUONG"));
  return p?.loai === "TRUONG" ? p : null;
});

export const layPhienQtht = cache(async (): Promise<PhienQtht | null> => {
  const p = await docPhien(await layToken("HE_THONG"));
  return p?.loai === "HE_THONG" ? p : null;
});

/** Dùng trong trang: chưa đăng nhập thì chuyển về trang đăng nhập; chưa đổi mật khẩu thì chuyển sang đổi mật khẩu. */
export async function batBuocDangNhap(choPhepChuaDoiMk = false): Promise<PhienTruong> {
  const p = await layPhienTruong();
  if (!p) redirect("/dang-nhap");
  if (p.nguoiDung.phaiDoiMk && !choPhepChuaDoiMk) redirect("/doi-mat-khau");
  return p;
}

export async function batBuocQtht(choPhepChuaDoiMk = false): Promise<PhienQtht> {
  const p = await layPhienQtht();
  if (!p) redirect("/he-thong/dang-nhap");
  if (p.qtht.phaiDoiMk && !choPhepChuaDoiMk) redirect("/he-thong/doi-mat-khau");
  return p;
}
