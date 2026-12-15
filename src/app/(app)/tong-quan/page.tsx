import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { TEN_VAI_TRO } from "@/lib/vai-tro";
import { nhomTienDo, tienDoCoDo, type NhomTienDo } from "@/lib/services/tien-do";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { coDoChamLopToi, tuanMacDinh } from "@/lib/services/cham-diem";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdHuyNhiemVu, hdNhacCoDo, hdXongNhiemVu } from "@/app/actions/bao-cao";
import { laGiaoDuoc, nguoiNhanCoThe, nhiemVuCuaToi, nhiemVuDaGiao, TEN_DOI_TUONG } from "@/lib/services/nhiem-vu";
import { FormGiaoNhiemVu } from "@/components/form-giao-nhiem-vu";
import { diemVN, gioVN, homNayVN, ngayVN, thuVN } from "@/lib/dinh-dang";
import { TEN_KY_TQ, lopCuaToi, soLieuCoDo, soLieuQuanTri, soLieuTongQuan, xemToanTruong, type KyTongQuan } from "@/lib/services/tong-quan-so-lieu";
import { KhoiCoDo, KhoiLop, KhoiQuanTri, KhoiToanTruong } from "@/components/khoi-so-lieu";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";
import { Icon } from "@/components/bieu-tuong";

const NHOM: { ma: NhomTienDo; ten: string; mau: string; nhac: (tuan: string) => string }[] = [
  { ma: "CHUA_CHAM", ten: "chưa chấm", mau: "bg-red-100 text-red-800",
    nhac: (t) => `Nhắc: ${t} các em chưa có ghi nhận nào cho lớp được phân công. Các em cập nhật ngay nhé.` },
  { ma: "DANG_CHAM", ten: "đã chấm nhưng chưa gửi báo cáo tuần", mau: "bg-amber-100 text-amber-800",
    nhac: (t) => `Nhắc: ${t} các em đã chấm nhưng chưa gửi báo cáo tuần. Các em vào mục Báo cáo từ cờ đỏ, kiểm tra rồi bấm Gửi trước Chủ nhật nhé.` },
  { ma: "CHUA_CO_THANH_VIEN", ten: "chưa có cờ đỏ", mau: "bg-slate-200 text-slate-700", nhac: () => "" },
  { ma: "XONG", ten: "đã gửi báo cáo", mau: "bg-green-100 text-green-800", nhac: () => "" },
];

export const metadata: Metadata = { title: "Tổng quan" };

export default async function TongQuan({ searchParams }: { searchParams: Promise<{ "da-doi-mk"?: string; moi?: string; ky?: string; tuan?: string }> }) {
  const p = await batBuocDangNhap();
  const sp = await searchParams;
  const vt = new Set(p.vaiTro.map((v) => v.vaiTro));
  const quanTri = vt.has("PHU_TRACH") || vt.has("DOAN_TRUONG") || vt.has("QUAN_TRI_TRUONG") || vt.has("BGH");
  const coDo = !quanTri && vt.has("CO_DO");
  const giaoDuoc = laGiaoDuoc(p);
  const lopMinh = lopCuaToi(p);
  // Các khối dữ liệu độc lập: chạy song song để trang mở nhanh hơn.
  const [{ tuan, tienDo }, [nvCuaToi, nvDaGiao, nguoiNhan], { soLieu, qt, soLieuCd, aiCham }] = await Promise.all([
    (async () => {
      const dsTuan = (quanTri || coDo) && p.namHoc ? await danhSachTuan(p).catch(() => []) : [];
      const tuan = dsTuan.length ? tuanMacDinh(dsTuan) : undefined;
      return { tuan, tienDo: tuan ? await tienDoCoDo(p, tuan.id).catch(() => []) : [] };
    })(),
    Promise.all([
      nhiemVuCuaToi(p).catch(() => []),
      giaoDuoc ? nhiemVuDaGiao(p).catch(() => []) : [],
      giaoDuoc ? nguoiNhanCoThe(p).catch(() => []) : [],
    ]),
    (async () => {
      const [soLieu, qt, soLieuCd] = await Promise.all([
        soLieuTongQuan(p, sp.ky, sp.tuan).catch(() => null), soLieuQuanTri(p).catch(() => null), soLieuCoDo(p).catch(() => null),
      ]);
      const aiCham = await coDoChamLopToi(p, soLieu?.ky === "TUAN" ? soLieu.tuanChon : null).catch(() => null);
      return { soLieu, qt, soLieuCd, aiCham };
    })(),
  ]);
  const tenVaiTroLop = (lopId: string) => p.vaiTro.filter((v) => v.lopId === lopId).map((v) => (v.vaiTro === "GVCN" ? "Chủ nhiệm" : "Cán bộ lớp")).join(", ");
  const homNay = homNayVN();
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
            : p.vaiTro.map((v) => TEN_VAI_TRO[v.vaiTro] + (v.tenLop ? (v.vaiTro === "CAN_BO_LOP" ? ` ${v.tenLop}` : ` lớp ${v.tenLop}`) : "")).join(", ")}
        </p>
      </section>

      {nvCuaToi.length > 0 && (
        <section id="nhiem-vu" className="the space-y-2 border-amber-300 p-0">
          <h2 className="px-4 pt-3 font-bold"><Icon ten="ghim" /> Nhiệm vụ được giao ({nvCuaToi.filter((x) => !x.daXong).length} chưa xong)</h2>
          <ul className="divide-y divide-slate-100">
            {nvCuaToi.map((n) => (
              <li key={n.id} className={`flex items-start gap-3 px-4 py-2 text-sm ${n.daXong ? "text-slate-400" : ""}`}>
                <FormHanhDong action={hdXongNhiemVu} className="inline">
                  <input type="hidden" name="id" value={n.id} /><input type="hidden" name="xong" value={n.daXong ? "0" : "1"} />
                  <NutGui className={`mt-0.5 h-6 w-6 rounded border-2 p-0 text-xs ${n.daXong ? "border-green-500 bg-green-500 text-white" : "border-slate-400 bg-white"}`}>{n.daXong ? "✓" : ""}</NutGui>
                </FormHanhDong>
                <div className="min-w-0 flex-1">
                  <p className={`whitespace-pre-line ${n.daXong ? "line-through" : ""}`}>{n.noiDung}</p>
                  <p className="text-xs text-slate-500">
                    {n.nguoiGiao} giao lúc {gioVN(n.giaoLuc)}{n.han ? <> · hạn <b className={!n.daXong && n.han < homNay ? "text-red-700" : ""}>{ngayVN(n.han)}</b></> : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {giaoDuoc && (
        <section className="the space-y-3">
          <details>
            <summary className="cursor-pointer font-bold">Giao nhiệm vụ</summary>
            <div className="mt-3"><FormGiaoNhiemVu nguoi={nguoiNhan} /></div>
          </details>
          {nvDaGiao.length > 0 && (
            <ul className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
              {nvDaGiao.map((n) => (
                <li key={n.id} className="space-y-1 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 whitespace-pre-line">{n.noiDung}</p>
                    <span className={`huy-hieu shrink-0 ${n.soNguoi && n.soXong === n.soNguoi ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{n.soXong}/{n.soNguoi} xong</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {n.doiTuong === "NGUOI" ? n.nguoiNhan : TEN_DOI_TUONG[n.doiTuong]} · {gioVN(n.giaoLuc)}{n.han ? ` · hạn ${ngayVN(n.han)}` : ""}
                  </p>
                  {n.chuaXong.length > 0 && <p className="text-xs text-slate-500">Chưa xong: {n.chuaXong.join(", ")}</p>}
                  <FormHanhDong action={hdHuyNhiemVu} xacNhan="Hủy nhiệm vụ này?" className="inline">
                    <input type="hidden" name="id" value={n.id} /><NutGui className="text-xs text-red-700 underline">Hủy</NutGui>
                  </FormHanhDong>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {quanTri && tuan && tienDo.length === 0 && (
        <p className="the border-red-300 bg-red-50 text-sm text-red-800">
          <Icon ten="canh-bao" /> {tuan.ten} chưa có phân công cờ đỏ (cần ít nhất 2 lớp đang hoạt động, tuần chưa chốt). <Link className="font-semibold underline" href={`/phan-cong?tuan=${tuan.id}`}>Mở trang Phân công</Link>
        </p>
      )}

      {tuan && tienDo.length > 0 && (
        <section className="the space-y-3 p-0">
          <div className="px-4 pt-3">
            <h2 className="font-bold">{`Tiến độ thực hiện công việc · ${tuan.ten}`}</h2>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-green-500" style={{ width: `${Math.round((xong / tienDo.length) * 100)}%` }} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Đã gửi <b>{xong}/{tienDo.length}</b> · Chưa chấm <b className={chuaLam.length ? "text-red-700" : ""}>{chuaLam.length}</b>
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
                    <summary className="cursor-pointer text-xs text-doan">Chi tiết{quanTri && n.ma !== "XONG" && coTk.length ? " · Nhắc nhở" : ""}</summary>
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
                      <FormHanhDong action={hdNhacCoDo} className="mt-2 space-y-2">
                        <input type="hidden" name="tuanId" value={tuan.id} /><input type="hidden" name="lopChamIds" value={coTk.map((x) => x.lopChamId).join(",")} />
                        <textarea name="noiDung" rows={3} className="o-nhap" required maxLength={500} defaultValue={n.nhac(tuan.ten)} />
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

      {soLieu && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <h2 className="mr-auto text-lg font-bold">Số liệu thi đua · {soLieu.tieuDeKy}</h2>
            <div className="flex w-full gap-2 sm:w-auto">
              <div className="w-40">
                <ChonDieuHuong nhan="Xem theo" chon={`/tong-quan?ky=${soLieu.ky}`}
                  ds={(Object.keys(TEN_KY_TQ) as KyTongQuan[]).map((k) => ({ href: `/tong-quan?ky=${k}`, ten: TEN_KY_TQ[k] }))} />
              </div>
              {soLieu.ky === "TUAN" && soLieu.tuanChon && (
                <div className="w-40">
                  <ChonDieuHuong nhan="Tuần" chon={`/tong-quan?ky=TUAN&tuan=${soLieu.tuanChon}`}
                    ds={soLieu.dsTuanChon.map((t) => ({ href: `/tong-quan?ky=TUAN&tuan=${t.id}`, ten: t.ten }))} />
                </div>
              )}
            </div>
          </div>
          {lopMinh.map((l) => {
            const ten = soLieu.lop.find((x) => x.id === l)?.ten;
            const cd = aiCham?.ds.filter((x) => x.lop === ten) ?? [];
            return <KhoiLop key={l} s={soLieu} lopId={l} vaiTro={tenVaiTroLop(l)} coDo={cd.map((x) => (
              <span key={x.lop} className="block">
                <b>Cờ đỏ kiểm tra {aiCham!.tuan}:</b>{" "}
                {x.coDo.length ? x.coDo.map((t) => `${t} - Lớp ${x.lopCham}`).join("; ") : `Lớp ${x.lopCham} (chưa có danh sách cờ đỏ)`}
              </span>
            ))} />;
          })}
          {xemToanTruong(p) && <KhoiToanTruong s={soLieu} />}
        </section>
      )}
      {soLieuCd && <KhoiCoDo c={soLieuCd} />}
      {qt && <KhoiQuanTri q={qt} />}

      <section className="grid gap-3 sm:grid-cols-2">
        {vt.has("GVCN") && (
          <Link href="/bao-cao" className="the block hover:border-doan">
            <div className="font-semibold">Báo cáo tuần</div>
            <div className="text-sm text-slate-500">Xem báo cáo, gửi phản hồi</div>
          </Link>
        )}
        {vt.has("QUAN_TRI_TRUONG") && (
          <Link href="/quan-tri/tai-khoan" className="the block hover:border-doan">
            <div className="font-semibold">Tài khoản và vai trò</div>
            <div className="text-sm text-slate-500">Tạo, phân quyền, đặt lại mật khẩu</div>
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
