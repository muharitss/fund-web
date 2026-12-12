import type { ReactNode } from "react";
import { MobileHeader } from "@/components/shared/mobile-header";
import { MobileShell } from "@/components/shared/mobile-shell";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <MobileShell
      hasBottomNav={false}
      header={<MobileHeader title="Fund & Zakat" />}
    >
      {children}
    </MobileShell>
  );
}
