import type { Metadata } from "next";
import Link from "next/link";
import { BieuTuongIcon } from "@/components/bieu-tuong";
import goi from "../../../package.json";

export const metadata: Metadata = { title: "Giới thiệu" };

const TINH_NANG: [string, string][] = [
  ["Chấm điểm thi đua", "Cờ đỏ ghi nhận nền nếp, học tập theo barem do Đoàn trường ban hành; hệ thống tự tính điểm tuần của từng lớp."],
  ["Phân công cờ đỏ", "Xoay vòng tự động theo tuần, học kỳ, năm học; khóa phân công khi đã chốt."],
  ["Báo cáo", "Báo cáo tuần, đợt, học kỳ, năm học tự điền nhận xét từ số liệu; in và xuất Excel đúng thể thức."],
  ["Xếp hạng", "Xếp hạng tuần, đợt, học kỳ, năm theo tổng điểm; phân tích thứ hạng và biểu đồ."],
  ["Phối hợp", "GVCN, Ban Giám hiệu xem báo cáo và góp ý; tin nhắn giữa Đoàn trường và cờ đỏ; giao nhiệm vụ."],
  ["Bảo mật và toàn vẹn dữ liệu", "Dữ liệu từng trường được phân tách độc lập; phân quyền theo vai trò; mọi thao tác chỉnh sửa điểm đều được lưu vết, truy xuất được người thực hiện và thời điểm."],
];

// Trang công khai: mở được cả khi chưa đăng nhập.
export default function GioiThieu() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <section className="the space-y-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-doan text-xl font-bold text-white">TĐ</div>
        <h1 className="text-xl font-bold">Phần mềm Quản lý thi đua Đoàn trường</h1>
        <p className="text-sm text-slate-600">
          Hỗ trợ Đoàn trường THPT tổ chức, theo dõi và tổng hợp thi đua giữa các tập thể lớp: từ ghi nhận hằng ngày của đội cờ đỏ
          đến xếp hạng và báo cáo tuần, đợt, học kỳ, năm học. Dùng được trên điện thoại và máy tính.
        </p>
        <p className="text-xs text-slate-400">Phiên bản {goi.version}</p>
      </section>

      <section className="the">
        <h2 className="mb-3 font-bold">Chức năng chính</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TINH_NANG.map(([ten, mo]) => (
            <li key={ten} className="rounded-lg bg-slate-50 p-3">
              <p className="font-semibold text-doan">{ten}</p>
              <p className="text-sm text-slate-600">{mo}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="the space-y-1 text-center">
        <h2 className="font-bold">Nhóm phát triển</h2>
        <p className="text-lg font-semibold text-doan">Team Cối xay</p>
        <p className="text-sm text-slate-600">Trường THPT Minh Quang</p>
      </section>

      <div className="flex justify-center gap-4 text-sm">
        <Link href="/tong-quan" className="inline-flex items-center gap-1 text-doan"><BieuTuongIcon ten="nha" className="h-4 w-4" /> Vào phần mềm</Link>
        <Link href="/chinh-sach-bao-mat" className="text-doan underline">Chính sách bảo mật</Link>
      </div>
    </main>
  );
}
