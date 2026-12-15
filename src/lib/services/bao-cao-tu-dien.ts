// Tự viết nhận xét chung / ưu điểm / hạn chế của báo cáo tuần từ số liệu chấm (ghi nhận của cờ đỏ, điểm, xếp hạng),
// kèm chú thích cuối báo cáo (họ tên – lớp). Dòng Đoàn tự nhập (không do máy viết lần trước) được giữ lại.
import type { BaoCaoTuan, MucThongKe } from "@/lib/services/bao-cao";
import type { BaoCaoKy } from "@/lib/services/bao-cao-ky";
import { ngayVN } from "@/lib/dinh-dang";
import { chuThichTheoMuc, moTaDiem, topVaCuoi, va, vanChamThieu, vanDauCuoi } from "@/lib/services/thu-hang";
import { MAU_MAC_DINH, dien, type MauBaoCao } from "@/lib/services/mau-bao-cao";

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
  /^- Còn \d+ lớp chưa có điểm/, /^- (Lớp|Các chi đoàn|Chi đoàn|Tập thể lớp) (tiêu biểu|cần cố gắng)/,
  /^- (Ba tập thể|Ba chi đoàn) (dẫn đầu|xếp cuối)/, /^- Lớp thực hiện tốt nền nếp, không có vi phạm/,
  /^- Lớp \S+ \([\d,]+ điểm, hạng \d+\):$/, /^- Lớp \S+ \(xếp thứ \S+\):$/, /^- Lớp \S+:$/, /^\+ (Nền nếp|Học tập)/,
  /^- Lớp \S+: (\d{2} |không có vi phạm)/, /^- Trong .*chưa được chấm điểm/, /^- Cờ đỏ chưa chấm điểm/,
  /^- (Chi đoàn|Tập thể lớp) (có nhiều|không có vi phạm|còn tuần chưa có điểm|xếp cuối nhiều nhất|trong 3 vị trí cuối)/,
  /^- (Học tập|Nền nếp, việc tốt|Nền nếp): \d{2} .*\(nhiều nhất:/, /^- Có \d{2} học sinh có thành tích nổi bật/,
  /^Dẫn đầu phong trào thi đua/, /^(Lớp|Các lớp) .* (có kết quả thi đua nổi bật|thực hiện tốt nền nếp)/, /^Lớp \S+ có \d{2} /,
  /^Bên cạnh những kết quả đạt được/, /^- (Nền nếp|Học tập): \d{2} trường hợp/, /^- Các (lớp có số lượt vi phạm|tập thể có kết quả thi đua thấp)/,
  /^-? ?Công tác chấm điểm thi đua:/, /^Các tập thể có nhiều thành tích/, /^Toàn trường có \d{2} /, /^Có \d{2} học sinh có thành tích tiêu biểu/,
  /^(Lớp|Các lớp) .* không có vi phạm trong/, /^Đáng chú ý, vẫn còn/, /^Không chấm điểm:/, /^Trong .*các lớp chưa được chấm điểm/,
];
/** Giữ các dòng người dùng tự nhập: dòng hiện có không nằm trong các bản máy viết trước (so sánh bỏ dấu chú thích) và không có dạng dòng máy viết. */
function dongTuNhap(hienTai: string, mayVietTruoc: string | undefined): string[] {
  const cu = new Set((mayVietTruoc ?? "").split(/\r?\n/).map(chuan).filter(Boolean));
  return hienTai.split(/\r?\n/).map((s) => s.trim())
    .filter((s) => s && !cu.has(chuan(s)) && !DONG_MAY.some((r) => r.test(chuan(s)) || r.test(chuan(s).replace(/^[-+]\s*/, ""))));
}

/** Gộp bản máy viết mới vào các bản cũ đã lưu (để nhận ra dòng máy viết của mọi lần trước). */
export function gopTuDong(cu: Partial<BanTuDien> | null | undefined, moi: BanTuDien): BanTuDien {
  const g = (a: string | undefined, b: string) => [...new Set([...b.split("\n"), ...(a ?? "").split("\n")].map(chuan).filter(Boolean))].slice(0, 400).join("\n");
  return { nhanXetChung: g(cu?.nhanXetChung, moi.nhanXetChung), uuDiem: g(cu?.uuDiem, moi.uuDiem), hanChe: g(cu?.hanChe, moi.hanChe), chuThich: moi.chuThich };
}

export function tuDienBaoCao(bc: BaoCaoTuan, truoc?: Partial<BanTuDien> | null, mau: MauBaoCao = MAU_MAC_DINH): BanTuDien {
  const chuThich: string[] = [];
  const lay = (k: keyof DongTK) => bc.dong.flatMap((d) => d.thongKe[k].map((x) => ({ ...x, lop: d.tenLop })));
  type DongTK = BaoCaoTuan["dong"][number]["thongKe"];
  const viecTot = gomTheoNoiDung(lay("viecTot")), viPham = gomTheoNoiDung(lay("viPham"));
  const hocTot = gomTheoNoiDung(lay("hocTapTot")), hocKem = gomTheoNoiDung(lay("hocTapKem"));
  const tong = (ds: Nhom[]) => ds.reduce((s, g) => s + g.soLan, 0);

  const coDiem = bc.dong.filter((d) => d.tinhTrang === "CO_DIEM" && d.diem !== null).sort((a, b) => (a.hang ?? 99) - (b.hang ?? 99));
  const chuaCham = bc.dong.filter((d) => !d.tinhTrang).map((d) => d.tenLop);
  const khongCham = bc.dong.filter((d) => d.tinhTrang === "KHONG_CHAM").map((d) => d.tenLop);
  const tb = coDiem.length ? coDiem.reduce((s, d) => s + Number(d.diem), 0) / coDiem.length : null;

  // ---- I. Kết quả thi đua chung: mở đầu (số lớp được chấm, điểm TB) + đoạn dẫn đầu / thấp nhất
  const nx: string[] = [];
  const gtTuan = { tuan: bc.tuan.ten.toLowerCase(), tu_ngay: ngayVN(bc.tuan.tuNgay), den_ngay: ngayVN(bc.tuan.denNgay), so_lop_cham: hai(coDiem.length), tong_lop: hai(bc.dong.length) };
  let moDau = dien(mau.moDau, { ...gtTuan, diem_tb: tb !== null ? diemVN(tb) : null });
  if (tb === null) moDau = moDau.replace(/\s*Điểm trung bình[^.]*\./, "").replace(/[;,]\s*[^;,]*\s+điểm\.?$/, ".").replace(/\s+\./, ".");
  nx.push(moDau);
  const dauCuoi = vanDauCuoi(coDiem, "tuần này");
  if (dauCuoi) nx.push(dauCuoi);
  if (khongCham.length) nx.push(`Không chấm điểm: ${khongCham.join(", ")}.`);
  if (mau.ketLuan.trim()) nx.push(dien(mau.ketLuan, gtTuan));

  // ---- II. Nhận xét và đánh giá: câu văn theo từng lớp, có tên học sinh (từ ghi nhận của cờ đỏ)
  const tenHs = (x: MucThongKe) => (x.hoTen === "(Cả lớp)" ? "tập thể lớp" : x.hoTen);
  const chiTiet = (ds: MucThongKe[], xau: boolean) => {
    const m = new Map<string, { n: number; hs: Map<string, number> }>();
    for (const x of ds) {
      const g = m.get(x.noiDung.trim()) ?? { n: 0, hs: new Map() };
      g.n += x.soLan; g.hs.set(tenHs(x), (g.hs.get(tenHs(x)) ?? 0) + x.soLan); m.set(x.noiDung.trim(), g);
    }
    return [...m].sort((a, b) => b[1].n - a[1].n)
      .map(([nd, g]) => {
        const ten = [...g.hs].filter(([t]) => t !== "tập thể lớp").map(([t, n]) => (n > 1 ? `${t} – ${hai(n)} lần` : t));
        return `${hai(g.n)} ${xau ? "trường hợp " : ""}${thuong(nd)}${ten.length ? ` (${ten.join(", ")})` : ""}`;
      });
  };
  const tc = topVaCuoi(bc.dong);
  const uu: string[] = [];
  if (tc.top.length) {
    const d = tc.top.map((x) => Number(x.diem)), lo = Math.min(...d), hi = Math.max(...d);
    const khoang = lo === hi ? `${diemVN(lo)} điểm` : `từ ${diemVN(lo)} đến ${diemVN(hi)} điểm`;
    uu.push(tc.top.length === 1
      ? `Lớp ${tc.top[0].tenLop} có kết quả thi đua nổi bật, đạt ${khoang}. Đây là tập thể có thành tích tốt trong tuần.`
      : `Các lớp ${va(tc.top.map((x) => x.tenLop))} có kết quả thi đua nổi bật, đạt ${khoang}. Đây là những tập thể có thành tích tốt trong tuần.`);
  }
  const han: string[] = [];
  const khongViPham: string[] = [];
  const dongXau: string[] = [];
  let coNn = false, coHt = false;
  for (const d of bc.dong) {
    const tot = [...chiTiet(d.thongKe.viecTot, false), ...chiTiet(d.thongKe.hocTapTot, false)];
    const xau = [...chiTiet(d.thongKe.viPham, true), ...chiTiet(d.thongKe.hocTapKem, true)];
    if (d.thongKe.viPham.length) coNn = true;
    if (d.thongKe.hocTapKem.length) coHt = true;
    if (tot.length) uu.push(`Lớp ${d.tenLop} có ${va(tot)}.`);
    if (!xau.length && d.tinhTrang === "CO_DIEM") khongViPham.push(d.tenLop);
    if (xau.length) dongXau.push(`Lớp ${d.tenLop} có ${va(xau)}.`);
  }
  if (khongViPham.length && bc.dong.some((d) => d.thongKe.viecTot.length + d.thongKe.viPham.length + d.thongKe.hocTapTot.length + d.thongKe.hocTapKem.length > 0)) uu.push(`${khongViPham.length > 1 ? "Các lớp" : "Lớp"} ${va(khongViPham)} thực hiện tốt nền nếp, không có vi phạm.`);
  if (dongXau.length) {
    han.push(`Bên cạnh những kết quả đạt được, một số lớp vẫn còn vi phạm ${coNn && coHt ? "nền nếp, học tập" : coHt ? "học tập" : "nền nếp"}. Cụ thể:`);
    han.push(...dongXau);
  }
  const coGhiNhan = tong(viecTot) + tong(hocTot) + tong(viPham) + tong(hocKem) > 0;
  if (!coDiem.length && !coGhiNhan) {
    han.push(`Trong ${bc.tuan.ten.toLowerCase()}, các lớp chưa được chấm điểm, chưa có ghi nhận về nền nếp, học tập.`);
  } else if (bc.chamThieu?.length) {
    han.push(vanChamThieu(bc.chamThieu));
  } else if (chuaCham.length) {
    han.push(`Đáng chú ý, vẫn còn ${hai(chuaCham.length)}/${hai(bc.dong.length)} lớp chưa có điểm thi đua trong tuần. Việc chưa có kết quả chấm điểm ở nhiều lớp ảnh hưởng đến việc theo dõi, đánh giá và so sánh phong trào thi đua giữa các tập thể.`);
  }

  // ---- Ghép dòng Đoàn tự nhập (giữ nguyên, đặt sau phần máy viết)
  const ghep = (may: string[], hienTai: string, truocDo?: string) => [...may, ...dongTuNhap(hienTai, truocDo)].join("\n");
  return {
    nhanXetChung: ghep(nx, bc.nhanXetChung, truoc?.nhanXetChung),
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
  const ky = bc.tieuDe.toLowerCase();

  // Gộp theo nội dung barem toàn trường, kèm các lớp có nhiều lượt nhất
  const theoNoiDung = (k: keyof BaoCaoKy["dong"][number]["muc"]) => {
    const m = new Map<string, { n: number; lop: { lop: string; n: number }[] }>();
    for (const d of bc.dong) for (const [nd, n] of Object.entries(d.muc[k])) {
      const g = m.get(nd) ?? { n: 0, lop: [] };
      g.n += n; g.lop.push({ lop: d.tenLop, n }); m.set(nd, g);
    }
    return [...m].map(([nd, g]) => ({ nd, n: g.n, lop: g.lop.sort((a, b) => b.n - a.n) })).sort((a, b) => b.n - a.n);
  };
  // "13 trường hợp học sinh đi học muộn (nhiều nhất: 10A2 – 08 trường hợp, …)"
  const cumXau = (ds: ReturnType<typeof theoNoiDung>, toiDa = 6) => ds.slice(0, toiDa)
    .map((x) => `${hai(x.n)} trường hợp học sinh ${thuong(x.nd)} (nhiều nhất: ${x.lop.slice(0, 3).map((l) => `${l.lop} – ${hai(l.n)} trường hợp`).join(", ")})`).join("; ")
    + (ds.length > toiDa ? "; …" : "");

  // ---- I. Kết quả thi đua chung: khái quát + dẫn đầu / thấp nhất
  const nx: string[] = [];
  nx.push(`Trong ${ky} (${bc.soTuan} tuần), đội cờ đỏ đã theo dõi, kiểm tra và chấm điểm thi đua; có ${hai(coDiem.length)}/${hai(bc.dong.length)} lớp được ghi nhận kết quả${tb !== null ? `, tổng điểm bình quân mỗi lớp đạt ${diemVN(Math.round(tb * 100) / 100)} điểm` : ""}.`);
  const dc = vanDauCuoi(coDiem, ky, "", true);
  if (dc) nx.push(dc);

  // ---- II.1 Những kết quả nổi bật
  const uu: string[] = [];
  const nhieuTot = bc.dong.map((d) => ({ lop: d.tenLop, n: d.viecTot + d.hocTapTot })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
  if (nhieuTot.length) uu.push(`- Các tập thể có nhiều thành tích, việc tốt và kết quả học tập tốt: ${va(nhieuTot.map((x) => `${x.lop} (${hai(x.n)} lượt)`))}.`);
  const tot = [...theoNoiDung("hocTapTot"), ...theoNoiDung("viecTot")].sort((a, b) => b.n - a.n).slice(0, 6);
  if (tot.length) uu.push(`- Toàn trường có ${va(tot.map((x) => `${hai(x.n)} ${x.n > 1 && !/^(điểm|ngày)/i.test(x.nd) ? "lượt " : ""}${thuong(x.nd)}`))}.`);
  if (bc.hsNoiBat.length) {
    const m = ghiChu(`${chuThichTheoMuc(bc.hsNoiBatMuc)}.`);
    uu.push(`- Có ${hai(bc.hsNoiBat.length)} học sinh có thành tích tiêu biểu${m}.`);
  }
  const sach = bc.dong.filter((d) => d.diem !== null && !d.viPham && !d.hocTapKem).map((d) => d.tenLop);
  const coGhiNhanKy = bc.dong.some((d) => d.viecTot + d.viPham + d.hocTapTot + d.hocTapKem > 0);
  if (sach.length && coGhiNhanKy) uu.push(`- ${sach.length > 1 ? "Các lớp" : "Lớp"} ${va(sach)} không có vi phạm trong ${ky}.`);

  // ---- II.2 Những hạn chế cần khắc phục
  const han: string[] = [];
  const viPham = theoNoiDung("viPham");
  if (viPham.length) han.push(`- Nền nếp: ${cumXau(viPham)}.`);
  const hocKem = theoNoiDung("hocTapKem");
  if (hocKem.length) han.push(`- Học tập: ${cumXau(hocKem)}.`);
  const nhieuVp = bc.dong.map((d) => ({ lop: d.tenLop, n: d.viPham + d.hocTapKem })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
  if (nhieuVp.length) han.push(`- Các lớp có số lượt vi phạm nhiều: ${va(nhieuVp.map((x) => `${x.lop} (${hai(x.n)} lượt)`))}.`);
  const tcKy = topVaCuoi(bc.dong);
  if (tcKy.cuoi.length) han.push(`- Các tập thể có kết quả thi đua thấp: ${moTaDiem(tcKy.cuoi)}.`);
  const ct = vanChamThieu(bc.chamThieu);
  if (ct) han.push(`- ${ct}`);

  const ghep = (may: string[], hienTai: string, truocDo?: string) => [...may, ...dongTuNhap(hienTai, truocDo)].join("\n");
  return {
    nhanXetChung: ghep(nx, bc.nhanXet.noiDung, truoc?.nhanXetChung),
    uuDiem: ghep(uu, bc.nhanXet.uuDiem, truoc?.uuDiem),
    hanChe: ghep(han, bc.nhanXet.hanChe, truoc?.hanChe),
    chuThich: chuThich.join("\n"),
  };
}
