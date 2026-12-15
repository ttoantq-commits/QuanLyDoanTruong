import type { BieuTuong } from "@/lib/menu";

// Biểu tượng nét (24×24), tự vẽ để không phụ thuộc thư viện ngoài.
const DUONG: Record<BieuTuong | "them" | "thoat" | "khoa", string> = {
  lich: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  "thong-tin": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5M12 8h.01",
  lop: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  cup: "M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 21h8M9 18h6",
  "ke-hoach": "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M8 13h3M8 16h6",
  "bao-cao": "M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8M9 9h3",
  xuat: "M12 3v12M7 10l5 5 5-5M5 21h14",
  chat: "M4 4h16v12H8l-4 4z",
  "giao-vien": "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6M16 4l3 3",
  doan: "M12 2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17l-5.9 3 1.2-6.5L2.5 8.9 9.1 8z",
  "hoc-sinh": "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6",
  co: "M5 21V4M5 4h11l-2 4 2 4H5",
  barem: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
  nha: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  but: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  xoay: "M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4",
  nguoi: "M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1a3 3 0 0 0-3-3M17 5a3 3 0 0 1 0 6M3 19v-1a3 3 0 0 1 3-3M7 5a3 3 0 0 0 0 6",
  truong: "M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6M12 9v2",
  "banh-rang": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 19.4 9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 2",
  so: "M5 4h11l3 3v13H5zM9 9h6M9 13h6M9 17h4",
  "ca-nhan": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0",
  them: "M5 12h.01M12 12h.01M19 12h.01",
  khoa: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  thoat: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
};

export function BieuTuongIcon({ ten, className = "h-6 w-6" }: { ten: BieuTuong | "them" | "thoat" | "khoa"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={ten === "them" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={DUONG[ten]} />
    </svg>
  );
}

// Biểu tượng nhỏ dùng trong nút / dòng chữ (thay cho emoji).
const NHO = {
  lich: DUONG.lich,
  "dong-ho": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2",
  ghim: "M9 4h6l-1 6 3 3H7l3-3zM12 13v8",
  kep: "M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7",
  khoa: DUONG.khoa,
  "mo-khoa": "M6 11h12v10H6zM8 11V7a4 4 0 0 1 7.5-2M12 15v2",
  "tai-xuong": "M12 3v12M7 10l5 5 5-5M5 21h14",
  "canh-bao": "M12 3 2 20h20zM12 10v4M12 17h.01",
  "lap-lanh": "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  tep: DUONG["bao-cao"],
  chat: DUONG.chat,
  cong: "M12 5v14M5 12h14",
  xong: "M5 12l5 5 9-10",
  gui: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  anh: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01",
  "may-anh": "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
} as const;
export type TenIcon = keyof typeof NHO;

/** Icon nét nhỏ đi cùng chữ, cao bằng dòng chữ. */
export function Icon({ ten, className = "inline-block h-[1.1em] w-[1.1em] shrink-0 align-[-0.2em]" }: { ten: TenIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={NHO[ten]} />
    </svg>
  );
}
