// Các khối số liệu trên Tổng quan: toàn trường (quản trị, BGH), lớp mình (GVCN, cán bộ lớp), quản trị tài khoản.
import Link from "next/link";
import type { SoLieuTongQuan, soLieuQuanTri } from "@/lib/services/tong-quan-so-lieu";
import { BieuDoCotNgang, BieuDoDuong, BieuDoTron } from "@/components/bieu-do-tong-quan";
import { MAU, so } from "@/lib/bieu-do";
import { ngayVN } from "@/lib/dinh-dang";

const nhanTuan = (s: SoLieuTongQuan) => s.tuan.map((t) => `T${t.soTuan}`);
const nhanTuanDayDu = (s: SoLieuTongQuan) => s.tuan.map((t) => `${t.ten} (${ngayVN(t.tuNgay)})`);
const tb = (v: number[]) => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null);

function O({ nhan, gt, phu, mau }: { nhan: string; gt: React.ReactNode; phu?: React.ReactNode; mau?: string }) {
  return (
    <div className="the min-w-0 p-3">
      <div className="text-xs text-slate-500">{nhan}</div>
      <div className={`mt-0.5 text-xl font-bold ${mau ?? ""}`}>{gt}</div>
      {phu && <div className="mt-0.5 text-xs text-slate-500">{phu}</div>}
    </div>
  );
}

/** ▲ 2 / ▼ 1 so với trước. hangTot: số nhỏ là tốt (thứ hạng). */
function Doi({ nay, truoc, hangTot, xauKhiTang }: { nay: number | null; truoc: number | null; hangTot?: boolean; xauKhiTang?: boolean }) {
  if (nay === null || truoc === null || nay === truoc) return nay !== null && truoc !== null ? <span>= so với trước</span> : null;
  const tang = nay > truoc;
  const tot = hangTot ? !tang : xauKhiTang ? !tang : tang;
  if (hangTot) return <span className={tot ? "text-green-700" : "text-red-700"}>{tot ? "▲ lên" : "▼ xuống"} {Math.abs(nay - truoc)} bậc so với tuần trước</span>;
  return <span className={tot ? "text-green-700" : "text-red-700"}>{tang ? "▲" : "▼"} {so(Math.abs(nay - truoc))} so với trước</span>;
}

function diemTbKhoi(s: SoLieuTongQuan, khoi: number | null, tuanId: string) {
  return tb(s.lop.filter((l) => khoi === null || l.khoi === khoi).map((l) => s.diem[l.id]?.[tuanId]).filter((v): v is number => v !== undefined));
}

function BangNhiet({ s, lopNoiBat }: { s: SoLieuTongQuan; lopNoiBat?: string[] }) {
  if (!s.tuan.length) return null;
  const mauHang = (h: number, n: number) => {
    const ramp = ["#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7", "#cce3fd"];
    return ramp[Math.min(ramp.length - 1, Math.floor(((h - 1) / Math.max(1, n)) * ramp.length))];
  };
  return (
    <figure className="the m-0 min-w-0 space-y-2 sm:col-span-2">
      <figcaption>
        <div className="font-semibold">Thứ hạng từng tuần</div>
        <div className="text-xs text-slate-500">Mỗi ô là hạng của lớp trong tuần; màu càng đậm hạng càng cao. Ô trống: tuần đó lớp chưa có điểm.</div>
      </figcaption>
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0.5 text-center text-xs">
          <thead><tr><th className="sticky left-0 bg-white px-1 text-left font-medium text-slate-500">Lớp</th>
            {s.tuan.map((t) => <th key={t.id} className="min-w-7 font-medium text-slate-500">T{t.soTuan}</th>)}</tr></thead>
          <tbody>
            {s.tong.map((d) => {
              const l = s.lop.find((x) => x.id === d.lopId)!;
              return (
                <tr key={l.id}>
                  <td className={`sticky left-0 bg-white px-1 text-left ${lopNoiBat?.includes(l.id) ? "font-bold text-orange-700" : ""}`}>{l.ten}</td>
                  {s.tuan.map((t) => {
                    const h = s.hangTuan[t.id]?.[l.id];
                    const n = Math.max(0, ...Object.values(s.hangTuan[t.id] ?? {}));
                    return (
                      <td key={t.id} title={h ? `${l.ten} · ${t.ten}: hạng ${h}, ${so(s.diem[l.id][t.id])} điểm` : `${l.ten} · ${t.ten}: chưa có điểm`}
                        className="h-6 min-w-7 rounded" style={h ? { background: mauHang(h, n), color: h <= n / 2 ? "#fff" : "#191919" } : { background: "#f5f5f5" }}>
                        {h ?? ""}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function KhoiToanTruong({ s }: { s: SoLieuTongQuan }) {
  const tenLop = (id: string) => s.lop.find((l) => l.id === id)?.ten ?? "";
  const cuoi = s.tuan[s.tuan.length - 1];
  const coDiemCuoi = cuoi ? Object.keys(s.hangTuan[cuoi.id] ?? {}).length : 0;
  const coHang = s.tong.filter((d) => d.hang !== null);
  const dau = coHang.filter((d) => d.hang === 1).map((d) => tenLop(d.lopId));
  const viPham = Object.values(s.demLop).reduce((a, d) => a + d.viPham + d.hocKem, 0);
  const viecTot = Object.values(s.demLop).reduce((a, d) => a + d.viecTot + d.hocTot, 0);
  const khoi = [...new Set(s.lop.map((l) => l.khoi))].filter((k): k is number => k !== null).sort();
  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <O nhan={cuoi ? `${cuoi.ten} (gần nhất)` : "Tuần gần nhất"} gt={`${coDiemCuoi}/${s.lop.length}`} phu="lớp đã có điểm"
          mau={coDiemCuoi < s.lop.length ? "text-amber-700" : "text-green-700"} />
        <O nhan="Tuần đã qua chưa chốt" gt={s.tuanChuaChot} mau={s.tuanChuaChot ? "text-red-700" : "text-green-700"}
          phu={s.tuanChuaChot ? <Link className="text-doan underline" href="/nhap-diem">Mở Nhập điểm để chốt</Link> : "Đã chốt hết"} />
        <O nhan={`Dẫn đầu ${s.tieuDeKy.toLowerCase()}`} gt={dau.join(", ") || "—"}
          phu={coHang[0]?.tong != null ? `${so(coHang[0].tong)} điểm · ${coHang.length} lớp có điểm` : undefined} />
        <O nhan={`Vi phạm ${s.tieuDeKy.toLowerCase()}`} gt={viPham}
          phu={<>{viecTot} việc tốt{s.viPhamKyTruoc !== null && <> · <Doi nay={viPham} truoc={s.viPhamKyTruoc} xauKhiTang /></>}</>} />
      </div>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <BieuDoCotNgang cham tieuDe={`Xếp hạng ${s.tieuDeKy.toLowerCase()}`} phu="Tổng điểm các tuần có điểm; chạm vào một lớp để xem hạng."
          ds={coHang.map((d) => ({ nhan: tenLop(d.lopId), gt: d.tong!, chuThich: `hạng ${d.hang} · ${d.soTuan} tuần` }))} />
        <div className="grid min-w-0 gap-3">
          <BieuDoDuong tieuDe="Điểm bình quân theo khối qua các tuần" phu="Bình quân điểm tuần của các lớp trong khối."
            nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)} donVi=" điểm"
            chuoi={khoi.map((k) => ({ ten: `Khối ${k}`, gt: s.tuan.map((t) => diemTbKhoi(s, k, t.id)) }))} />
          <BieuDoDuong demSo tieuDe="Việc tốt và vi phạm toàn trường theo tuần" nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)} donVi=" lượt"
            chuoi={[
              { ten: "Việc tốt, học tập tốt", mau: MAU.ngoc, gt: s.tuan.map((t) => s.demTuan[t.id]?.tot ?? 0) },
              { ten: "Vi phạm", mau: MAU.cam, gt: s.tuan.map((t) => s.demTuan[t.id]?.xau ?? 0) },
            ]} />
        </div>
        <BieuDoTron tieuDe={`Lỗi vi phạm nhiều nhất ${s.tieuDeKy.toLowerCase()}`} ds={s.loiTruong} />
        <BangNhiet s={s} />
      </div>
    </section>
  );
}

export function KhoiLop({ s, lopId, vaiTro }: { s: SoLieuTongQuan; lopId: string; vaiTro: string }) {
  const lop = s.lop.find((l) => l.id === lopId);
  if (!lop) return null;
  const coDiem = s.tuan.filter((t) => s.diem[lopId]?.[t.id] !== undefined);
  const cuoi = coDiem[coDiem.length - 1], truoc = coDiem[coDiem.length - 2];
  const dNay = cuoi ? s.diem[lopId][cuoi.id] : null, dTruoc = truoc ? s.diem[lopId][truoc.id] : null;
  const hNay = cuoi ? s.hangTuan[cuoi.id][lopId] : null, hTruoc = truoc ? s.hangTuan[truoc.id][lopId] : null;
  const tong = s.tong.find((d) => d.lopId === lopId);
  const soLopCoHang = s.tong.filter((d) => d.hang !== null).length;
  const dem = s.demLop[lopId] ?? { viPham: 0, viecTot: 0, hocTot: 0, hocKem: 0 };
  const cungKhoi = s.tong.filter((d) => s.lop.find((l) => l.id === d.lopId)?.khoi === lop.khoi && d.tong !== null);
  const hs = s.hsLop[lopId] ?? [];
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold">Lớp {lop.ten} <span className="font-normal text-slate-500">· {vaiTro} · {s.tieuDeKy}</span></h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <O nhan={cuoi ? `Điểm ${cuoi.ten}` : "Điểm tuần gần nhất"} gt={dNay !== null ? so(dNay) : "—"} phu={<Doi nay={dNay} truoc={dTruoc} />} />
        <O nhan={cuoi ? `Hạng ${cuoi.ten}` : "Hạng tuần"} gt={hNay ?? "—"} phu={<Doi nay={hNay} truoc={hTruoc} hangTot />} />
        <O nhan={`Hạng ${s.tieuDeKy.toLowerCase()}`} gt={tong?.hang ? `${tong.hang}/${soLopCoHang}` : "—"} phu={tong?.tong != null ? `${so(tong.tong)} điểm · ${tong.soTuan} tuần` : undefined} />
        <O nhan="Vi phạm / việc tốt" gt={<><span className="text-red-700">{dem.viPham + dem.hocKem}</span> / <span className="text-green-700">{dem.viecTot + dem.hocTot}</span></>}
          phu={`Nền nếp ${dem.viPham}, học tập ${dem.hocKem} vi phạm`} />
      </div>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <BieuDoDuong tieuDe="Điểm của lớp qua các tuần" phu={`So với bình quân khối ${lop.khoi ?? ""} và toàn trường.`}
          nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)} donVi=" điểm"
          chuoi={[
            { ten: `Lớp ${lop.ten}`, mau: MAU.cam, gt: s.tuan.map((t) => s.diem[lopId]?.[t.id] ?? null) },
            { ten: `Bình quân khối ${lop.khoi ?? ""}`.trim(), mau: MAU.xanh, gt: s.tuan.map((t) => diemTbKhoi(s, lop.khoi, t.id)) },
            { ten: "Bình quân trường", mau: MAU.xam, net: true, gt: s.tuan.map((t) => diemTbKhoi(s, null, t.id)) },
          ]} />
        <BieuDoDuong tieuDe="Thứ hạng của lớp qua các tuần" phu="Càng lên cao hạng càng tốt (hạng 1 ở trên cùng)." daoTruc
          nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)}
          chuoi={[{ ten: "Hạng", mau: MAU.cam, gt: s.tuan.map((t) => s.hangTuan[t.id]?.[lopId] ?? null) }]} />
        <BieuDoCotNgang cham tieuDe={`So với các lớp khối ${lop.khoi ?? ""}`.trim()} phu={`Tổng điểm ${s.tieuDeKy.toLowerCase()}.`}
          ds={cungKhoi.map((d) => ({ nhan: s.lop.find((l) => l.id === d.lopId)!.ten, gt: d.tong!, noiBat: d.lopId === lopId, chuThich: `hạng trường ${d.hang}` }))} />
        <BieuDoTron tieuDe="Các lỗi vi phạm của lớp" ds={s.loiLop[lopId] ?? []} />
      </div>
      {hs.length > 0 && (
        <section className="the p-0">
          <h3 className="px-4 pt-3 font-semibold">Học sinh được ghi nhận ({s.tieuDeKy.toLowerCase()})</h3>
          <ul className="divide-y divide-slate-100 text-sm">
            {hs.slice(0, 20).map((h, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-2">
                <span className="min-w-0 flex-1"><b>{h.hoTen}</b><span className="block text-xs text-slate-500">{h.chiTiet}</span></span>
                {h.xau > 0 && <span className="huy-hieu shrink-0 bg-red-100 text-red-800">{h.xau} vi phạm</span>}
                {h.tot > 0 && <span className="huy-hieu shrink-0 bg-green-100 text-green-800">{h.tot} tốt</span>}
              </li>
            ))}
          </ul>
          {hs.length > 20 && <p className="px-4 pb-3 text-xs text-slate-500">… và {hs.length - 20} học sinh khác.</p>}
        </section>
      )}
    </section>
  );
}

export function KhoiQuanTri({ q }: { q: NonNullable<Awaited<ReturnType<typeof soLieuQuanTri>>> }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold">Quản trị tài khoản</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <O nhan="Tài khoản" gt={q.tong} phu={q.khoa ? `${q.khoa} đang khóa` : undefined} />
        <O nhan="Người dùng 7 ngày qua" gt={q.nguoi7Ngay} />
        <O nhan="Chưa đổi mật khẩu ban đầu" gt={q.chuaDoi} mau={q.chuaDoi ? "text-amber-700" : ""}
          phu={<Link className="text-doan underline" href="/quan-tri/tai-khoan">Xem danh sách</Link>} />
        <O nhan="Nhiệm vụ hết hạn trong 7 ngày" gt={q.nvSapHet} mau={q.nvSapHet ? "text-amber-700" : ""}
          phu={<Link className="text-doan underline" href="/to-chuc-doan">Tổ chức Đoàn</Link>} />
      </div>
      <BieuDoDuong demSo tieuDe="Số người đăng nhập theo ngày (14 ngày qua)" donVi=" người"
        nhanX={q.dangNhap.map((d) => ngayVN(d.ngay).slice(0, 5))} chuoi={[{ ten: "Người đăng nhập", gt: q.dangNhap.map((d) => d.n) }]} />
    </section>
  );
}
