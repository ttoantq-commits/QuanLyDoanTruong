// Khung nổi bật trạng thái "Cờ đỏ vi phạm trừ điểm gấp đôi" (đặt đầu trang Barem để quản trị không quên).
export function KhungGapDoi({ bat, children }: { bat: boolean; children?: React.ReactNode }) {
  return (
    <section className={`space-y-2 rounded-xl border-2 p-4 ${bat ? "border-red-500 bg-red-50" : "border-amber-400 bg-amber-50"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-lg px-2.5 py-1 text-xs font-bold text-white ${bat ? "bg-red-600" : "bg-amber-500"}`}>{bat ? "ĐANG BẬT" : "ĐANG TẮT"}</span>
        <h2 className="font-bold">Cờ đỏ vi phạm trừ điểm gấp đôi</h2>
      </div>
      <p className="text-sm text-slate-700">
        {bat
          ? "Học sinh là thành viên đội cờ đỏ mắc lỗi trừ điểm sẽ bị trừ ×2 (ví dụ lỗi −2 thành −4). Việc tốt vẫn cộng như bình thường."
          : "Cờ đỏ vi phạm bị trừ điểm như học sinh bình thường."}
        {" "}Chỉ áp dụng cho ghi nhận mới; ghi nhận đã lưu giữ nguyên.
      </p>
      {children}
    </section>
  );
}
