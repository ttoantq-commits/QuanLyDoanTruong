// Nút Xóa nhỏ có hỏi lại trước khi xóa.
import { FormHanhDong } from "@/components/form-hanh-dong";
import type { KetQua } from "@/lib/ket-qua";

export function NutXoa({ action, id, hoi, className = "" }: {
  action: (s: KetQua, f: FormData) => Promise<KetQua>; id: string; hoi: string; className?: string;
}) {
  return (
    <FormHanhDong action={action} xacNhan={hoi} className={`inline ${className}`}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="text-xs text-red-700 hover:underline">Xóa</button>
    </FormHanhDong>
  );
}
