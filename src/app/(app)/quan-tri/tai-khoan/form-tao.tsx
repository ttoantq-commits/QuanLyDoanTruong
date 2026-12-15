"use client";
// Tạo tài khoản: chọn Học sinh (theo lớp) / Giáo viên trong danh sách → họ tên và tên đăng nhập tự điền (sửa được).
// "Người khác" = nhập tay họ tên + tên đăng nhập như trước.
import { useEffect, useRef, useState } from "react";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonNguoi, type LoaiChon, type NguoiDeChon } from "@/components/chon-nguoi";
import { goiYTenDangNhap } from "@/lib/dinh-dang";
import { hanhDongTaoTaiKhoanNguoi } from "@/app/actions/tai-khoan";
import { ChonVaiTro } from "./chon-vai-tro";

export function FormTaoTaiKhoan({ tienTo, giaoVien, hocSinh, lop, matKhauMacDinh }: {
  tienTo: string; giaoVien: NguoiDeChon[]; hocSinh: NguoiDeChon[]; lop: { id: string; ten: string }[]; matKhauMacDinh: string;
}) {
  const [loai, datLoai] = useState<LoaiChon>("HS");
  const [nguoi, datNguoi] = useState<NguoiDeChon | null>(null);
  const [ten, datTen] = useState("");
  const [daSua, datDaSua] = useState(false);
  const [lamMoi, datLamMoi] = useState(0);
  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = goc.current?.closest("form");
    if (!f) return;
    const xoa = () => { datNguoi(null); datTen(""); datDaSua(false); datLamMoi((x) => x + 1); };
    f.addEventListener("reset", xoa);
    return () => f.removeEventListener("reset", xoa);
  }, []);
  const doi = (l: LoaiChon, n: NguoiDeChon | null) => {
    datLoai(l); datNguoi(n); datDaSua(false);
    datTen(n?.cccd ?? "");
  };
  const daCo = nguoi?.tenDangNhap;
  const khac = loai === "KHAC";
  return (
    <FormHanhDong action={hanhDongTaoTaiKhoanNguoi} xoaSauKhiXong className="space-y-3">
      <div ref={goc} className="space-y-3">
        <ChonNguoi key={lamMoi} giaoVien={giaoVien} hocSinh={hocSinh} lop={lop} coKhac tenTruongLoai="loaiNguoi" onDoi={doi} />
        {daCo ? (
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-doan">{nguoi!.hoTen} đã có tài khoản <b>{daCo}</b>. Muốn thêm quyền thì dùng “Thao tác” ở danh sách bên dưới.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {khac && (
                <div>
                  <label className="nhan">Họ tên</label>
                  <input name="hoTen" className="o-nhap" required maxLength={100}
                    onChange={(e) => { if (!daSua) datTen(goiYTenDangNhap(tienTo, e.target.value).slice(tienTo.length + 1)); }} />
                </div>
              )}
              {(khac || nguoi) && (
                <div>
                  <label className="nhan">Tên đăng nhập {khac ? "" : "(mặc định = CCCD)"}</label>
                  <div className="flex items-center">
                    <span className="rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-2 py-2 text-slate-500">{tienTo}.</span>
                    <input name="tenDangNhap" className="o-nhap rounded-l-none" required={khac} pattern="[A-Za-z0-9._\-]{2,40}" autoCapitalize="none"
                      value={ten} onChange={(e) => { datTen(e.target.value); datDaSua(true); }} placeholder="nguyenvanan" title="Chữ không dấu, số, dấu chấm, gạch" />
                  </div>
                  {!khac && !daSua && <input type="hidden" name="tuSinh" value="1" />}
                </div>
              )}
            </div>
            {!khac && nguoi && (
              nguoi.cccd
                ? <p className="text-xs text-slate-500">Mật khẩu ban đầu: <b>{matKhauMacDinh}</b>, phải đổi khi đăng nhập lần đầu.</p>
                : <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{nguoi.hoTen} chưa có CCCD. Hãy nhập CCCD ở danh sách trước.</p>
            )}
            <div>
              <span className="nhan">Vai trò (chọn một hoặc nhiều, có thể để trống)</span>
              <ChonVaiTro lop={lop} nhieu lopMacDinh={nguoi?.lopId ?? undefined} />
            </div>
            <NutGui>Tạo tài khoản</NutGui>
          </>
        )}
      </div>
    </FormHanhDong>
  );
}
