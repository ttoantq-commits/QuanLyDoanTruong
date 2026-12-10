// Tự viết nhận xét chung / ưu điểm / hạn chế của báo cáo tuần từ số liệu chấm (ghi nhận của cờ đỏ, điểm, xếp hạng),
// kèm chú thích cuối báo cáo (họ tên – lớp). Dòng Đoàn tự nhập (không do máy viết lần trước) được giữ lại.
import type { BaoCaoTuan, MucThongKe } from "@/lib/services/bao-cao";
import type { BaoCaoKy } from "@/lib/services/bao-cao-ky";
import { ngayVN } from "@/lib/dinh-dang";
import { moTaLop, noiBatThuHang, topVaCuoi } from "@/lib/services/thu-hang";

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

const chuan = (s: string) => s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, "").replace(/\s+/g, " ").trim();
/** Dạng các dòng do máy viết (kể cả của phiên bản cũ) — luôn được thay bằng bản mới, không bị coi là dòng tự nhập. */
const DONG_MAY = [
  /^Trong (tuần|đợt|học kỳ|năm học|\S+ \d+).*(đội cờ đỏ|được chấm điểm thi đua)/i,
  /^- Còn \d+ lớp chưa có điểm/, /^- (Lớp|Các chi đoàn|Chi đoàn) (tiêu biểu|cần cố gắng)/,
  /^- (Ba tập thể|Ba chi đoàn) (dẫn đầu|xếp cuối)/, /^- Lớp thực hiện tốt nền nếp, không có vi phạm/,
  /^- Lớp \S+ \([\d,]+ điểm, hạng \d+\):$/, /^- Lớp \S+:$/, /^\+ (Nền nếp|Học tập)/,
  /^- Lớp \S+: (\d{2} |không có vi phạm)/, /^- Trong .*chưa được chấm điểm/, /^- Cờ đỏ chưa chấm điểm/,
  /^- Chi đoàn (có nhiều|không có vi phạm|còn tuần chưa có điểm|xếp cuối nhiều nhất|trong 3 vị trí cuối)/,
  /^- (Học tập|Nền nếp, việc tốt|Nền nếp): \d{2} .*\(nhiều nhất:/, /^- Có \d{2} học sinh có thành tích nổi bật/,
];
/** Giữ các dòng người dùng tự nhập: dòng hiện có không nằm trong các bản máy viết trước (so sánh bỏ dấu chú thích) và không có dạng dòng máy viết. */
function dongTuNhap(hienTai: string, mayVietTruoc: string | undefined): string[] {
  const cu = new Set((mayVietTruoc ?? "").split(/\r?\n/).map(chuan).filter(Boolean));
  return hienTai.split(/\r?\n/).map((s) => s.trim())
    .filter((s) => s && !cu.has(chuan(s)) && !DONG_MAY.some((r) => r.test(chuan(s))));
}

/** Gộp bản máy viết mới vào các bản cũ đã lưu (để nhận ra dòng máy viết của mọi lần trước). */
export function gopTuDong(cu: Partial<BanTuDien> | null | undefined, moi: BanTuDien): BanTuDien {
  const g = (a: string | undefined, b: string) => [...new Set([...b.split("\n"), ...(a ?? "").split("\n")].map(chuan).filter(Boolean))].slice(0, 400).join("\n");
  return { nhanXetChung: g(cu?.nhanXetChung, moi.nhanXetChung), uuDiem: g(cu?.uuDiem, moi.uuDiem), hanChe: g(cu?.hanChe, moi.hanChe), chuThich: moi.chuThich };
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

  // ---- Nhận xét chung
  const nx: string[] = [];
  nx.push(`Trong ${bc.tuan.ten.toLowerCase()} (từ ngày ${ngayVN(bc.tuan.tuNgay)} đến ngày ${ngayVN(bc.tuan.denNgay)}), đội cờ đỏ đã theo dõi, chấm điểm thi đua ${coDiem.length}/${bc.dong.length} lớp${tb !== null ? `; điểm trung bình toàn trường đạt ${diemVN(tb)} điểm` : ""}.`);
  const tt = [
    tong(viecTot) + tong(hocTot) ? `${hai(tong(viecTot) + tong(hocTot))} lượt việc tốt, thành tích học tập` : "",
    tong(viPham) + tong(hocKem) ? `${hai(tong(viPham) + tong(hocKem))} lượt vi phạm nền nếp, học tập` : "",
  ].filter(Boolean);
  if (tt.length) nx.push(`Toàn trường có ${tt.join(" và ")}.`);
  if (hocTot.length + viecTot.length) nx.push(`Nổi bật: ${cum([...hocTot, ...viecTot].sort((a, b) => b.soLan - a.soLan), 5)}.`);
  if (viPham.length + hocKem.length) nx.push(`Vi phạm chủ yếu: ${cum([...viPham, ...hocKem].sort((a, b) => b.soLan - a.soLan), 5)}.`);

  if (coDiem.length) {
    const tc = topVaCuoi(bc.dong);
    nx.push(`Ba tập thể dẫn đầu: ${moTaLop(tc.top)}${tc.cuoi.length ? `; ba tập thể xếp cuối: ${moTaLop(tc.cuoi)}` : ""}.`);
  }
  if (khongCham.length) nx.push(`Không chấm điểm: ${khongCham.join(", ")}.`);
  if (chuaCham.length && chuaCham.length < bc.dong.length) nx.push(`Chưa có điểm: ${chuaCham.join(", ")}.`);

  // ---- Ưu điểm / Hạn chế: chi tiết từng lớp, tách Nền nếp / Học tập, ghi rõ nội dung, số lượt, học sinh (từ ghi nhận của cờ đỏ)
  const tenHs = (x: MucThongKe) => (x.hoTen === "(Cả lớp)" ? "tập thể lớp" : x.hoTen);
  const chiTiet = (ds: MucThongKe[]) => {
    const m = new Map<string, { n: number; hs: Map<string, number> }>();
    for (const x of ds) {
      const g = m.get(x.noiDung.trim()) ?? { n: 0, hs: new Map() };
      g.n += x.soLan; g.hs.set(tenHs(x), (g.hs.get(tenHs(x)) ?? 0) + x.soLan); m.set(x.noiDung.trim(), g);
    }
    return [...m].sort((a, b) => b[1].n - a[1].n)
      .map(([nd, g]) => `${hai(g.n)} ${thuong(nd)} (${[...g.hs].map(([t, n]) => (n > 1 ? `${t} – ${hai(n)} lần` : t)).join(", ")})`).join("; ");
  };
  const tieuDeLop = (d: BaoCaoTuan["dong"][number]) => `- Lớp ${d.tenLop}${d.tinhTrang === "CO_DIEM" && d.diem !== null ? ` (${diemVN(d.diem)} điểm, hạng ${d.hang})` : ""}:`;
  const uu: string[] = [];
  if (coDiem.length) {
    uu.push(`- Ba tập thể dẫn đầu (top 3): ${moTaLop(topVaCuoi(bc.dong).top)}.`);
  }
  const han: string[] = [];
  const khongViPham: string[] = [];
  for (const d of bc.dong) {
    const nnTot = chiTiet(d.thongKe.viecTot), htTot = chiTiet(d.thongKe.hocTapTot);
    const nnXau = chiTiet(d.thongKe.viPham), htXau = chiTiet(d.thongKe.hocTapKem);
    if (nnTot || htTot) uu.push([tieuDeLop(d), nnTot && `  + Nền nếp, việc tốt: ${nnTot}.`, htTot && `  + Học tập: ${htTot}.`].filter(Boolean).join("\n"));
    else if (d.tinhTrang === "CO_DIEM" && !nnXau && !htXau) khongViPham.push(d.tenLop);
    if (nnXau || htXau) han.push([tieuDeLop(d), nnXau && `  + Nền nếp: ${nnXau}.`, htXau && `  + Học tập: ${htXau}.`].filter(Boolean).join("\n"));
  }
  if (khongViPham.length) uu.push(`- Lớp thực hiện tốt nền nếp, không có vi phạm: ${khongViPham.join(", ")}.`);
  const cuoiTuan = topVaCuoi(bc.dong).cuoi;
  if (cuoiTuan.length) han.push(`- Ba tập thể xếp cuối (3 vị trí cuối): ${moTaLop(cuoiTuan)}.`);
  const coGhiNhan = tong(viecTot) + tong(hocTot) + tong(viPham) + tong(hocKem) > 0;
  if (!coDiem.length && !coGhiNhan) {
    han.push(`- Trong ${bc.tuan.ten.toLowerCase()}, các lớp chưa được chấm điểm, chưa có ghi nhận về nền nếp, học tập.`);
  } else if (chuaCham.length) han.push(`- Còn ${hai(chuaCham.length)} lớp chưa có điểm: ${chuaCham.join(", ")}.`);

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
  // Dòng chú thích: số cũ → nội dung; dòng không có số giữ nguyên ở cuối.
  const ghi = new Map<number, string>();
  const khongSo: string[] = [];
  for (const d of v.chuThich.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) {
    const m = d.match(/^([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s*/);
    if (m && !ghi.has(tuMu(m[1]))) ghi.set(tuMu(m[1]), d.slice(m[0].length)); else khongSo.push(d);
  }
  // Đánh số lại theo thứ tự xuất hiện trong báo cáo, từ trên xuống: nhận xét chung → ưu điểm → hạn chế.
  const doi = new Map<number, number>();
  for (const x of `${v.noiDung}\n${v.uuDiem}\n${v.hanChe}`.match(MU_RE) ?? []) {
    const cu = tuMu(x);
    if (ghi.has(cu) && !doi.has(cu)) doi.set(cu, doi.size + 1);
  }
  for (const cu of ghi.keys()) if (!doi.has(cu)) doi.set(cu, doi.size + 1); // chú thích chưa được nhắc tới: xếp sau
  const sua = (s: string) => s.replace(MU_RE, (x) => (doi.has(tuMu(x)) ? soMu(doi.get(tuMu(x))!) : ""));
  const ctMoi = [...doi].sort((a, b) => a[1] - b[1]).map(([cu, moi]) => `${soMu(moi)} ${ghi.get(cu)}`);
  return { noiDung: sua(v.noiDung), uuDiem: sua(v.uuDiem), hanChe: sua(v.hanChe), chuThich: [...ctMoi, ...khongSo].join("\n") };
}

// ================= Báo cáo tổng hợp đợt / học kỳ / năm học (thống kê theo lớp/chi đoàn) =================

export function tuDienBaoCaoKy(bc: BaoCaoKy, truoc?: Partial<BanTuDien> | null): BanTuDien {
  const chuThich: string[] = [];
  const ghiChu = (dong: string) => { chuThich.push(`${soMu(chuThich.length + 1)} ${dong}`); return soMu(chuThich.length); };
  const coDiem = bc.dong.filter((d) => d.diem !== null).sort((a, b) => (a.hang ?? 99) - (b.hang ?? 99));
  const tb = coDiem.length ? coDiem.reduce((s, d) => s + Number(d.diem), 0) / coDiem.length : null;
  const tong = (k: "viecTot" | "viPham" | "hocTapTot" | "hocTapKem") => bc.dong.reduce((s, d) => s + d[k], 0);
  const tot = tong("viecTot") + tong("hocTapTot"), xau = tong("viPham") + tong("hocTapKem");

  // Gộp theo nội dung barem toàn trường, kèm các lớp có nhiều lượt nhất
  const theoNoiDung = (k: keyof BaoCaoKy["dong"][number]["muc"]) => {
    const m = new Map<string, { n: number; lop: { lop: string; n: number }[] }>();
    for (const d of bc.dong) for (const [nd, n] of Object.entries(d.muc[k])) {
      const g = m.get(nd) ?? { n: 0, lop: [] };
      g.n += n; g.lop.push({ lop: d.tenLop, n }); m.set(nd, g);
    }
    return [...m].map(([nd, g]) => ({ nd, n: g.n, lop: g.lop.sort((a, b) => b.n - a.n) })).sort((a, b) => b.n - a.n);
  };
  const cum = (ds: ReturnType<typeof theoNoiDung>, toiDa = 6) => ds.slice(0, toiDa)
    .map((x) => `${hai(x.n)} ${thuong(x.nd)} (nhiều nhất: ${x.lop.slice(0, 3).map((l) => `${l.lop} – ${hai(l.n)}`).join(", ")})`).join("; ")
    + (ds.length > toiDa ? "; …" : "");

  const nx = [`Trong ${bc.tieuDe.toLowerCase()} (${bc.soTuan} tuần), toàn trường có ${coDiem.length}/${bc.dong.length} lớp được chấm điểm thi đua${tb !== null ? `; tổng điểm bình quân mỗi lớp đạt ${diemVN(Math.round(tb * 100) / 100)} điểm` : ""}.`];
  const tt = [tot ? `${hai(tot)} lượt việc tốt, thành tích học tập` : "", xau ? `${hai(xau)} lượt vi phạm nền nếp, học tập` : ""].filter(Boolean);
  if (tt.length) nx.push(`Các chi đoàn có ${tt.join(" và ")}.`);
  const tcKy = topVaCuoi(bc.dong);
  if (coDiem.length) nx.push(`Ba tập thể dẫn đầu: ${moTaLop(tcKy.top)}${tcKy.cuoi.length ? `; ba tập thể xếp cuối: ${moTaLop(tcKy.cuoi)}` : ""}.`);
  const nb = Object.fromEntries(noiBatThuHang(bc.dong).map((x) => [x.khoa, x]));
  const cau = (k: string) => (nb[k]?.soTuan ? `${nb[k].lop.join(", ")} (${hai(nb[k].soTuan)} tuần)` : "");
  if (cau("hang1")) nx.push(`Lớp xếp thứ 1 nhiều nhất là lớp ${cau("hang1")}${cau("top3") ? `; vào top 3 nhiều nhất: ${cau("top3")}` : ""}.`);

  const uu: string[] = [];
  if (coDiem.length) {
    uu.push(`- Ba chi đoàn dẫn đầu (top 3): ${moTaLop(tcKy.top)}.`);
  }
  const nhieuTot = bc.dong.map((d) => ({ lop: d.tenLop, n: d.viecTot + d.hocTapTot })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  if (nhieuTot.length) uu.push(`- Chi đoàn có nhiều việc tốt, thành tích học tập: ${nhieuTot.slice(0, 5).map((x) => `${x.lop} (${hai(x.n)} lượt)`).join(", ")}.`);
  const hocTot = theoNoiDung("hocTapTot");
  if (hocTot.length) uu.push(`- Học tập: ${cum(hocTot)}.`);
  const viecTot = theoNoiDung("viecTot");
  if (viecTot.length) uu.push(`- Nền nếp, việc tốt: ${cum(viecTot)}.`);
  const sach = bc.dong.filter((d) => d.diem !== null && !d.viPham && !d.hocTapKem).map((d) => d.tenLop);
  if (sach.length) uu.push(`- Chi đoàn không có vi phạm: ${sach.join(", ")}.`);
  if (bc.hsNoiBat.length) {
    const m = ghiChu(`Học sinh có thành tích nổi bật: ${bc.hsNoiBat.map((h) => `${h.hoTen} – ${h.tenLop} (${h.chiTiet})`).join("; ")}.`);
    uu.push(`- Có ${hai(bc.hsNoiBat.length)} học sinh có thành tích nổi bật${m}.`);
  }

  const han: string[] = [];
  const viPham = theoNoiDung("viPham");
  if (viPham.length) han.push(`- Nền nếp: ${cum(viPham)}.`);
  const hocKem = theoNoiDung("hocTapKem");
  if (hocKem.length) han.push(`- Học tập: ${cum(hocKem)}.`);
  const nhieuVp = bc.dong.map((d) => ({ lop: d.tenLop, n: d.viPham + d.hocTapKem })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  if (nhieuVp.length) han.push(`- Chi đoàn có nhiều vi phạm: ${nhieuVp.slice(0, 3).map((x) => `${x.lop} (${hai(x.n)} lượt)`).join(", ")}.`);
  if (tcKy.cuoi.length) han.push(`- Ba chi đoàn xếp cuối (3 vị trí cuối): ${moTaLop(tcKy.cuoi)}.`);
  const cuoi = [cau("cuoi") && `xếp cuối nhiều nhất: ${cau("cuoi")}`, cau("cuoi3") && `trong 3 vị trí cuối nhiều nhất: ${cau("cuoi3")}`].filter(Boolean);
  if (cuoi.length) han.push(`- Chi đoàn ${cuoi.join("; ")}.`);
  // So với số tuần đã chấm nhiều nhất (tuần tương lai chưa tính)
  const daCham = Math.max(0, ...bc.dong.map((d) => d.soTuan));
  const thieu = bc.dong.filter((d) => d.soTuan < daCham).map((d) => `${d.tenLop} (${d.soTuan}/${daCham} tuần)`);
  if (thieu.length) han.push(`- Chi đoàn còn tuần chưa có điểm: ${thieu.join(", ")}.`);

  const ghep = (may: string[], hienTai: string, truocDo?: string) => [...may, ...dongTuNhap(hienTai, truocDo)].join("\n");
  return {
    nhanXetChung: ghep([nx.join(" ")], bc.nhanXet.noiDung, truoc?.nhanXetChung),
    uuDiem: ghep(uu, bc.nhanXet.uuDiem, truoc?.uuDiem),
    hanChe: ghep(han, bc.nhanXet.hanChe, truoc?.hanChe),
    chuThich: chuThich.join("\n"),
  };
}
