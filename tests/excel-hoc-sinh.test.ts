import { afterAll, beforeAll, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { dongPool } from "@/lib/db";
import * as dk from "@/lib/services/dang-ky";
import { docPhien, type PhienTruong } from "@/lib/services/xac-thuc";
import { docExcelHocSinh, nhapExcelHocSinh, taoFileMau } from "@/lib/services/excel-hoc-sinh";
import { danhSachHocSinh } from "@/lib/services/hoc-sinh";
import { danhSachLop, taoNhieuLop } from "@/lib/services/nam-hoc";
import { ten } from "./tien-ich";

let p: PhienTruong;
beforeAll(async () => {
  const ma = ten("XL").toUpperCase().slice(0, 20);
  const r = await dk.dangKyTruong({ hoTen: "A", email: `${ma.toLowerCase()}@vidu.vn`, matKhau: "MatKhau12345", maTruong: ma, tenTruong: "T", tenDonVi: "Đ", capTren: "", diaDanh: "" });
  p = (await docPhien(r.token)) as PhienTruong;
  await taoNhieuLop(p, "10A1");
});
afterAll(async () => { await dongPool(); });

async function file(rows: unknown[][], tieuDe: unknown[] = ["STT", "Họ và tên", "Lớp", "Ngày sinh", "Giới tính", "CCCD", "Địa chỉ", "Đoàn viên", "Chỗ ở", "Ghi chú"], truoc: unknown[][] = []) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("S");
  for (const r of truoc) ws.addRow(r);
  ws.addRow(tieuDe);
  for (const r of rows) ws.addRow(r);
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

describe("Nhập học sinh từ Excel", () => {
  it("file mẫu đọc lại được, không lỗi", async () => {
    const { dong, loi } = await docExcelHocSinh(await taoFileMau());
    expect(loi).toEqual([]);
    expect(dong[0]).toMatchObject({ hoTen: "Nguyễn Văn An", lop: "10A1", ngaySinh: "2010-03-15", gioiTinh: "Nam", cccd: "008210001234", doanVien: true, choO: "Ở nhà" });
  });

  it("đọc đủ kiểu dữ liệu: ô ngày thật, CCCD dạng số mất số 0, tiêu đề lệch dòng và đổi thứ tự cột", async () => {
    const buf = await file(
      [["Lê Chi", "10a2", new Date(Date.UTC(2010, 0, 5)), 8210001234, "nữ", "Có", 3]],
      ["Họ và tên", "Lớp", "Ngày sinh", "CCCD", "Giới tính", "Đoàn viên", "STT"],
      [["DANH SÁCH HỌC SINH"], []],
    );
    const { dong, loi } = await docExcelHocSinh(buf);
    expect(loi).toEqual([]);
    expect(dong).toEqual([expect.objectContaining({ hoTen: "Lê Chi", lop: "10A2", ngaySinh: "2010-01-05", cccd: "008210001234", gioiTinh: "Nữ", doanVien: true, stt: 3 })]);
  });

  it("báo lỗi theo dòng và không ghi gì; sửa xong thì nhập, tự tạo lớp, nhập lại thì cập nhật", async () => {
    const xau = await file([
      [1, "Nguyễn An", "10A1", "31/02/2010", "Nam"],
      [2, "", "10A1"],
      [3, "Trần Bình", "11B1", "01/01/2010", "X", "123"],
    ]);
    await expect(nhapExcelHocSinh(p, xau)).rejects.toThrow(/Dòng 2 .*ngày sinh[\s\S]*Dòng 3 .*thiếu họ tên[\s\S]*Dòng 4 .*giới tính.*CCCD/);
    expect(await danhSachHocSinh(p, (await danhSachLop(p))[0].id)).toEqual([]);

    const tot = await file([
      [1, "Nguyễn An", "10A1", "28/02/2010", "Nam", "001210000001", "Xã A", "x", "Nội trú"],
      [2, "Trần Bình", "11B1", "01/01/2010", "Nữ", "001310000002", "", "", "", "Lớp trưởng"],
    ]);
    expect(await nhapExcelHocSinh(p, tot)).toEqual({ them: 2, capNhat: 0, lopMoi: ["11B1"] });
    const lop = await danhSachLop(p);
    expect(lop.map((l) => [l.ten, l.khoi])).toEqual([["10A1", 10], ["11B1", 11]]);
    const an = (await danhSachHocSinh(p, lop[0].id))[0];
    expect(an).toMatchObject({ hoTen: "Nguyễn An", ngaySinh: "2010-02-28", gioiTinh: "Nam", cccd: "001210000001", diaChi: "Xã A", doanVien: true, choO: "Nội trú" });

    const lai = await file([[1, "Nguyễn An", "10A1", "28/02/2010", "Nam", "001210000001", "Xã B", "", "Ở nhà"]]);
    expect(await nhapExcelHocSinh(p, lai)).toEqual({ them: 0, capNhat: 1, lopMoi: [] });
    expect((await danhSachHocSinh(p, lop[0].id))[0]).toMatchObject({ diaChi: "Xã B", doanVien: null, choO: "Ở nhà" });
  });

  it("file không phải Excel / thiếu tiêu đề", async () => {
    await expect(nhapExcelHocSinh(p, new TextEncoder().encode("abc").buffer as ArrayBuffer)).rejects.toThrow(/xlsx/);
    await expect(nhapExcelHocSinh(p, await file([["x"]], ["Tên"]))).rejects.toThrow(/tiêu đề/);
  });
});
