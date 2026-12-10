// Gọi Google Sheets / Drive REST API bằng fetch (không thêm thư viện).
import { LoiGoogle } from "@/lib/google/oauth";

export const TEN_SHEET = "THEO_DOI_THI_DUA";
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE = "https://www.googleapis.com/drive/v3/files";

async function goi<T>(token: string, url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: init?.method ?? "GET",
      headers: { authorization: `Bearer ${token}`, ...(init?.body !== undefined ? { "content-type": "application/json" } : {}) },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new LoiGoogle("Không kết nối được tới Google (mạng).", "MANG");
  }
  if (r.ok) return (await r.json().catch(() => ({}))) as T;
  const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; status?: string } };
  const tin = j.error?.message ? `: ${j.error.message.slice(0, 200)}` : "";
  if (r.status === 401) throw new LoiGoogle("Quyền truy cập Google không còn hiệu lực. Cần kết nối lại.", "401", true);
  if (r.status === 404) throw new LoiGoogle("Không tìm thấy file Google Sheets (có thể đã bị xóa).", "404");
  if (r.status === 403) throw new LoiGoogle(`Google từ chối quyền ghi${tin}`, "403");
  if (r.status === 429) throw new LoiGoogle("Google đang giới hạn tần suất, sẽ thử lại.", "429");
  throw new LoiGoogle(`Google báo lỗi ${r.status}${tin}`, String(r.status));
}

export const coTheThuLai = (e: unknown) => e instanceof LoiGoogle && (e.ma === "MANG" || e.ma === "429" || /^5\d\d$/.test(e.ma));

export async function taoBangTinh(token: string, tieuDe: string): Promise<{ spreadsheetId: string; sheetId: number; duongDan: string }> {
  const r = await goi<{ spreadsheetId: string; spreadsheetUrl: string; sheets: { properties: { sheetId: number } }[] }>(token, SHEETS, {
    method: "POST",
    body: {
      properties: { title: tieuDe, locale: "en_US", timeZone: "Asia/Ho_Chi_Minh" },
      sheets: [{ properties: { title: TEN_SHEET, gridProperties: { rowCount: 200, columnCount: 60, frozenRowCount: 4, frozenColumnCount: 2 } } }],
    },
  });
  return { spreadsheetId: r.spreadsheetId, sheetId: r.sheets[0].properties.sheetId, duongDan: r.spreadsheetUrl };
}

/** Kiểm tra file còn và tìm sheet THEO_DOI_THI_DUA (tạo lại nếu bị xóa). Trả về sheetId và kích thước lưới. */
export async function moBangTinh(token: string, spreadsheetId: string): Promise<{ sheetId: number; soHang: number; soCot: number }> {
  const r = await goi<{ sheets: { properties: { sheetId: number; title: string; gridProperties: { rowCount: number; columnCount: number } } }[] }>(
    token, `${SHEETS}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties`);
  const s = r.sheets.find((x) => x.properties.title === TEN_SHEET);
  if (s) return { sheetId: s.properties.sheetId, soHang: s.properties.gridProperties.rowCount, soCot: s.properties.gridProperties.columnCount };
  const t = await goi<{ replies: { addSheet: { properties: { sheetId: number } } }[] }>(token, `${SHEETS}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
    method: "POST", body: { requests: [{ addSheet: { properties: { title: TEN_SHEET, index: 0, gridProperties: { rowCount: 200, columnCount: 60 } } } }] },
  });
  return { sheetId: t.replies[0].addSheet.properties.sheetId, soHang: 200, soCot: 60 };
}

export async function capNhat(token: string, spreadsheetId: string, requests: unknown[]) {
  if (!requests.length) return;
  await goi(token, `${SHEETS}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, { method: "POST", body: { requests } });
}

export async function xoaGiaTri(token: string, spreadsheetId: string, vung: string) {
  await goi(token, `${SHEETS}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(vung)}:clear`, { method: "POST", body: {} });
}

export async function ghiGiaTri(token: string, spreadsheetId: string, vung: string, values: (string | number)[][]) {
  await goi(token, `${SHEETS}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(vung)}?valueInputOption=USER_ENTERED`, {
    method: "PUT", body: { range: vung, majorDimension: "ROWS", values },
  });
}

export async function docGiaTri(token: string, spreadsheetId: string, vung: string): Promise<(string | number)[][]> {
  const r = await goi<{ values?: (string | number)[][] }>(token,
    `${SHEETS}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(vung)}?valueRenderOption=UNFORMATTED_VALUE`);
  return r.values ?? [];
}

/** Chia sẻ quyền Chỉnh sửa một file cho email khác (dùng khi đổi email Google). Không gửi thư thông báo. */
export async function chiaSe(token: string, fileId: string, email: string) {
  await goi(token, `${DRIVE}/${encodeURIComponent(fileId)}/permissions?sendNotificationEmail=false`, {
    method: "POST", body: { role: "writer", type: "user", emailAddress: email },
  });
}

/** Chỉ số cột (0 = A) → chữ cái cột. */
export function tenCot(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
