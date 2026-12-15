// Cỡ chữ toàn trang (dùng chung máy chủ + trình duyệt; không đặt trong file "use client").
export const MUC_CO_CHU = [87.5, 100, 112.5, 125, 137.5];
/** Đoạn script chạy trước khi vẽ trang để không bị nháy cỡ chữ. */
// Ghi vào một thẻ <style> riêng (React không đụng tới khi hydrate, khác với thuộc tính style của <html>).
export const SCRIPT_CO_CHU = `try{var c=localStorage.getItem("co-chu");if(c){var s=document.getElementById("co-chu")||document.head.appendChild(document.createElement("style"));s.id="co-chu";s.textContent="html{font-size:calc("+c+"% * var(--he-so,1))}"}}catch(e){}`;

