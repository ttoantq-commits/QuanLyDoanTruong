import { describe, expect, it } from "vitest";
import { tuDienBaoCao } from "@/lib/services/bao-cao-tu-dien";
import type { BaoCaoTuan, DongBaoCao } from "@/lib/services/bao-cao";

const dong = (tenLop: string, diem: string | null, hang: number | null, tk: Partial<DongBaoCao["thongKe"]> = {}, uu: string | null = null): DongBaoCao => ({
  lopId: tenLop, tenLop, tinhTrang: diem ? "CO_DIEM" : null, diem, hang, uuDiem: uu, hanChe: null, lyDoKhongCham: null, xemChiTiet: true,
  thongKe: { viecTot: [], viPham: [], hocTapTot: [], hocTapKem: [], ...tk }, phanHoi: [],
});
const bc = (o: Partial<BaoCaoTuan> = {}): BaoCaoTuan => ({
  tuan: { id: "1", ten: "Tuần 15", tuNgay: "2026-12-07", denNgay: "2026-12-13", trangThai: "MO" },
  nhanXetChung: "", uuDiem: "", hanChe: "", chuThich: "", laQuanTri: true, lopGvcn: [], daGui: null, nguoiGui: null, gopY: [], keHoach: null, chuaGui: false,
  dong: [
    dong("10A1", "98.5", 1, { hocTapTot: [
      { hoTen: "Nguyễn Văn An", noiDung: "Điểm 10", soLan: 2, diem: 4 },
      { hoTen: "Lê Thị Bình", noiDung: "Điểm 10", soLan: 1, diem: 2 },
    ] }, "Lớp sạch đẹp"),
    dong("10A2", "90", 2, { viPham: [{ hoTen: "Trần Cường", noiDung: "Đi học muộn", soLan: 1, diem: -2 }] }),
    dong("11A1", null, null),
  ],
  ...o,
});

describe("Tự điền báo cáo tuần", () => {
  it("đếm điểm 10 kèm chú thích họ tên – lớp, nêu lớp dẫn đầu, vi phạm, lớp chưa chấm", () => {
    const k = tuDienBaoCao(bc());
    expect(k.nhanXetChung).toMatch(/2\/3 lớp/);
    expect(k.nhanXetChung).toMatch(/Dẫn đầu là lớp 10A1 \(98,5 điểm\)/);
    expect(k.uuDiem).toMatch(/03 điểm 10¹/);
    expect(k.hanChe).toMatch(/01 đi học muộn²/);
    expect(k.uuDiem).toMatch(/10A1: Lớp sạch đẹp/);
    expect(k.chuThich).toBe("¹ Điểm 10: Nguyễn Văn An – 10A1 (02 lần); Lê Thị Bình – 10A1.\n² Đi học muộn: Trần Cường – 10A2.");
    expect(k.hanChe).toMatch(/chưa có điểm: 11A1/);
  });
  it("giữ dòng Đoàn tự nhập, thay phần máy viết lần trước", () => {
    const lan1 = tuDienBaoCao(bc());
    const sua = bc({ uuDiem: `${lan1.uuDiem}\n- Đoàn trường tổ chức tốt buổi chào cờ.`, nhanXetChung: lan1.nhanXetChung, hanChe: lan1.hanChe });
    const lan2 = tuDienBaoCao(sua, lan1);
    expect(lan2.uuDiem.split("\n").at(-1)).toBe("- Đoàn trường tổ chức tốt buổi chào cờ.");
    expect(lan2.uuDiem.match(/Các lớp tiêu biểu/g)).toHaveLength(1);
    expect(lan2.nhanXetChung).toBe(lan1.nhanXetChung);
  });
});

describe("Đồng bộ chú thích", () => {
  it("xóa hết chú thích thì bỏ hết dấu; xóa một dòng thì bỏ dấu đó và đánh số lại", async () => {
    const { dongBoChuThich } = await import("@/lib/services/bao-cao-tu-dien");
    const v = { noiDung: "Có 03 điểm 10¹.", uuDiem: "- 02 việc tốt²", hanChe: "- 01 đi muộn³", chuThich: "¹ A\n² B\n³ C" };
    expect(dongBoChuThich({ ...v, chuThich: "" })).toEqual({ noiDung: "Có 03 điểm 10.", uuDiem: "- 02 việc tốt", hanChe: "- 01 đi muộn", chuThich: "" });
    expect(dongBoChuThich({ ...v, chuThich: "¹ A\n³ C" })).toEqual({ noiDung: "Có 03 điểm 10¹.", uuDiem: "- 02 việc tốt", hanChe: "- 01 đi muộn²", chuThich: "¹ A\n² C" });
  });
});
