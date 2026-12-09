import { redirect } from "next/navigation";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";

export default async function TrangChu() {
  redirect((await layPhienTruong()) ? "/tong-quan" : "/dang-nhap");
}
