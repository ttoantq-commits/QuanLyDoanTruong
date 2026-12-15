import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { dien, docDocx, doanMau, MAU_MAC_DINH } from "@/lib/services/mau-bao-cao";

async function taoDocx(dong: string[]): Promise<Uint8Array> {
  const zip = new JSZip();
  const p = dong.map((d) => `<w:p><w:r><w:t xml:space="preserve">${d.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</w:t></w:r></w:p>`).join("");
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="x"><w:body>${p}</w:body></w:document>`);
  return zip.generateAsync({ type: "uint8array" });
}

describe("mẫu báo cáo từ Word", () => {
  it("đọc .docx và đoán mẫu", async () => {
    const buf = await taoDocx([
      "BÁO CÁO THI ĐUA TUẦN 5",
      "I. Nhận xét chung",
      "Trong tuần 5 (từ 06/10/2026 đến 12/10/2026), các chi đoàn thực hiện tốt nề nếp. Đề nghị các chi đoàn tiếp tục phát huy.",
      "II. Nhận xét các hoạt động",
      "1. Ưu điểm",
      "- Chi đoàn 10A2 (xếp thứ nhất):",
      "+ Nề nếp: 05 việc tốt",
      "+ Học tập: 03 điểm 10",
      "2. Hạn chế",
      "- Chi đoàn 11B1 (xếp thứ 12):",
      "+ Nề nếp: 02 đi muộn",
      "III. Bảng xếp hạng",
      "- Ba chi đoàn dẫn đầu: 10A2 (111 điểm), 10A1 (110 điểm), 12C3 (109 điểm).",
    ]);
    const dong = await docDocx(buf);
    expect(dong[0]).toBe("BÁO CÁO THI ĐUA TUẦN 5");
    const { mau, tim } = doanMau(dong);
    expect(mau.moDau).toContain("{tuan}");
    expect(mau.moDau).toContain("{tu_ngay}");
    expect(mau.moDau).toContain("{den_ngay}");
    expect(mau.ketLuan).toBe("Đề nghị các chi đoàn tiếp tục phát huy.");
    expect(mau.dongLop).toBe("- Chi đoàn {lop} (xếp thứ {hang}):");
    expect(mau.nhanNenNepTot).toBe("+ Nề nếp:");
    expect(mau.nhanHocTapTot).toBe("+ Học tập:");
    expect(mau.nhanNenNep).toBe("+ Nề nếp:");
    expect(mau.dongDauBang).toBe("- Ba chi đoàn dẫn đầu: {ds}.");
    expect(tim).toContain("dongLop");
    expect(dien(mau.dongLop, { lop: "10A2", hang: "nhất" })).toBe("- Chi đoàn 10A2 (xếp thứ nhất):");
  });

  it("file hỏng báo lỗi, không có mẫu thì giữ mặc định", async () => {
    await expect(docDocx(new Uint8Array([1, 2, 3]))).rejects.toThrow(/docx/);
    expect(doanMau(["Không có gì"]).mau).toEqual(MAU_MAC_DINH);
  });
});
