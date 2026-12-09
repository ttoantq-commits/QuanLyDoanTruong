// Phần ký cuối văn bản báo cáo: trái = người lập, phải = TM BCH Đoàn trường / Bí thư.
export function ChuKyBaoCao({ nguoiLap, biThu }: { nguoiLap: string; biThu: string }) {
  return (
    <div className="grid grid-cols-2 gap-6 pt-6 text-center break-inside-avoid">
      <div>
        <div className="font-bold">NGƯỜI LẬP BÁO CÁO</div>
        <div className="h-24" />
        <div className="font-bold">{nguoiLap}</div>
      </div>
      <div>
        <div className="font-bold">TM BCH ĐOÀN TRƯỜNG</div>
        <div className="font-bold">BÍ THƯ</div>
        <div className="h-[4.5rem]" />
        <div className="font-bold">{biThu || " "}</div>
      </div>
    </div>
  );
}
