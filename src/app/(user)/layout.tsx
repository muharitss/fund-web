import type { ReactNode } from "react";
import { MobileHeader } from "@/components/shared/mobile-header";
import { MobileShell } from "@/components/shared/mobile-shell";

export default function UserLayout({ children }: { children: ReactNode }) {
  return (
    <MobileShell header={<MobileHeader title="Akun Saya" />}>
      {children}
    </MobileShell>
  );
}
