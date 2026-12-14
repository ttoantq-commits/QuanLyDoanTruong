// Google giả lập trong bộ nhớ: OAuth token, Sheets (tạo, đọc, ghi, tính 2 dạng công thức tổng), Drive permissions, revoke.
type Bang = { id: string; chu: string; chiaSe: Set<string>; sheetId: number; hang: number; cot: number; o: Map<string, string | number>; daXoa?: boolean };

export function caiGoogleGia() {
  const g = {
    ma: new Map<string, { email: string; sub: string; scope: string; refresh: boolean }>(),
    refresh: new Map<string, string>(), // refresh token → email
    thuHoi: new Set<string>(),
    bang: new Map<string, Bang>(),
    loiTiep: [] as number[], // mã lỗi HTTP cho các lời gọi Sheets tiếp theo
    goi: [] as string[],
    dem: 0,
  };
  const that = globalThis.fetch;
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  const idToken = (email: string, sub: string) =>
    `x.${Buffer.from(JSON.stringify({ sub, email, email_verified: true, aud: process.env.GOOGLE_CLIENT_ID, iss: "https://accounts.google.com", exp: Date.now() / 1000 + 3600 })).toString("base64url")}.y`;
  const chuCua = (auth: string | null) => {
    const at = (auth ?? "").replace("Bearer ", "");
    return at.startsWith("at|") ? at.slice(3) : null;
  };
  const oKey = (r: number, c: number) => `${r}:${c}`;
  const cotSo = (s: string) => s.split("").reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const tinh = (b: Bang, v: string | number | undefined, r: number): string | number => {
    if (typeof v !== "string" || !v.startsWith("=")) return v ?? "";
    let m = v.match(/^=IF\(COUNTIFS\(\$([A-Z]+)\$4:\$([A-Z]+)\$4,"(HK\d)"/);
    if (m) {
      const [c0, c1, hk] = [cotSo(m[1]), cotSo(m[2]), m[3]];
      let co = false, tong = 0;
      for (let c = c0; c <= c1; c++) {
        const x = b.o.get(oKey(4, c)), d = b.o.get(oKey(r, c));
        if (x === hk && d !== undefined && d !== "") { co = true; tong += Number(d); }
      }
      return co ? Math.round(tong * 100) / 100 : "";
    }
    m = v.match(/^=IF\(AND\(([A-Z]+)\d+="",([A-Z]+)\d+=""\)/);
    if (m) {
      const a = tinh(b, b.o.get(oKey(r, cotSo(m[1]))), r), c = tinh(b, b.o.get(oKey(r, cotSo(m[2]))), r);
      return a === "" && c === "" ? "" : Math.round((Number(a || 0) + Number(c || 0)) * 100) / 100;
    }
    return "#ERROR";
  };
  const vung = (s: string) => {
    const m = decodeURIComponent(s).match(/^[^!]+(?:!([A-Z]+)(\d+):([A-Z]+)(\d+))?$/);
    if (!m || !m[1]) return null;
    return { c0: cotSo(m[1]), r0: Number(m[2]), c1: cotSo(m[3]), r1: Number(m[4]) };
  };

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const auth = (init?.headers as Record<string, string> | undefined)?.authorization ?? null;
    g.goi.push(`${method} ${url.host}${url.pathname}`);
    if (url.host === "oauth2.googleapis.com" && url.pathname === "/token") {
      const p = new URLSearchParams(String(init?.body));
      if (p.get("grant_type") === "authorization_code") {
        const m = g.ma.get(p.get("code")!);
        if (!m) return json({ error: "invalid_grant" }, 400);
        g.ma.delete(p.get("code")!);
        const rt = m.refresh ? `rt|${m.email}|${++g.dem}` : undefined;
        if (rt) g.refresh.set(rt, m.email);
        return json({ access_token: `at|${m.email}`, id_token: idToken(m.email, m.sub), refresh_token: rt, scope: m.scope });
      }
      const rt = p.get("refresh_token")!;
      if (!g.refresh.has(rt) || g.thuHoi.has(rt)) return json({ error: "invalid_grant" }, 400);
      return json({ access_token: `at|${g.refresh.get(rt)}`, expires_in: 3600 });
    }
    if (url.host === "oauth2.googleapis.com" && url.pathname === "/revoke") {
      g.thuHoi.add(new URLSearchParams(String(init?.body)).get("token")!);
      return json({});
    }
    const chu = chuCua(auth);
    if (!chu || [...g.thuHoi].some((t) => g.refresh.get(t) === chu && ![...g.refresh].some(([k, e]) => e === chu && !g.thuHoi.has(k)))) return json({ error: { message: "unauthenticated" } }, 401);
    const loi = g.loiTiep.shift();
    if (loi) return json({ error: { message: "giả lập lỗi" } }, loi);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.host === "www.googleapis.com") { // Drive permissions
      const id = decodeURIComponent(url.pathname.split("/")[4]);
      const b = g.bang.get(id);
      if (!b || b.daXoa || (b.chu !== chu && !b.chiaSe.has(chu))) return json({ error: { message: "not found" } }, 404);
      b.chiaSe.add(body.emailAddress);
      return json({ id: "perm" });
    }
    // Sheets
    const duong = url.pathname.replace("/v4/spreadsheets", "");
    if (duong === "" && method === "POST") {
      const id = `ss${++g.dem}`;
      g.bang.set(id, { id, chu, chiaSe: new Set(), sheetId: 100 + g.dem, hang: 200, cot: 60, o: new Map() });
      return json({ spreadsheetId: id, spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${id}/edit`, sheets: [{ properties: { sheetId: 100 + g.dem } }] });
    }
    const m = duong.match(/^\/([^/:]+)(?::batchUpdate|\/values\/([^:?]+)(?::clear)?)?$/);
    const b = m && g.bang.get(decodeURIComponent(m[1]));
    if (!b || b.daXoa || (b.chu !== chu && !b.chiaSe.has(chu))) return json({ error: { message: "not found" } }, 404);
    if (duong.endsWith(":batchUpdate")) {
      for (const r of body.requests) {
        if (r.updateSheetProperties) { b.hang = r.updateSheetProperties.properties.gridProperties.rowCount; b.cot = r.updateSheetProperties.properties.gridProperties.columnCount; }
        // Như Google thật: không gộp ô vắt qua ranh giới cột cố định (2 cột)
        if (r.mergeCells && r.mergeCells.range.startColumnIndex < 2 && r.mergeCells.range.endColumnIndex > 2)
          return json({ error: { message: "Invalid requests[].mergeCells: You can't merge frozen and non-frozen columns." } }, 400);
      }
      return json({ replies: [] });
    }
    if (duong.endsWith(":clear")) { b.o.clear(); return json({}); }
    if (m![2]) {
      const v = vung(m![2])!;
      if (method === "PUT") {
        (body.values as (string | number)[][]).forEach((row, i) => row.forEach((x, j) => { if (x !== "") b.o.set(oKey(v.r0 + i, v.c0 + j), x); }));
        return json({});
      }
      const rows: (string | number)[][] = [];
      for (let r = v.r0; r <= v.r1; r++) {
        const row: (string | number)[] = [];
        for (let c = v.c0; c <= v.c1; c++) row.push(tinh(b, b.o.get(oKey(r, c)), r));
        while (row.length && row[row.length - 1] === "") row.pop();
        rows.push(row);
      }
      while (rows.length && !rows[rows.length - 1].length) rows.pop();
      return json({ values: rows });
    }
    return json({ sheets: [{ properties: { sheetId: b.sheetId, title: "THEO_DOI_THI_DUA", gridProperties: { rowCount: b.hang, columnCount: b.cot } } }] });
  }) as typeof fetch;

  return {
    g,
    /** Giả lập người dùng đăng nhập Google và đồng ý: trả về mã ủy quyền. */
    dongY(email: string, v?: { scope?: string; refresh?: boolean; sub?: string }) {
      const code = `code${++g.dem}`;
      g.ma.set(code, { email, sub: v?.sub ?? `sub-${email}`, scope: v?.scope ?? "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/drive.file", refresh: v?.refresh ?? true });
      return code;
    },
    /** Đọc một bảng như người dùng thấy (đã tính công thức). */
    xem(id: string) {
      const b = g.bang.get(id)!;
      const rows: (string | number)[][] = [];
      const maxR = Math.max(0, ...[...b.o.keys()].map((k) => Number(k.split(":")[0])));
      const maxC = Math.max(0, ...[...b.o.keys()].map((k) => Number(k.split(":")[1])));
      for (let r = 1; r <= maxR; r++) { const row = []; for (let c = 0; c <= maxC; c++) row.push(tinh(b, b.o.get(oKey(r, c)), r)); rows.push(row); }
      return rows;
    },
    go() { globalThis.fetch = that; },
  };
}
