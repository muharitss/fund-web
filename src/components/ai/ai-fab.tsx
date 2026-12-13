"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";
import { ChatSheet } from "./chat-sheet";

export interface AiFabProps {
  available: boolean;
  suggestedFaqs: SuggestedFaqItem[];
  placement?: "floating" | "inline";
}

function shouldHideFloatingOnPath(pathname: string): boolean {
  return (
    pathname === "/donasi" ||
    pathname.startsWith("/donasi/") ||
    pathname === "/masuk" ||
    pathname === "/daftar" ||
    pathname === "/lupa-password"
  );
}

export function AiFab({
  available,
  suggestedFaqs,
  placement = "floating",
}: AiFabProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "/";

  if (!available) return null;

  if (placement === "floating" && shouldHideFloatingOnPath(pathname)) {
    return null;
  }

  const isProgramDetail =
    pathname.startsWith("/program/") && pathname !== "/program";

  const button = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Buka Asisten AI Fund & Zakat"
      className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 text-xs font-semibold text-primary shadow-lg transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <Sparkles className="h-4 w-4" aria-hidden="true" />
      <span>Tanya AI</span>
    </button>
  );

  return (
    <>
      {placement === "floating" ? (
        <div
          className={`pointer-events-none fixed inset-x-0 z-20 mx-auto flex w-full max-w-[430px] justify-end px-4 ${
            isProgramDetail
              ? "bottom-[calc(8.75rem+env(safe-area-inset-bottom))]"
              : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {button}
        </div>
      ) : (
        button
      )}

      <ChatSheet
        open={open}
        onClose={() => setOpen(false)}
        suggestedFaqs={suggestedFaqs}
      />
    </>
  );
}
