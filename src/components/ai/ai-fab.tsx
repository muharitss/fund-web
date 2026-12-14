"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, Sparkles, X } from "lucide-react";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";
import { ChatSheet } from "./chat-sheet";

const ADMIN_WHATSAPP_URL =
  "https://wa.me/6283132212944?text=" +
  encodeURIComponent("Assalamu'alaikum Admin Fund & Zakat, saya ingin bertanya.");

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  if (!available) return null;

  if (placement === "floating" && shouldHideFloatingOnPath(pathname)) {
    return null;
  }

  const isProgramDetail =
    pathname.startsWith("/program/") && pathname !== "/program";

  const triggerWithMenu = (
    <div ref={containerRef} className="pointer-events-auto relative">
      {menuOpen && (
        <div
          role="menu"
          aria-label="Pilihan layanan bantuan"
          className="absolute right-0 bottom-full mb-2 w-60 rounded-2xl border border-border-subtle bg-white p-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setChatOpen(true);
            }}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-ink-900">
                Tanya AI
              </span>
              <span className="block text-[11px] text-ink-500">
                Jawaban instan 24 jam
              </span>
            </span>
          </button>

          <a
            href={ADMIN_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-ink-900">
                Chat WhatsApp
              </span>
              <span className="block text-[11px] text-ink-500">
                Hubungi admin langsung
              </span>
            </span>
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label="Buka pilihan Tanya AI atau WhatsApp"
        className="inline-flex h-12 items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 text-xs font-semibold text-primary shadow-lg transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {menuOpen ? (
          <X className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        )}
        <span>Tanya AI</span>
      </button>
    </div>
  );

  return (
    <>
      {placement === "floating" ? (
        <div
          className={`pointer-events-none fixed inset-x-0 z-20 mx-auto flex w-full max-w-[480px] justify-end px-4 ${
            isProgramDetail
              ? "bottom-[calc(8.75rem+env(safe-area-inset-bottom))]"
              : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {triggerWithMenu}
        </div>
      ) : (
        triggerWithMenu
      )}

      <ChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        suggestedFaqs={suggestedFaqs}
      />
    </>
  );
}
