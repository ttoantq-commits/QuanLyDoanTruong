// Chuông thông báo: tính từ dữ liệu sẵn có (tin nhắn, góp ý, phản hồi, điểm cờ đỏ, báo cáo được gửi, kế hoạch tuần).
// Mỗi người chỉ nhận sự kiện liên quan đến mình và do người khác tạo; "chưa đọc" = mới hơn lần mở chuông gần nhất.
import { giaoDich } from "@/lib/db";
import { coVaiTro, nguCanh } from "@/lib/services/phan-quyen";
import type { PhienTruong } from "@/lib/services/xac-thuc";

export type ThongBao = { khoa: string; loai: string; noiDung: string; href: string; luc: string; moi: boolean };
const SO_NGAY = 14;
const TOI_DA = 30;
const rutGon = (s: string, n = 80) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export async function thongBao(p: PhienTruong): Promise<{ chuaDoc: number; ds: ThongBao[] }> {
  const qt = coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG");
  const coDo = coVaiTro(p, "CO_DO");
  const gv = coVaiTro(p, "GVCN", "BGH");
  const toi = p.nguoiDung.id;
  return giaoDich(nguCanh(p), async (c) => {
    const doc = (await c.query(`SELECT xem_luc, xoa_luc FROM thong_bao_doc WHERE nguoi_dung_id = $1`, [toi])).rows[0];
    const xem = doc?.xem_luc as Date | undefined;
    const daXoa = doc?.xoa_luc as Date | null | undefined;
    const an = new Set((await c.query(`SELECT khoa FROM thong_bao_an WHERE nguoi_dung_id = $1`, [toi])).rows.map((r) => String(r.khoa)));
    const tu = `now() - interval '${SO_NGAY} days'`;
    const ds: Omit<ThongBao, "moi" | "khoa">[] = [];
    const them = (rows: Record<string, unknown>[], f: (r: Record<string, unknown>) => Omit<ThongBao, "moi" | "luc" | "khoa">) => {
      for (const r of rows) ds.push({ ...f(r), luc: new Date(r.luc as string).toISOString() });
    };

    // Nhiệm vụ được giao cho tôi
    them((await c.query(
      `SELECT g.ho_ten, n.noi_dung, n.giao_luc AS luc FROM nhiem_vu n JOIN nguoi_dung u ON u.id = $1 JOIN nguoi_dung g ON g.id = n.nguoi_giao_id
        WHERE n.huy_luc IS NULL AND n.giao_luc > ${tu} AND u.id <> n.nguoi_giao_id AND (
          (n.doi_tuong = 'NGUOI' AND u.id = n.nguoi_nhan_id) OR n.doi_tuong = 'TAT_CA' OR
          EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = u.id AND v.thu_hoi_luc IS NULL AND v.vai_tro = n.doi_tuong))
        ORDER BY n.giao_luc DESC LIMIT 10`, [toi])).rows,
    (r) => ({ loai: "Nhiệm vụ mới", noiDung: `${r.ho_ten}: ${rutGon(String(r.noi_dung))}`, href: "/tong-quan#nhiem-vu" }));
    // Tin nhắn nhóm cờ đỏ (quản trị và cờ đỏ)
    if (qt || coDo) {
      them((await c.query(
        `SELECT n.ho_ten, t.noi_dung, t.gui_luc AS luc FROM tin_nhan t JOIN nguoi_dung n ON n.id = t.nguoi_gui_id
          WHERE t.kenh = 'NHOM_CO_DO' AND t.nguoi_gui_id <> $1 AND t.gui_luc > ${tu} ORDER BY t.gui_luc DESC LIMIT ${TOI_DA}`, [toi])).rows,
      (r) => ({ loai: "Tin nhắn nhóm", noiDung: `${r.ho_ten}: ${rutGon(String(r.noi_dung))}`, href: "/tin-nhan?kenh=nhom" }));
    }
    // Tin nhắn riêng: quản trị thấy mọi hội thoại; cờ đỏ thấy hội thoại của mình
    if (qt || coDo) {
      them((await c.query(
        `SELECT n.ho_ten, t.noi_dung, t.gui_luc AS luc, t.chu_de_id FROM tin_nhan t JOIN nguoi_dung n ON n.id = t.nguoi_gui_id
          WHERE t.kenh = 'RIENG' AND t.nguoi_gui_id <> $1 AND t.gui_luc > ${tu} ${qt ? "" : "AND t.chu_de_id = $1"}
          ORDER BY t.gui_luc DESC LIMIT ${TOI_DA}`, [toi])).rows,
      (r) => ({ loai: "Tin nhắn riêng", noiDung: `${r.ho_ten}: ${rutGon(String(r.noi_dung))}`, href: qt ? `/tin-nhan?kenh=rieng&cd=${r.chu_de_id}` : "/tin-nhan?kenh=rieng" }));
    }
    // Góp ý báo cáo tuần của giáo viên: quản trị, và giáo viên khác cũng xem được
    if (qt || gv) {
      them((await c.query(
        `SELECT n.ho_ten, l.ten AS lop, ph.noi_dung, ph.gui_luc AS luc, ph.tuan_id FROM phan_hoi ph
           JOIN nguoi_dung n ON n.id = ph.nguoi_gui_id JOIN lop l ON l.id = ph.lop_id
          WHERE ph.nguoi_gui_id <> $1 AND ph.gui_luc > ${tu} ORDER BY ph.gui_luc DESC LIMIT ${TOI_DA}`, [toi])).rows,
      (r) => ({ loai: "Góp ý báo cáo", noiDung: `${r.ho_ten} (lớp ${r.lop}): ${rutGon(String(r.noi_dung))}`, href: `/bao-cao?tuan=${r.tuan_id}#gop-y` }));
    }
    // Đoàn trường trả lời góp ý của mình
    if (gv) {
      them((await c.query(
        `SELECT n.ho_ten, ph.tra_loi, ph.xu_ly_luc AS luc, ph.tuan_id FROM phan_hoi ph JOIN nguoi_dung n ON n.id = ph.nguoi_xu_ly_id
          WHERE ph.nguoi_gui_id = $1 AND ph.xu_ly_luc > ${tu} ORDER BY ph.xu_ly_luc DESC LIMIT ${TOI_DA}`, [toi])).rows,
      (r) => ({ loai: "Trả lời góp ý", noiDung: `${r.ho_ten}: ${rutGon(String(r.tra_loi))}`, href: `/bao-cao?tuan=${r.tuan_id}#gop-y` }));
    }
    // Góp ý kế hoạch tuần (cho quản trị)
    if (qt) {
      them((await c.query(
        `SELECT n.ho_ten, g.noi_dung, g.gui_luc AS luc, g.tuan_id FROM gop_y_ke_hoach g JOIN nguoi_dung n ON n.id = g.nguoi_gui_id
          WHERE g.nguoi_gui_id <> $1 AND g.gui_luc > ${tu} ORDER BY g.gui_luc DESC LIMIT ${TOI_DA}`, [toi])).rows,
      (r) => ({ loai: "Góp ý kế hoạch", noiDung: `${r.ho_ten}: ${rutGon(String(r.noi_dung))}`, href: `/ke-hoach?tuan=${r.tuan_id}` }));
      // Cờ đỏ chấm xong (nhập điểm tuần)
      them((await c.query(
        `SELECT n.ho_ten, l.ten AS lop, t.ten AS tuan, coalesce(d.sua_luc, d.nhap_luc) AS luc, d.tuan_id FROM diem_tuan d
           JOIN nguoi_dung n ON n.id = d.nguoi_nhap_id JOIN lop l ON l.id = d.lop_id JOIN tuan t ON t.id = d.tuan_id
          WHERE d.huy_luc IS NULL AND d.nguoi_nhap_id <> $1 AND coalesce(d.sua_luc, d.nhap_luc) > ${tu}
          ORDER BY 4 DESC LIMIT ${TOI_DA}`, [toi])).rows,
      (r) => ({ loai: "Cờ đỏ", noiDung: `${r.ho_ten} đã chấm lớp ${r.lop} (${r.tuan})`, href: `/nhap-diem?tuan=${r.tuan_id}` }));
    }
    // Cờ đỏ gửi báo cáo tuần: quản trị/BGH thấy tất cả, GVCN thấy lớp mình
    const lopGvcn = p.vaiTro.filter((v) => v.vaiTro === "GVCN" && v.lopId).map((v) => v.lopId!);
    if (qt || coVaiTro(p, "BGH") || lopGvcn.length) {
      them((await c.query(
        `SELECT n.ho_ten, l.ten AS lop, t.ten AS tuan, b.gui_luc AS luc, b.tuan_id, b.lop_id FROM bao_cao_co_do b
           JOIN nguoi_dung n ON n.id = b.nguoi_gui_id JOIN lop l ON l.id = b.lop_id JOIN tuan t ON t.id = b.tuan_id
          WHERE b.gui_luc > ${tu} AND b.nguoi_gui_id <> $1 ${qt || coVaiTro(p, "BGH") ? "" : "AND b.lop_id = ANY($2::bigint[])"}
          ORDER BY b.gui_luc DESC LIMIT ${TOI_DA}`, qt || coVaiTro(p, "BGH") ? [toi] : [toi, lopGvcn])).rows,
      (r) => ({ loai: "Báo cáo từ cờ đỏ", noiDung: `${r.ho_ten} đã gửi báo cáo lớp ${r.lop} (${r.tuan})`, href: `/bao-cao-co-do?tuan=${r.tuan_id}&lop=${r.lop_id}` }));
    }
    // Báo cáo được gửi cho giáo viên
    if (gv) {
      them((await c.query(
        `SELECT t.ten, x.gui_luc AS luc, x.tuan_id FROM nhan_xet_tuan x JOIN tuan t ON t.id = x.tuan_id
          WHERE x.gui_luc > ${tu} ORDER BY x.gui_luc DESC LIMIT 10`)).rows,
      (r) => ({ loai: "Báo cáo", noiDung: `Đoàn trường đã gửi báo cáo ${String(r.ten).toLowerCase()}`, href: `/bao-cao?tuan=${r.tuan_id}` }));
      them((await c.query(
        `SELECT g.khoa, d.ten, g.gui_luc AS luc FROM bao_cao_gui g
           LEFT JOIN dot_thi_dua d ON g.khoa LIKE 'DOT:%' AND d.id = substring(g.khoa from 5)::bigint
          WHERE g.gui_luc > ${tu} ORDER BY g.gui_luc DESC LIMIT 10`)).rows,
      (r) => {
        const k = String(r.khoa);
        const ten = k.startsWith("DOT:") ? String(r.ten ?? "đợt thi đua") : k === "HK1" ? "học kỳ 1" : k === "HK2" ? "học kỳ 2" : "năm học";
        const q = k.startsWith("DOT:") ? `loai=DOT&id=${k.slice(4)}` : `loai=${k}`;
        return { loai: "Báo cáo", noiDung: `Đoàn trường đã gửi báo cáo ${ten}`, href: `/xuat-bao-cao?${q}` };
      });
    }
    // Kế hoạch tuần mới / được sửa (cho người không nhập kế hoạch)
    if (!qt) {
      them((await c.query(
        `SELECT t.ten, k.sua_luc AS luc, k.tuan_id FROM ke_hoach_tuan k JOIN tuan t ON t.id = k.tuan_id
          WHERE k.sua_luc > ${tu} ORDER BY k.sua_luc DESC LIMIT 10`)).rows,
      (r) => ({ loai: "Kế hoạch", noiDung: `Kế hoạch ${String(r.ten).toLowerCase()} đã được cập nhật`, href: `/ke-hoach?tuan=${r.tuan_id}` }));
    }

    // Chốt / mở chốt tuần (cho PT, ĐT)
    if (coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG")) {
      const vtToi = (["PHU_TRACH", "DOAN_TRUONG"] as const).filter((v) => coVaiTro(p, v));
      them((await c.query(
        `SELECT n.ho_ten, t.ten, m.tuan_id, m.ly_do, m.de_nghi_luc AS luc FROM mo_chot m JOIN tuan t ON t.id = m.tuan_id JOIN nguoi_dung n ON n.id = m.nguoi_de_nghi_id
          WHERE m.loai = 'TUAN' AND m.trang_thai = 'CHO_XAC_NHAN' AND m.nguoi_de_nghi_id <> $1
            AND EXISTS (SELECT 1 FROM unnest($2::text[]) v WHERE v <> m.vai_tro_de_nghi)
          ORDER BY m.de_nghi_luc DESC LIMIT 10`, [toi, vtToi])).rows,
      (r) => ({ loai: "Đề nghị mở chốt", noiDung: `${r.ho_ten} đề nghị mở chốt ${r.ten}: ${rutGon(String(r.ly_do))}`, href: `/nhap-diem?tuan=${r.tuan_id}#chot-tuan` }));
      them((await c.query(
        `SELECT n.ho_ten, t.ten, m.tuan_id, m.trang_thai, m.xac_nhan_luc AS luc FROM mo_chot m JOIN tuan t ON t.id = m.tuan_id JOIN nguoi_dung n ON n.id = m.nguoi_xac_nhan_id
          WHERE m.loai = 'TUAN' AND m.nguoi_de_nghi_id = $1 AND m.trang_thai IN ('DA_MO','TU_CHOI') AND m.xac_nhan_luc > ${tu}
          ORDER BY m.xac_nhan_luc DESC LIMIT 10`, [toi])).rows,
      (r) => ({ loai: "Mở chốt", noiDung: `${r.ho_ten} đã ${r.trang_thai === "DA_MO" ? "đồng ý mở chốt" : "từ chối mở chốt"} ${r.ten}`, href: `/nhap-diem?tuan=${r.tuan_id}#chot-tuan` }));
    }

    ds.sort((a, b) => b.luc.localeCompare(a.luc));
    const ket = ds
      .map((x) => ({ ...x, khoa: khoaThongBao(x) }))
      .filter((x) => !an.has(x.khoa) && (!daXoa || new Date(x.luc) > daXoa))
      .slice(0, TOI_DA)
      .map((x) => ({ ...x, moi: !xem || new Date(x.luc) > xem }));
    return { chuaDoc: ket.filter((x) => x.moi).length, ds: ket };
  });
}

const khoaThongBao = (x: { loai: string; href: string; luc: string; noiDung: string }) =>
  `${x.loai}|${x.href}|${x.luc}|${x.noiDung}`.slice(0, 400);

/** Xóa một thông báo (khoa) hoặc xóa tất cả thông báo hiện có (không truyền khoa). */
export async function xoaThongBao(p: PhienTruong, khoa?: string | null): Promise<void> {
  await giaoDich(nguCanh(p), async (c) => {
    if (khoa) {
      await c.query(`DELETE FROM thong_bao_an WHERE nguoi_dung_id = $1 AND an_luc < now() - interval '${SO_NGAY + 1} days'`, [p.nguoiDung.id]);
      await c.query(`INSERT INTO thong_bao_an (truong_id, nguoi_dung_id, khoa) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [p.truong.id, p.nguoiDung.id, khoa.slice(0, 400)]);
    } else {
      await c.query(`INSERT INTO thong_bao_doc (truong_id, nguoi_dung_id, xoa_luc) VALUES ($1, $2, now())
        ON CONFLICT (nguoi_dung_id) DO UPDATE SET xoa_luc = now()`, [p.truong.id, p.nguoiDung.id]);
      await c.query(`DELETE FROM thong_bao_an WHERE nguoi_dung_id = $1`, [p.nguoiDung.id]);
    }
  });
}

/** Đánh dấu đã xem tất cả thông báo (khi mở chuông). */
export async function daXemThongBao(p: PhienTruong): Promise<void> {
  await giaoDich(nguCanh(p), (c) => c.query(
    `INSERT INTO thong_bao_doc (truong_id, nguoi_dung_id) VALUES ($1, $2)
     ON CONFLICT (nguoi_dung_id) DO UPDATE SET xem_luc = now()`, [p.truong.id, p.nguoiDung.id]));
}
