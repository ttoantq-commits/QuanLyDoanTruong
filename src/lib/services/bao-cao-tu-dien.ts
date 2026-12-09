// Tự viết nhận xét chung / ưu điểm / hạn chế của báo cáo tuần từ số liệu chấm (ghi nhận của cờ đỏ, điểm, xếp hạng),
// kèm chú thích cuối báo cáo (họ tên – lớp). Dòng Đoàn tự nhập (không do máy viết lần trước) được giữ lại.
import type { BaoCaoTuan, MucThongKe } from "@/lib/services/bao-cao";
import { ngayVN } from "@/lib/dinh-dang";

export type BanTuDien = { nhanXetChung: string; uuDiem: string; hanChe: string; chuThich: string };

const MU = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export const soMu = (n: number) => String(n).split("").map((d) => MU[Number(d)]).join("");
const hai = (n: number) => String(n).padStart(2, "0");
const diemVN = (s: string | number) => String(Math.round(Number(s) * 100) / 100).replace(".", ",");
const thuong = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

type Muc = MucThongKe & { lop: string };
type Nhom = { noiDung: string; soLan: number; nguoi: Map<string, number> };

function gomTheoNoiDung(ds: Muc[]): Nhom[] {
  const m = new Map<string, Nhom>();
  for (const x of ds) {
    const k = x.noiDung.trim();
    const g = m.get(k) ?? { noiDung: k, soLan: 0, nguoi: new Map() };
    g.soLan += x.soLan;
    const ten = x.hoTen === "(Cả lớp)" ? `Tập thể lớp ${x.lop}` : `${x.hoTen} – ${x.lop}`;
    g.nguoi.set(ten, (g.nguoi.get(ten) ?? 0) + x.soLan);
    m.set(k, g);
  }
  return [...m.values()].sort((a, b) => b.soLan - a.soLan || a.noiDung.localeCompare(b.noiDung, "vi"));
}

/** Giữ các dòng người dùng tự nhập: dòng hiện có mà không nằm trong bản máy viết lần trước. */
function dongTuNhap(hienTai: string, mayVietTruoc: string | undefined): string[] {
  const cu = new Set((mayVietTruoc ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
  return hienTai.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !cu.has(s));
}

export function tuDienBaoCao(bc: BaoCaoTuan, truoc?: Partial<BanTuDien> | null): BanTuDien {
  const chuThich: string[] = [];
  const ghiChu = (g: Nhom) => {
    chuThich.push(`${soMu(chuThich.length + 1)} ${g.noiDung}: ${[...g.nguoi].map(([t, n]) => (n > 1 ? `${t} (${hai(n)} lần)` : t)).join("; ")}.`);
    return soMu(chuThich.length);
  };
  const cum = (ds: Nhom[], toiDa = 8) =>
    ds.slice(0, toiDa).map((g) => `${hai(g.soLan)} ${thuong(g.noiDung)}${ghiChu(g)}`).join(", ") + (ds.length > toiDa ? ", …" : "");

  const lay = (k: keyof DongTK) => bc.dong.flatMap((d) => d.thongKe[k].map((x) => ({ ...x, lop: d.tenLop })));
  type DongTK = BaoCaoTuan["dong"][number]["thongKe"];
  const viecTot = gomTheoNoiDung(lay("viecTot")), viPham = gomTheoNoiDung(lay("viPham"));
  const hocTot = gomTheoNoiDung(lay("hocTapTot")), hocKem = gomTheoNoiDung(lay("hocTapKem"));
  const tong = (ds: Nhom[]) => ds.reduce((s, g) => s + g.soLan, 0);

  const coDiem = bc.dong.filter((d) => d.tinhTrang === "CO_DIEM" && d.diem !== null).sort((a, b) => (a.hang ?? 99) - (b.hang ?? 99));
  const chuaCham = bc.dong.filter((d) => !d.tinhTrang).map((d) => d.tenLop);
  const khongCham = bc.dong.filter((d) => d.tinhTrang === "KHONG_CHAM").map((d) => d.tenLop);
  const tb = coDiem.length ? coDiem.reduce((s, d) => s + Number(d.diem), 0) / coDiem.length : null;
  const theoHang = (h: number) => coDiem.filter((d) => d.hang === h);
  const hangMax = Math.max(0, ...coDiem.map((d) => d.hang ?? 0));
  const tenHang = (ds: typeof coDiem) => ds.map((d) => `${d.tenLop} (${diemVN(d.diem!)} điểm)`).join(", ");

  // ---- Nhận xét chung
  const nx: string[] = [];
  nx.push(`Trong ${bc.tuan.ten.toLowerCase()} (từ ngày ${ngayVN(bc.tuan.tuNgay)} đến ngày ${ngayVN(bc.tuan.denNgay)}), đội cờ đỏ đã theo dõi, chấm điểm thi đua ${coDiem.length}/${bc.dong.length} lớp${tb !== null ? `; điểm trung bình toàn trường đạt ${diemVN(tb)} điểm` : ""}.`);
  const tt = [
    tong(viecTot) + tong(hocTot) ? `${hai(tong(viecTot) + tong(hocTot))} lượt việc tốt, thành tích học tập` : "",
    tong(viPham) + tong(hocKem) ? `${hai(tong(viPham) + tong(hocKem))} lượt vi phạm nền nếp, học tập` : "",
  ].filter(Boolean);
  if (tt.length) nx.push(`Toàn trường có ${tt.join(" và ")}.`);
  if (coDiem.length) {
    nx.push(`Dẫn đầu là lớp ${tenHang(theoHang(1))}${hangMax > 1 ? `; xếp cuối là lớp ${tenHang(theoHang(hangMax))}` : ""}.`);
  }
  if (khongCham.length) nx.push(`Không chấm điểm: ${khongCham.join(", ")}.`);
  if (chuaCham.length) nx.push(`Chưa có điểm: ${chuaCham.join(", ")}.`);

  // ---- Ưu điểm
  const uu: string[] = [];
  if (coDiem.length) {
    const top = [1, 2, 3].map((h) => [h, theoHang(h)] as const).filter(([, ds]) => ds.length);
    uu.push(`- Các lớp tiêu biểu: ${top.map(([h, ds]) => `hạng ${h}: ${tenHang(ds)}`).join("; ")}.`);
  }
  if (hocTot.length) uu.push(`- Học tập: ${cum(hocTot)}.`);
  if (viecTot.length) uu.push(`- Nền nếp, việc tốt: ${cum(viecTot)}.`);
  const khongViPham = bc.dong.filter((d) => d.tinhTrang === "CO_DIEM" && !d.thongKe.viPham.length && !d.thongKe.hocTapKem.length).map((d) => d.tenLop);
  if (khongViPham.length && coDiem.length) uu.push(`- Các lớp không có vi phạm: ${khongViPham.join(", ")}.`);
  const uuLop = bc.dong.filter((d) => d.uuDiem?.trim()).map((d) => `${d.tenLop}: ${d.uuDiem!.trim().replace(/\s*\n\s*/g, "; ")}`);
  if (uuLop.length) uu.push(`- Ghi nhận của cờ đỏ: ${uuLop.join(". ")}.`.replace(/\.\.$/, "."));

  // ---- Hạn chế
  const han: string[] = [];
  if (viPham.length) han.push(`- Nền nếp: ${cum(viPham)}.`);
  if (hocKem.length) han.push(`- Học tập: ${cum(hocKem)}.`);
  const soVp = bc.dong.map((d) => ({ lop: d.tenLop, n: [...d.thongKe.viPham, ...d.thongKe.hocTapKem].reduce((s, x) => s + x.soLan, 0) }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  if (soVp.length) han.push(`- Lớp có nhiều vi phạm: ${soVp.slice(0, 3).map((x) => `${x.lop} (${hai(x.n)} lượt)`).join(", ")}.`);
  if (hangMax > 3) han.push(`- Lớp cần cố gắng: ${tenHang(theoHang(hangMax))}.`);
  const hanLop = bc.dong.filter((d) => d.hanChe?.trim()).map((d) => `${d.tenLop}: ${d.hanChe!.trim().replace(/\s*\n\s*/g, "; ")}`);
  if (hanLop.length) han.push(`- Ghi nhận của cờ đỏ: ${hanLop.join(". ")}.`.replace(/\.\.$/, "."));
  if (chuaCham.length) han.push(`- Còn ${hai(chuaCham.length)} lớp chưa có điểm: ${chuaCham.join(", ")}.`);

  // ---- Ghép dòng Đoàn tự nhập (giữ nguyên, đặt sau phần máy viết)
  const ghep = (may: string[], hienTai: string, truocDo?: string) => [...may, ...dongTuNhap(hienTai, truocDo)].join("\n");
  return {
    nhanXetChung: ghep([nx.join(" ")], bc.nhanXetChung, truoc?.nhanXetChung),
    uuDiem: ghep(uu, bc.uuDiem, truoc?.uuDiem),
    hanChe: ghep(han, bc.hanChe, truoc?.hanChe),
    chuThich: chuThich.join("\n"),
  };
}

const MU_RE = /[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g;
const tuMu = (s: string) => Number(s.split("").map((c) => MU.indexOf(c)).join(""));

/**
 * Đồng bộ dấu chú thích với ô Chú thích: dòng chú thích nào bị xóa thì bỏ dấu ¹²… tương ứng trong nội dung,
 * rồi đánh số lại liên tục (1, 2, 3…) theo thứ tự xuất hiện trong ô Chú thích.
 */
export function dongBoChuThich(v: { noiDung: string; uuDiem: string; hanChe: string; chuThich: string }) {
  const dong = v.chuThich.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const doi = new Map<number, number>();
  const ctMoi = dong.map((d) => {
    const m = d.match(/^([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s*/);
    if (!m) return d;
    const cu = tuMu(m[1]);
    if (!doi.has(cu)) doi.set(cu, doi.size + 1);
    return `${soMu(doi.get(cu)!)} ${d.slice(m[0].length)}`;
  });
  const sua = (s: string) => s.replace(MU_RE, (x) => (doi.has(tuMu(x)) ? soMu(doi.get(tuMu(x))!) : ""));
  return { noiDung: sua(v.noiDung), uuDiem: sua(v.uuDiem), hanChe: sua(v.hanChe), chuThich: ctMoi.join("\n") };
}
