"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { HeartHandshake, Menu } from "lucide-react";
import { AiFab } from "@/components/ai/ai-fab";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";
import { MobileHeader } from "./mobile-header";
import { MobileShell } from "./mobile-shell";
import { RightDrawer, type RightDrawerOrgInfo } from "./right-drawer";

export interface PublicShellProps {
  orgInfo: RightDrawerOrgInfo;
  aiAssistant?: {
    available: boolean;
    suggestedFaqs: SuggestedFaqItem[];
  };
  children: ReactNode;
}

export function PublicShell({ orgInfo, aiAssistant, children }: PublicShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function handleClose() {
    setDrawerOpen(false);
    requestAnimationFrame(() => {
      menuButtonRef.current?.focus();
    });
  }

  return (
    <MobileShell
      header={
        <MobileHeader
          left={
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 text-primary"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <HeartHandshake className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="max-w-[180px] truncate text-sm font-bold text-ink-900">
                {orgInfo.name}
              </span>
            </Link>
          }
          right={
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100 hover:text-ink-900"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          }
        />
      }
      drawer={
        <RightDrawer
          open={drawerOpen}
          onClose={handleClose}
          orgInfo={orgInfo}
        />
      }
    >
      {children}
      {aiAssistant?.available && (
        <AiFab
          available={aiAssistant.available}
          suggestedFaqs={aiAssistant.suggestedFaqs}
          placement="floating"
        />
      )}
    </MobileShell>
  );
}
