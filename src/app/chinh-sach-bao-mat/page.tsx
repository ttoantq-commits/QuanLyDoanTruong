import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Chính sách bảo mật" };

const MUC: [string, string[]][] = [
  ["1. Dữ liệu được thu thập", [
    "Thông tin tài khoản do nhà trường tạo: tên đăng nhập, họ tên, vai trò, email (nếu người dùng tự khai báo).",
    "Dữ liệu thi đua: lớp, học sinh, ghi nhận nền nếp và học tập, điểm tuần, báo cáo, tin nhắn, góp ý do người dùng nhập.",
    "Nhật ký thao tác (người thực hiện, thời điểm) để bảo đảm toàn vẹn dữ liệu.",
  ]],
  ["2. Dữ liệu từ tài khoản Google", [
    "Khi tài khoản Đoàn trường đăng nhập hoặc kết nối Google, phần mềm chỉ nhận địa chỉ email đã xác minh và mã định danh tài khoản (quyền openid, email).",
    "Quyền Google Drive giới hạn ở drive.file: phần mềm chỉ tạo và ghi vào bảng tính Google Sheets do chính phần mềm tạo ra để đồng bộ kết quả thi đua; không đọc, không sửa, không xóa bất kỳ tệp nào khác trong Google Drive của người dùng.",
    "Mã truy cập Google được mã hóa khi lưu, chỉ dùng để đồng bộ kết quả thi đua; người dùng có thể ngắt kết nối bất kỳ lúc nào trong phần mềm hoặc tại myaccount.google.com/permissions.",
    "Dữ liệu nhận từ Google không được bán, chia sẻ cho bên thứ ba, dùng cho quảng cáo hay huấn luyện mô hình AI. Việc sử dụng tuân thủ Chính sách dữ liệu người dùng của Google API Services, bao gồm các yêu cầu Limited Use.",
  ]],
  ["3. Mục đích sử dụng", [
    "Chỉ phục vụ công tác thi đua của Đoàn trường: chấm điểm, xếp hạng, báo cáo, gửi thư quên mật khẩu và thông báo trong trường.",
  ]],
  ["4. Lưu trữ và bảo vệ", [
    "Dữ liệu từng trường được phân tách độc lập; mỗi người chỉ xem được phần dữ liệu đúng vai trò.",
    "Mật khẩu được băm (Argon2id); mật khẩu ứng dụng Gmail và mã truy cập Google được mã hóa.",
    "Cơ sở dữ liệu được sao lưu mã hóa hằng ngày.",
  ]],
  ["5. Quyền của người dùng", [
    "Người dùng có thể đề nghị Quản trị trường sửa hoặc xóa thông tin tài khoản của mình; Đoàn trường có thể ngắt kết nối Google và xóa bảng tính bất kỳ lúc nào.",
  ]],
];

// Trang công khai: mở được cả khi chưa đăng nhập.
export default function ChinhSachBaoMat() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <section className="the space-y-2">
        <h1 className="text-xl font-bold">Chính sách bảo mật</h1>
        <p className="text-sm text-slate-600">Phần mềm Quản lý thi đua Đoàn trường. Áp dụng từ ngày 10/12/2026.</p>
      </section>
      {MUC.map(([tieuDe, dong]) => (
        <section key={tieuDe} className="the space-y-2">
          <h2 className="font-bold">{tieuDe}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">{dong.map((d) => <li key={d}>{d}</li>)}</ul>
        </section>
      ))}
      <p className="text-center text-sm"><Link href="/gioi-thieu" className="text-doan underline">Giới thiệu</Link> · <Link href="/dang-nhap" className="text-doan underline">Đăng nhập</Link></p>
    </main>
  );
}
