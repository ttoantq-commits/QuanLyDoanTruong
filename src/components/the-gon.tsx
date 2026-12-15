// Thẻ thu gọn: chỉ hiện tiêu đề và một dòng tóm tắt; bấm vào để mở nội dung đầy đủ.
export function TheGon({ tieuDe, tom, mo, className = "", children }: {
  tieuDe: React.ReactNode; tom?: React.ReactNode; mo?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <details className={`the the-gon group m-0 min-w-0 ${className}`} open={mo}>
      <summary className="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{tieuDe}</span>
          {tom && <span className="block text-xs text-slate-500 group-open:hidden">{tom}</span>}
        </span>
        <span aria-hidden className="mt-0.5 shrink-0 text-slate-400 transition-transform group-open:rotate-90">▶</span>
      </summary>
      <div className="mt-3 space-y-2">{children}</div>
    </details>
  );
}
