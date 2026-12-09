import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { TEN_VAI_TRO } from "@/lib/vai-tro";
import { nhomTienDo, tienDoCoDo, type NhomTienDo } from "@/lib/services/tien-do";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdNhacCoDo } from "@/app/actions/bao-cao";
import { diemVN, gioVN, thuVN } from "@/lib/dinh-dang";

const NHOM: { ma: NhomTienDo; ten: string; mau: string; nhac: (tuan: string) => string }[] = [
  { ma: "CHUA_CHAM", ten: "chưa chấm", mau: "bg-red-100 text-red-800",
    nhac: (t) => `Nhắc: ${t} các em chưa có ghi nhận nào cho lớp được phân công. Các em cập nhật ngay nhé.` },
  { ma: "DANG_CHAM", ten: "đã chấm nhưng chưa gửi báo cáo tuần", mau: "bg-amber-100 text-amber-800",
    nhac: (t) => `Nhắc: ${t} các em đã chấm nhưng chưa gửi báo cáo tuần. Các em vào mục Báo cáo cờ đỏ, kiểm tra rồi bấm Gửi trước Chủ nhật nhé.` },
  { ma: "CHUA_CO_THANH_VIEN", ten: "chưa có thành viên cờ đỏ", mau: "bg-slate-200 text-slate-700", nhac: () => "" },
  { ma: "XONG", ten: "đã gửi báo cáo tuần", mau: "bg-green-100 text-green-800", nhac: () => "" },
];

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
  const xong = tienDo.filter((x) => x.daGuiBaoCao).length;
  const chuaLam = tienDo.filter((x) => !x.daNhapDiem && x.soGhiNhan === 0);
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
            <h2 className="font-bold">{coDo ? `Tiến độ chấm điểm ${tuan.ten}` : `Tiến độ cờ đỏ · ${tuan.ten}`}</h2>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-green-500" style={{ width: `${Math.round((xong / tienDo.length) * 100)}%` }} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Đã gửi báo cáo <b>{xong}/{tienDo.length}</b> lớp · Chưa có ghi nhận nào: <b className={chuaLam.length ? "text-red-700" : ""}>{chuaLam.length}</b> lớp
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {NHOM.map((n) => {
              const ds = tienDo.filter((x) => nhomTienDo(x) === n.ma).sort((a, b) => a.tenLopCham.localeCompare(b.tenLopCham, "vi", { numeric: true }));
              if (!ds.length) return null;
              const coTk = ds.filter((x) => x.coDo.some((c) => c.id));
              return (
                <div key={n.ma} className="space-y-1 px-4 py-2 text-sm">
                  <div className="flex flex-wrap items-start gap-2">
                    <span className={`huy-hieu shrink-0 ${n.mau}`}>{ds.length}</span>
                    <p className="min-w-0 flex-1">{coDo ? "Lớp em" : <>Cờ đỏ <b>{ds.map((x) => x.tenLopCham).join(", ")}</b></>} {n.ten}</p>
                  </div>
                  <details className="pl-9">
                    <summary className="cursor-pointer text-xs text-doan">Chi tiết{quanTri && n.ma !== "XONG" && coTk.length ? " · Nhắc nhở cả nhóm" : ""}</summary>
                    <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                      {ds.map((x) => (
                        <li key={x.lopBiChamId}>
                          <b>{x.tenLopCham}</b> › {x.tenLopBiCham}
                          {x.coDo.length ? ` · ${x.coDo.map((c) => c.hoTen).join(", ")}` : ""}
                          {` · ${x.soGhiNhan} ghi nhận`}{x.ngayCoGhi.length ? ` (${x.ngayCoGhi.map((d) => thuVN(d).replace("Thứ ", "T").replace("Chủ nhật", "CN")).join(", ")})` : ""}
                          {x.diem ? ` · ${diemVN(x.diem)} điểm` : ""}{x.lanCuoi ? ` · ${gioVN(x.lanCuoi)}` : ""}
                        </li>
                      ))}
                    </ul>
                    {coDo && <Link className="nut-phu mt-2" href={n.ma === "CHUA_CHAM" ? `/nhap-diem?tuan=${tuan.id}` : `/bao-cao-co-do?tuan=${tuan.id}`}>{n.ma === "CHUA_CHAM" ? "Vào chấm ngay" : n.ma === "XONG" ? "Xem báo cáo đã gửi" : "Xem và gửi báo cáo"}</Link>}
                    {quanTri && n.ma !== "XONG" && coTk.length > 0 && (
                      <FormHanhDong action={hdNhacCoDo} className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                        <input type="hidden" name="tuanId" value={tuan.id} /><input type="hidden" name="lopChamIds" value={coTk.map((x) => x.lopChamId).join(",")} />
                        <input name="noiDung" className="o-nhap flex-1" required maxLength={500} defaultValue={n.nhac(tuan.ten)} />
                        <NutGui className="nut-phu">Gửi cho {coTk.length} lớp</NutGui>
                      </FormHanhDong>
                    )}
                  </details>
                </div>
              );
            })}
          </div>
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
