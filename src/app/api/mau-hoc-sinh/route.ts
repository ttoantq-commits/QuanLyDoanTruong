import { taoFileMau } from "@/lib/services/excel-hoc-sinh";

export async function GET() {
  const b = await taoFileMau();
  return new Response(b, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="mau-danh-sach-hoc-sinh.xlsx"`,
    },
  });
}
