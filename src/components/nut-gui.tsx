import type { ReactNode } from "react";

/** Nút gửi biểu mẫu. Khi đang gửi, cả biểu mẫu bị khóa (fieldset disabled trong FormHanhDong). */
export function NutGui({ children, className = "nut-chinh" }: { children: ReactNode; className?: string }) {
  return <button type="submit" className={className}>{children}</button>;
}
