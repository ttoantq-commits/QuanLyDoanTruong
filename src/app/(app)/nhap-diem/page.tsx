import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { bangNhapDiem, danhSachTuanNhap, tuanMacDinh } from "@/lib/services/cham-diem";
import { FormNhapDiem } from "@/components/form-nhap-diem";
import { FormGhiNhan } from "@/components/form-ghi-nhan";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTuan } from "@/components/chon-tuan";
import { ChonCheDoNhap } from "@/components/chon-che-do-nhap";
import { KhoiChotTuan } from "@/components/khoi-chot-tuan";
import { trangThaiChot } from "@/lib/services/chot-tuan";
import { hdHuyGhiNhan, hdXoaDiem } from "@/app/actions/cham-diem";
import { diemVN, gioVN, homNayVN, ngayThuVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Nhập điểm tuần" };

export default async function TrangNhapDiem({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem điểm tuần.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuanNhap(p);
  if (ds.length === 0) return <p className="the text-sm">Chưa có tuần nào. Phụ trách thi đua tạo tuần ở <Link className="text-doan" href="/cau-hinh/tuan">Tuần & đợt</Link>.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const b = await bangNhapDiem(p, chon.id);
  const daNhap = b.dong.filter((d) => d.diem).length;
  const theoTc = b.cheDoCham === "THEO_TIEU_CHI";
  const homNay = homNayVN();
  const chot = coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG") ? await trangThaiChot(p, chon.id) : null;
  return (
    <div className="space-y-3">
      <div className="the space-y-3">
        <h1 className="text-lg font-bold">Nhập điểm tuần</h1>
        <div className="flex flex-wrap gap-3">
          {coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG") && <ChonCheDoNhap cheDo="THUONG" tuanId={chon.id} />}
          <div className="min-w-0 flex-1"><span className="nhan">Tuần</span><ChonTuan ds={ds} chon={chon.id} /></div>
        </div>
        <p className="text-sm text-slate-600">
          Đã nhập {daNhap}/{b.dong.length} lớp · {b.cheDoCham === "THEO_TIEU_CHI" ? "chấm theo tiêu chí" : "nhập tổng điểm"}
          {(b.nguong.toiThieu || b.nguong.toiDa) && <> · ngưỡng {b.nguong.toiThieu ? diemVN(b.nguong.toiThieu) : "…"}–{b.nguong.toiDa ? diemVN(b.nguong.toiDa) : "…"}</>}
          {b.tuan.trangThai === "DA_CHOT" && <span className="huy-hieu ml-2 bg-slate-800 text-white">Đã chốt</span>}
        </p>
        {chot && b.dong.length > 0 && <KhoiChotTuan tuanId={chon.id} tenTuan={b.tuan.ten} tt={chot} soChua={b.dong.length - daNhap} />}
        {b.dong.length === 0 && (
          <p className="text-sm text-amber-700">
            {coVaiTro(p, "CO_DO") && !b.nhapMoiLop ? "Tuần này bạn chưa được phân công chấm lớp nào." : "Chưa có lớp. "}
            {b.nhapMoiLop && <Link className="text-doan" href={`/phan-cong?tuan=${chon.id}`}>Xem phân công</Link>}
          </p>
        )}
      </div>
      <ul className="space-y-3">
        {b.dong.map((d) => (
          <li key={d.lopId} className="the p-0">
            <details>
              <summary className="flex cursor-pointer items-center gap-3 px-4 py-3">
                <span className="w-16 font-bold">{d.tenLop}</span>
                <span className="flex-1 text-xs text-slate-500">{d.lopCham.length ? `Lớp chấm: ${d.lopCham.join(", ")}` : "Chưa phân công"}</span>
                {!d.diem ? <span className="huy-hieu bg-slate-100 text-slate-500">Chưa nhập</span>
                  : d.diem.tinhTrang === "KHONG_CHAM" ? <span className="huy-hieu bg-amber-100 text-amber-800">Không chấm</span>
                  : <span className={`huy-hieu text-sm ${d.diem.ngoaiNguong ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-800"}`}>{diemVN(d.diem.diem!)}</span>}
              </summary>
              <div className="space-y-3 border-t border-slate-100 px-4 py-3">
                {d.diem && (
                  <p className="text-xs text-slate-500">
                    Nhập bởi {d.diem.nguoiNhap} lúc {gioVN(d.diem.nhapLuc)}
                    {d.diem.ngoaiNguong && " · đã xác nhận ngoài ngưỡng"}
                    {d.diem.lyDo && <> · Lý do: {d.diem.lyDo}</>}
                  </p>
                )}
                {theoTc && (() => {
                  const gn = b.ghiNhan.filter((g) => g.lopId === d.lopId);
                  return (
                    <div className="space-y-3">
                      <div className="text-sm font-semibold">Ghi nhận trong tuần ({gn.length})</div>
                      {gn.length > 0 && (
                        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                          {gn.map((g) => (
                            <li key={g.id} className="flex items-start gap-3 px-3 py-2 text-sm">
                              <span className={`w-12 shrink-0 font-semibold ${Number(g.diem) < 0 ? "text-red-700" : "text-green-700"}`}>{Number(g.diem) > 0 ? "+" : ""}{diemVN(g.diem)}</span>
                              <span className="flex-1">
                                <b>{g.tenHocSinh ?? "Cả lớp"}</b> · {g.tenTieuChi}
                                {g.gapDoi && <span className="huy-hieu ml-1 bg-red-600 text-white" title="Học sinh là cờ đỏ: lỗi bị trừ gấp đôi">Cờ đỏ ×2</span>}
                                <span className="block text-xs text-slate-500">{ngayThuVN(g.ngay)} · {g.nguoiGhi}{g.ghiChu && ` · ${g.ghiChu}`}</span>
                              </span>
                              {d.duocNhap && (
                                <FormHanhDong action={hdHuyGhiNhan} xacNhan={`Hủy ghi nhận "${g.tenTieuChi}" của ${g.tenHocSinh ?? "cả lớp"}?`}>
                                  <input type="hidden" name="id" value={g.id} />
                                  <NutGui className="nut-phu nut-nho">Hủy</NutGui>
                                </FormHanhDong>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                      {d.duocNhap && d.diem?.tinhTrang !== "KHONG_CHAM" && (
                        <FormGhiNhan tuanId={chon.id} lopId={d.lopId} hocSinh={b.hocSinh[d.lopId] ?? []} tieuChi={b.tieuChi}
                          tuNgay={b.tuan.tuNgay} denNgay={b.tuan.denNgay} homNay={homNay} />
                      )}
                    </div>
                  );
                })()}
                {d.duocNhap ? (
                  <>
                    <FormNhapDiem tuanId={chon.id} dong={d} cheDoCham={b.cheDoCham} diemGoc={b.diemGoc} />
                    {d.diem && (
                      <FormHanhDong action={hdXoaDiem} xacNhan={`Xóa điểm của lớp ${d.tenLop}? Lớp sẽ trở về "chưa nhập".`}>
                        <input type="hidden" name="tuanId" value={chon.id} /><input type="hidden" name="lopId" value={d.lopId} />
                        <NutGui className="nut-nguy nut-nho">Xóa điểm</NutGui>
                      </FormHanhDong>
                    )}
                  </>
                ) : d.diem ? (
                  <div className="text-sm">
                    {d.diem.uuDiem && <div><b>Ưu điểm:</b> {d.diem.uuDiem}</div>}
                    {d.diem.hanChe && <div><b>Hạn chế:</b> {d.diem.hanChe}</div>}
                  </div>
                ) : <p className="text-sm text-slate-400">Chưa có điểm.</p>}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
