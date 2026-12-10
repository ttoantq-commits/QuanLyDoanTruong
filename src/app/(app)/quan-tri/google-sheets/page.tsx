import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { chayCoThuLai, trangThaiGoogle } from "@/lib/services/dong-bo-sheet";
import { nguCanh } from "@/lib/services/phan-quyen";
import { after } from "next/server";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDongBoLai, hdDongBoToanBo, hdNgatKetNoi } from "@/app/actions/google-sheets";
import { gioVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Google Sheets" };

const TEN_TT: Record<string, [string, string]> = {
  CHUA: ["Chưa đồng bộ", "bg-slate-100 text-slate-600"], DANG: ["Đang đồng bộ", "bg-blue-100 text-blue-800"],
  THANH_CONG: ["Thành công", "bg-green-100 text-green-800"], THAT_BAI: ["Thất bại", "bg-red-100 text-red-800"],
  CHO_LAI: ["Chờ đồng bộ lại", "bg-amber-100 text-amber-800"],
};
const TEN_LOAI: Record<string, string> = { SAU_CHOT: "Sau khi chốt", DONG_BO_LAI: "Đồng bộ lại", TOAN_BO: "Đồng bộ toàn bộ", KET_NOI: "Kết nối" };
const HuyHieu = ({ tt }: { tt: string | null }) => {
  const [ten, mau] = TEN_TT[tt ?? ""] ?? ["Chưa đồng bộ", "bg-slate-100 text-slate-600"];
  return <span className={`huy-hieu ${mau}`}>{ten}</span>;
};

export default async function TrangGoogleSheets({ searchParams }: { searchParams: Promise<{ tb?: string; loi?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG")) return <p className="the text-sm">Bạn không có quyền xem trang này.</p>;
  const sp = await searchParams;
  const g = await trangThaiGoogle(p);
  const k = g.ketNoi;
  const daXacMinh = !!g.emailCuaToi?.daXacMinh;
  // Yêu cầu tồn đọng được chạy lại khi quản trị mở trang (sau khi trả trang, không làm chậm).
  if (k?.trangThai === "HOAT_DONG" && g.lichSu.some((x) => x.trangThai === "CHUA" || x.trangThai === "CHO_LAI")) {
    const nc = nguCanh(p) as Parameters<typeof chayCoThuLai>[0];
    after(() => chayCoThuLai(nc).then(() => undefined).catch(() => undefined));
  }
  return (
    <div className="space-y-4">
      <section className="the space-y-3">
        <h1 className="text-lg font-bold">Đồng bộ Google Sheets</h1>
        <p className="text-sm text-slate-600">
          Mỗi khi chốt tuần, hệ thống tự ghi điểm các lớp vào một file Google Sheets trong Google Drive của trường
          (Tổng điểm HK1, HK2, cả năm tự tính). Chỉ có điểm lớp, không có tên học sinh.
        </p>
        {sp.tb && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{sp.tb}</p>}
        {sp.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{sp.loi}</p>}
        {!g.cauHinh && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Hệ thống chưa được cấu hình kết nối Google (quản trị hệ thống cần khai báo Google OAuth). Khi cấu hình xong, nút Kết nối sẽ hiện ở đây.</p>
        )}
        {g.cauHinh && !k && (
          <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm">
            <p className="font-semibold">Trường chưa kết nối Google Sheets.</p>
            {g.duocKetNoi ? (
              daXacMinh ? (
                <>
                  <p>Bấm nút dưới đây, đăng nhập Google bằng <b>{g.emailCuaToi!.email}</b> và đồng ý quyền &quot;tạo và sửa file do ứng dụng này tạo&quot;. Hệ thống không xem được file khác trong Drive.</p>
                  <a href="/api/google/sheets/bat-dau" className="nut-chinh">KẾT NỐI GOOGLE SHEETS</a>
                </>
              ) : (
                <p>Trước tiên hãy <Link className="font-semibold text-doan" href="/bo-sung-email?ve=/quan-tri/google-sheets">khai báo và xác minh email Google</Link> của bạn.</p>
              )
            ) : <p>Chỉ tài khoản Đoàn trường hoặc Quản trị trường được kết nối.</p>}
          </div>
        )}
        {k && (
          <div className="space-y-2 text-sm">
            <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1">
              <dt className="text-slate-500">Email Google</dt><dd className="font-semibold">{k.email}</dd>
              <dt className="text-slate-500">Trạng thái</dt>
              <dd>{k.trangThai === "HOAT_DONG" ? <span className="huy-hieu bg-green-100 text-green-800">Đang kết nối</span> : <span className="huy-hieu bg-red-100 text-red-800">Cần kết nối lại</span>}{k.loi && <span className="ml-2 text-red-700">{k.loi}</span>}</dd>
              <dt className="text-slate-500">Người kết nối</dt><dd>{k.nguoiKetNoi}, {gioVN(k.ketNoiLuc)}</dd>
              <dt className="text-slate-500">Kiểm tra gần nhất</dt><dd>{k.kiemTraLuc ? gioVN(k.kiemTraLuc) : "—"}</dd>
              <dt className="text-slate-500">File năm học</dt>
              <dd>{g.file ? <a className="font-semibold text-doan" href={g.file.duongDan} target="_blank" rel="noopener noreferrer">Mở Google Sheets ↗</a> : "Chưa tạo (tạo ở lần đồng bộ đầu)"}</dd>
            </dl>
            <div className="flex flex-wrap gap-2 pt-1">
              <FormHanhDong action={hdDongBoToanBo} className="inline"><NutGui className="nut-phu nut-nho">⟳ Đồng bộ toàn bộ</NutGui></FormHanhDong>
              {g.duocKetNoi && (
                <>
                  {daXacMinh && <a href="/api/google/sheets/bat-dau" className="nut-phu nut-nho">{k.trangThai === "HOAT_DONG" ? "Kết nối lại" : "KẾT NỐI LẠI"}</a>}
                  <Link href="/bo-sung-email?ve=/quan-tri/google-sheets" className="nut-phu nut-nho">Đổi email</Link>
                  <FormHanhDong action={hdNgatKetNoi} className="inline" xacNhan="Ngắt kết nối Google Sheets? File trên Google Drive vẫn giữ nguyên, nhưng sẽ không được cập nhật nữa.">
                    <NutGui className="nut-nguy nut-nho">Ngắt kết nối</NutGui>
                  </FormHanhDong>
                </>
              )}
            </div>
            {g.duocKetNoi && <p className="text-xs text-slate-500">Đổi email: khai báo và xác minh email mới, rồi bấm Kết nối lại. Hệ thống tạo file mới trong Drive của email mới, chia sẻ quyền sửa file cũ cho email mới; không xóa file nào.</p>}
          </div>
        )}
      </section>

      {k && g.tuan.length > 0 && (
        <section className="the space-y-2 p-0">
          <h2 className="px-4 pt-3 font-bold">Các tuần đã chốt</h2>
          <ul className="divide-y divide-slate-100">
            {g.tuan.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
                <span className="w-24 font-semibold">{t.ten}</span>
                <HuyHieu tt={t.trangThai} />
                <span className="flex-1 text-xs text-slate-500">{t.luc ? gioVN(t.luc) : ""}{t.loi ? ` · ${t.loi}` : ""}</span>
                <FormHanhDong action={hdDongBoLai} className="inline">
                  <input type="hidden" name="tuanId" value={t.id} />
                  <NutGui className="nut-phu nut-nho">Đồng bộ lại</NutGui>
                </FormHanhDong>
              </li>
            ))}
          </ul>
        </section>
      )}

      {g.lichSu.length > 0 && (
        <section className="the space-y-2 p-0">
          <h2 className="px-4 pt-3 font-bold">Lịch sử đồng bộ</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {g.lichSu.map((x) => (
              <li key={x.id} className="space-y-0.5 px-4 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <HuyHieu tt={x.trangThai} />
                  <span>{TEN_LOAI[x.loai] ?? x.loai}{x.tenTuan ? ` · ${x.tenTuan}` : ""}</span>
                  <span className="text-xs text-slate-500">{gioVN(x.luc)}{x.nguoi ? ` · ${x.nguoi}` : " · tự động"}{x.lanThu > 1 ? ` · lần thử ${x.lanThu}` : ""}</span>
                </div>
                {x.soLop !== null && <div className="text-xs text-slate-500">{x.soLop} lớp: {x.soThanhCong} khớp, {x.soThatBai} lỗi{x.cauTruc ? ` · ${x.cauTruc}` : ""}</div>}
                {x.loi && <div className="text-xs text-red-700">{x.loi}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {g.fileCu.length > 0 && (
        <section className="the space-y-1 text-sm">
          <h2 className="font-bold">File cũ (giữ lại khi đổi email)</h2>
          {g.fileCu.map((f) => (
            <div key={f.duongDan}><a className="text-doan" href={f.duongDan} target="_blank" rel="noopener noreferrer">{f.email} ↗</a> <span className="text-xs text-slate-500">tạo {gioVN(f.taoLuc)}</span></div>
          ))}
        </section>
      )}
    </div>
  );
}
