// Đọc tệp .env (nếu có) cho các script chạy ngoài Next.js.
import fs from "node:fs";
import path from "node:path";

export function napEnv(tep = ".env") {
  const p = path.resolve(process.cwd(), tep);
  if (!fs.existsSync(p)) return;
  for (const dong of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = dong.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
