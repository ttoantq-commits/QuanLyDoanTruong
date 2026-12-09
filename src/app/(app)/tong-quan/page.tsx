import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { TEN_VAI_TRO } from "@/lib/vai-tro";
import { tienDoCoDo } from "@/lib/services/tien-do";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdNhacCoDo } from "@/app/actions/bao-cao";
import { diemVN, gioVN, thuVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Tổng quan" };

export default async function TongQuan({ searchParams }: { searchParams: Promise<{ "da-doi-mk"?: string; moi?: string }> }) {
  const p = await batBuocDangNhap();
  const sp = await searchParams;
  const vt = new Set(p.vaiTro.map((v) => v.vaiTro));
  const quanTri = vt.has("PHU_TRACH") || vt.has("DOAN_TRUONG") || vt.has("QUAN_TRI_TRUONG") || vt.has("BGH");
  const coDo = !quanTri && vt.has("CO_DO");
  const dsTuan = (quanTri || coDo) && p.namHoc ? await danhSachTuan(p).catch(() => []) : [];
  const tuan = dsTuan.length ? tuanMacDinh(dsTuan) : undefined;
  const tienDo = tuan ? await tienDoCoDo(p, tuan.id).catch(() => []) : [];
  const xong = tienDo.filter((x) => x.daNhapDiem).length;
  const chuaLam = tienDo.filter((x) => !x.daNhapDiem && x.soGhiNhan === 0);
  const ngayTrongTuan = tuan ? Array.from({ length: 7 }, (_, i) => new Date(Date.parse(tuan.tuNgay + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)) : [];
  return (
    <div className="space-y-4">
      {sp["da-doi-mk"] && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.</p>}
      {sp.moi && (
        <section className="the border-doan bg-blue-50">
          <h2 className="font-bold">Đã tạo trường {p.truong.ten}!</h2>
          <p className="mt-1 text-sm">Mã trường: <b>{p.truong.ma}</b>. Các tài khoản bạn tạo sẽ đăng nhập bằng mã trường này.</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li><Link className="text-doan" href="/quan-tri/truong">Kiểm tra thông tin trường và tổ chức Đoàn</Link></li>
            <li><Link className="text-doan" href="/quan-tri/tai-khoan">Tạo tài khoản: Phụ trách thi đua, Đoàn trường, cờ đỏ, giáo viên chủ nhiệm, Ban giám hiệu</Link></li>
            <li><Link className="text-doan" href="/cau-hinh/lop">Khai báo lớp</Link>, <Link className="text-doan" href="/cau-hinh/tuan">tuần</Link>, <Link className="text-doan" href="/cau-hinh/co-do">đội cờ đỏ</Link>, <Link className="text-doan" href="/cau-hinh/tieu-chi">tiêu chí</Link></li>
            <li><Link className="text-doan" href="/phan-cong">Phân công cờ đỏ</Link> rồi <Link className="text-doan" href="/nhap-diem">nhập điểm</Link></li>
          </ol>
        </section>
      )}
      <section className="the">
        <h1 className="text-lg font-bold">Xin chào, {p.nguoiDung.hoTen}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Vai trò:{" "}
          {p.vaiTro.length === 0 ? <em>chưa được gán vai trò nào – liên hệ Quản trị trường</em>
            : p.vaiTro.map((v) => TEN_VAI_TRO[v.vaiTro] + (v.tenLop ? ` lớp ${v.tenLop}` : "")).join(", ")}
        </p>
      </section>

      {tuan && tienDo.length > 0 && (
        <section className="the space-y-3 p-0">
          <div className="px-4 pt-3">
            <h2 className="font-bold">{coDo ? "Tiến độ chấm của lớp em" : "Tiến độ cờ đỏ"} · {tuan.ten}</h2>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-green-500" style={{ width: `${Math.round((xong / tienDo.length) * 100)}%` }} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Đã có điểm <b>{xong}/{tienDo.length}</b> lớp · Chưa có ghi nhận nào: <b className={chuaLam.length ? "text-red-700" : ""}>{chuaLam.length}</b> lớp
            </p>
          </div>
          <ul className="divide-y divide-slate-100">
            {[...tienDo].sort((a, b) => Number(a.daNhapDiem) - Number(b.daNhapDiem) || a.soGhiNhan - b.soGhiNhan).map((x) => (
              <li key={x.lopBiChamId} className="space-y-1 px-4 py-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Cờ đỏ <b>{x.tenLopCham}</b> › <b>{x.tenLopBiCham}</b>
                    <span className="text-xs text-slate-500"> · {x.coDo.length ? x.coDo.map((c) => c.hoTen).join(", ") : "chưa có thành viên"}</span></span>
                  <span className={`huy-hieu ${x.daNhapDiem ? "bg-green-100 text-green-800" : x.soGhiNhan ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}`}>
                    {x.daNhapDiem ? `Có điểm${x.diem ? ` ${diemVN(x.diem)}` : ""}` : x.soGhiNhan ? "Đang chấm" : "Chưa chấm"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {ngayTrongTuan.map((n) => (
                    <span key={n} title={n} className={`rounded px-1.5 py-0.5 text-[11px] ${x.ngayCoGhi.includes(n) ? "bg-blue-100 text-doan" : "bg-slate-100 text-slate-400"}`}>
                      {thuVN(n).replace("Thứ ", "T").replace("Chủ nhật", "CN")}
                    </span>
                  ))}
                  <span className="ml-1 text-xs text-slate-500">{x.soGhiNhan} ghi nhận{x.lanCuoi ? ` · lần cuối ${gioVN(x.lanCuoi)}` : ""}</span>
                </div>
                {coDo && (
                  <Link className="nut-phu mt-1" href={`/nhap-diem?tuan=${tuan.id}`}>{x.daNhapDiem ? "Xem / sửa ghi nhận" : "Vào chấm ngay"}</Link>
                )}
                {quanTri && !x.daNhapDiem && x.coDo.some((c) => c.id) && (
                  <details>
                    <summary className="cursor-pointer text-xs text-doan">Nhắc nhở</summary>
                    <FormHanhDong action={hdNhacCoDo} className="mt-1 flex items-end gap-2">
                      <input type="hidden" name="tuanId" value={tuan.id} /><input type="hidden" name="lopChamId" value={x.lopChamId} />
                      <input name="noiDung" className="o-nhap flex-1" required maxLength={500}
                        defaultValue={`Nhắc: ${tuan.ten} các em chưa hoàn thành chấm lớp ${x.tenLopBiCham}. Các em cập nhật ghi nhận và điểm trước Chủ nhật nhé.`} />
                      <NutGui className="nut-phu">Gửi</NutGui>
                    </FormHanhDong>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2">
        {vt.has("GVCN") && (
          <Link href="/bao-cao" className="the block hover:border-doan">
            <div className="font-semibold">Báo cáo tuần</div>
            <div className="text-sm text-slate-500">Xem báo cáo chung của Đoàn trường và chi tiết lớp chủ nhiệm, gửi phản hồi</div>
          </Link>
        )}
        {vt.has("QUAN_TRI_TRUONG") && (
          <Link href="/quan-tri/tai-khoan" className="the block hover:border-doan">
            <div className="font-semibold">Tài khoản và vai trò</div>
            <div className="text-sm text-slate-500">Tạo tài khoản, gán vai trò, khóa, đặt lại mật khẩu</div>
          </Link>
        )}
        {(vt.has("QUAN_TRI_TRUONG") || vt.has("PHU_TRACH") || vt.has("DOAN_TRUONG")) && (
          <Link href="/nhat-ky" className="the block hover:border-doan">
            <div className="font-semibold">Nhật ký</div>
            <div className="text-sm text-slate-500">Ai đã làm gì, lúc nào</div>
          </Link>
        )}
        {(vt.has("PHU_TRACH") || vt.has("DOAN_TRUONG") || vt.has("CO_DO")) && (
          <Link href="/nhap-diem" className="the block hover:border-doan">
            <div className="font-semibold">Nhập điểm tuần</div>
            <div className="text-sm text-slate-500">Chấm điểm các lớp được phân công</div>
          </Link>
        )}
      </section>
    </div>
  );
}
