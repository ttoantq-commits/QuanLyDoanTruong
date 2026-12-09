// Service worker: CHỈ lưu tệp giao diện tĩnh (biểu tượng, CSS/JS đã đóng gói).
// Không lưu và không tự gửi lại dữ liệu điểm (G0_FINAL 10.3). Trang và dữ liệu luôn lấy từ máy chủ.
const BO_NHO = "qldt-tinh-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== BO_NHO).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const tinh = url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|webmanifest)$/.test(url.pathname);
  if (!tinh) return; // để trình duyệt tự xử lý: không lưu trang/dữ liệu
  e.respondWith(
    caches.open(BO_NHO).then(async (c) => {
      const co = await c.match(e.request);
      if (co) return co;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }),
  );
});
