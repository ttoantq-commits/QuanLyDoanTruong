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
    expect(k.nhanXetChung).toMatch(/đối với 02\/03 lớp\. Điểm trung bình của các lớp được chấm đạt 94,25 điểm\./);
    expect(k.nhanXetChung).toMatch(/\nDẫn đầu phong trào thi đua tuần này là lớp 10A1 với 98,5 điểm\. Lớp 10A2 xếp thứ hai với 90 điểm\./);
    expect(k.uuDiem).toMatch(/^Các lớp 10A1 và 10A2 có kết quả thi đua nổi bật, đạt từ 90 đến 98,5 điểm\./);
    expect(k.uuDiem).toMatch(/\nLớp 10A1 có 03 điểm 10 \(Nguyễn Văn An – 02 lần, Lê Thị Bình\)\./);
    expect(k.hanChe).toMatch(/^Bên cạnh những kết quả đạt được, một số lớp vẫn còn vi phạm nền nếp\. Cụ thể:\nLớp 10A2 có 01 trường hợp đi học muộn \(Trần Cường\)\./);
    expect(k.uuDiem).not.toMatch(/Lớp sạch đẹp/);
    expect(k.chuThich).toBe("");
    expect(k.hanChe).toMatch(/Đáng chú ý, vẫn còn 01\/03 lớp chưa có điểm thi đua trong tuần/);
  });
  it("tuần chưa có điểm, ghi nhận: báo rõ, không liệt kê từng lớp", () => {
    const k = tuDienBaoCao(bc({ dong: [dong("10A1", null, null), dong("10A2", null, null)] }));
    expect(k.hanChe).toMatch(/chưa được chấm điểm, chưa có ghi nhận/);
    expect(k.hanChe).not.toMatch(/Tự điền|bấm/);
    expect(k.hanChe).not.toMatch(/10A1/);
  });
  it("không lặp dòng máy viết cũ (kể cả khi số chú thích đã đổi hoặc bản cũ không còn lưu)", () => {
    const cu = "- Còn 21 lớp chưa có điểm: 10A1, 10A2.\n- Lớp 10A1: 03 điểm 10⁴.\n- Đoàn trường tổ chức tốt chào cờ.";
    const k = tuDienBaoCao(bc({ hanChe: cu, uuDiem: cu }), null);
    expect(k.hanChe.match(/lớp chưa có điểm/g)).toHaveLength(1);
    expect(k.uuDiem).not.toMatch(/10⁴/);
    expect(k.uuDiem.split("\n").at(-1)).toBe("- Đoàn trường tổ chức tốt chào cờ.");
  });
  it("giữ dòng Đoàn tự nhập, thay phần máy viết lần trước", () => {
    const lan1 = tuDienBaoCao(bc());
    const sua = bc({ uuDiem: `${lan1.uuDiem}\n- Đoàn trường tổ chức tốt buổi chào cờ.`, nhanXetChung: lan1.nhanXetChung, hanChe: lan1.hanChe });
    const lan2 = tuDienBaoCao(sua, lan1);
    expect(lan2.uuDiem.split("\n").at(-1)).toBe("- Đoàn trường tổ chức tốt buổi chào cờ.");
    expect(lan2.uuDiem.match(/Lớp 10A1 có/g)).toHaveLength(1);
    expect(lan2.nhanXetChung).toBe(lan1.nhanXetChung);
  });
});

describe("Đồng bộ chú thích", () => {
  it("xóa hết chú thích thì bỏ hết dấu; xóa một dòng thì bỏ dấu đó và đánh số lại", async () => {
    const { dongBoChuThich } = await import("@/lib/services/bao-cao-tu-dien");
    const v = { noiDung: "Có 03 điểm 10¹.", uuDiem: "- 02 việc tốt²", hanChe: "- 01 đi muộn³", chuThich: "¹ A\n² B\n³ C" };
    expect(dongBoChuThich({ ...v, chuThich: "" })).toEqual({ noiDung: "Có 03 điểm 10.", uuDiem: "- 02 việc tốt", hanChe: "- 01 đi muộn", chuThich: "" });
    // Đánh số theo thứ tự xuất hiện từ trên xuống, không theo thứ tự cũ
    expect(dongBoChuThich({ noiDung: "Có X⁴.", uuDiem: "- Y¹, Z²", hanChe: "- W³", chuThich: "¹ A\n² B\n³ C\n⁴ D" }))
      .toEqual({ noiDung: "Có X¹.", uuDiem: "- Y², Z³", hanChe: "- W⁴", chuThich: "¹ D\n² A\n³ B\n⁴ C" });
    expect(dongBoChuThich({ ...v, chuThich: "¹ A\n³ C" })).toEqual({ noiDung: "Có 03 điểm 10¹.", uuDiem: "- 02 việc tốt", hanChe: "- 01 đi muộn²", chuThich: "¹ A\n² C" });
  });
});

describe("Tự điền báo cáo tổng hợp kỳ", () => {
  it("thống kê theo chi đoàn, chỉ nêu tên học sinh nổi bật ở chú thích", async () => {
    const { tuDienBaoCaoKy } = await import("@/lib/services/bao-cao-tu-dien");
    const d = (tenLop: string, diem: string | null, hang: number | null, muc: Partial<Record<"viecTot" | "viPham" | "hocTapTot" | "hocTapKem", Record<string, number>>>) => {
      const m = { viecTot: {}, viPham: {}, hocTapTot: {}, hocTapKem: {}, ...muc };
      const tong = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
      return { lopId: tenLop, tenLop, soTuan: 10, diem, hang, viecTot: tong(m.viecTot), viPham: tong(m.viPham), hocTapTot: tong(m.hocTapTot), hocTapKem: tong(m.hocTapKem), diemCong: 0, diemTru: 0, diemNenNep: 0, diemHocTap: 0, muc: m, thuHang: { hang1: hang === 1 ? 6 : 0, top3: 8, cuoi: hang === 2 ? 5 : 0, cuoi3: 0, hangCao: 1, hangThap: 4 } };
    };
    const k = tuDienBaoCaoKy({
      loai: "HK1", id: null, tieuDe: "Học kỳ 1", soTuan: 10, daGui: null, nguoiGui: null, chuaGui: false, laQuanTri: true, lopGvcn: [],
      dong: [d("10A1", "95", 1, { hocTapTot: { "Điểm 10": 5 } }), d("10A2", "90", 2, { viPham: { "Đi học muộn": 4 } })],
      viPham: [], tot: [],
      hsNoiBat: [{ hoTen: "Nguyễn Văn An", lopId: "10A1", tenLop: "10A1", soLan: 3, tongDiem: 6, chiTiet: "Điểm 10 ×3" }],
      nhanXet: { noiDung: "", uuDiem: "", hanChe: "", chuThich: "" }, dienBien: [],
      hsNoiBatMuc: [{ noiDung: "Điểm 10", hoTen: "Nguyễn Văn An", tenLop: "10A1" }, { noiDung: "Nhặt được của rơi", hoTen: "Lê Bình", tenLop: "10A2" }, { noiDung: "Điểm 10", hoTen: "Nguyễn Văn An", tenLop: "10A1" }],
      chamThieu: [{ tuan: "Tuần 17", soTuan: 17, lopCham: "10A1", lopBiCham: "10A3" }, { tuan: "Tuần 15", soTuan: 15, lopCham: "11B3", lopBiCham: "10A4" }],
    });
    expect(k.nhanXetChung).toMatch(/có 02\/02 lớp được ghi nhận kết quả, tổng điểm bình quân mỗi lớp đạt 92,5 điểm\.\nDẫn đầu phong trào thi đua học kỳ 1 là lớp 10A1 với 95 điểm\. Lớp 10A2 xếp thứ hai với 90 điểm\.$/);
    expect(k.uuDiem).toMatch(/Toàn trường có 05 điểm 10\./);
    expect(k.hanChe).toMatch(/- Nền nếp: 04 trường hợp học sinh đi học muộn \(nhiều nhất: 10A2 – 04 trường hợp\)\./);
    expect(k.hanChe).toMatch(/Đội cờ đỏ các lớp 10A1 và 11B3 chưa hoàn thành nhiệm vụ được phân công, chưa thực hiện chấm điểm đầy đủ cho các lớp trong tuần 15 và 17 theo quy định/);
    expect(k.uuDiem).toMatch(/01 học sinh có thành tích tiêu biểu¹/);
    expect(k.uuDiem).not.toMatch(/Nguyễn Văn An/);
    expect(k.chuThich).toBe("¹ Điểm 10: Nguyễn Văn An (10A1); nhặt được của rơi: Lê Bình (10A2).");
  });

  it("3 tập thể dẫn đầu và 3 tập thể xếp cuối, không trùng nhau", async () => {
    const { topVaCuoi } = await import("@/lib/services/thu-hang");
    const l = (tenLop: string, hang: number) => ({ tenLop, diem: String(100 - hang), hang });
    const r = topVaCuoi([l("A", 1), l("B", 2), l("C", 2), l("D", 3), l("E", 4), l("F", 5), l("G", 6), l("H", 7)]);
    expect(r.top.map((x) => x.tenLop)).toEqual(["A", "B", "C"]);
    expect(r.cuoi.map((x) => x.tenLop)).toEqual(["F", "G", "H"]);
    const nho = topVaCuoi([l("A", 1), l("B", 2), l("C", 3), l("D", 4)]);
    expect(nho.cuoi.map((x) => x.tenLop)).toEqual(["D"]);
  });

  it("thống kê thứ hạng từng tuần: hạng 1, top 3, cuối, 3 vị trí cuối", async () => {
    const { thongKeThuHang } = await import("@/lib/services/bao-cao-ky");
    const tuan = (t: string, ds: number[]) => ds.map((diem, i) => ({ tuan: t, lop: `L${i + 1}`, diem }));
    const r = thongKeThuHang([...tuan("1", [10, 9, 8, 7, 6]), ...tuan("2", [10, 10, 8, 7, 5]), ...tuan("3", [9, 9])]);
    expect(r.lop.get("L1")).toMatchObject({ hang1: 3, top3: 3, cuoi: 0, cuoi3: 0, hangCao: 1, hangThap: 1 });
    expect(r.lop.get("L2")).toMatchObject({ hang1: 2, cuoi: 0 }); // tuần 3 bằng điểm: cùng hạng 1, không tính cuối
    expect(r.lop.get("L5")).toMatchObject({ cuoi: 2, cuoi3: 2, top3: 0 });
    expect(r.lop.get("L3")).toMatchObject({ top3: 2, cuoi3: 2 }); // 5 lớp: hạng 3 vừa top 3 vừa trong 3 vị trí cuối
    expect(r.tuan.get("1")).toEqual({ tb: 8, cao: 10, thap: 6, soLop: 5 });
  });
});

describe("Địa danh xã/phường", () => {
  it("báo cáo dùng tên xã/phường, cấp trên mặc định Đoàn xã/phường", async () => {
    const { diaDanhBaoCao, capTrenMacDinh } = await import("@/lib/services/thong-tin-truong");
    expect(diaDanhBaoCao("Xã Minh Quang", "Tuyên Quang")).toBe("Minh Quang");
    expect(diaDanhBaoCao("", "Tuyên Quang")).toBe("Tuyên Quang");
    expect(capTrenMacDinh("Xã Minh Quang")).toBe("Đoàn xã Minh Quang");
    expect(capTrenMacDinh("Phường Hà Giang 1")).toBe("Đoàn phường Hà Giang 1");
    expect(capTrenMacDinh("Lâm Bình")).toBe("Đoàn xã Lâm Bình");
  });
});
