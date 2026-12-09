// Tham số cấu hình được (G0_FINAL 8.3, 11.1)
export const CAU_HINH = {
  soLanSaiToiDa: 5,          // sai 5 lần ...
  phutKhoaTam: 15,           // ... trong 15 phút thì tạm chặn 15 phút
  soLanSaiToiDaTheoIp: 30,   // giới hạn riêng theo địa chỉ IP
  phien: { khongHoatDongGio: 8, toiDaNgay: 7 },
  phienQtht: { khongHoatDongGio: 2, toiDaNgay: 1 },
  tenCookie: "qldt_phien",
  tenCookieQtht: "qldt_phien_ht",
};
