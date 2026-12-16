"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, RotateCcw, Sparkles, X } from "lucide-react";
import { useDialogAccessibility } from "@/components/ui/use-dialog";
import { useAiChat } from "@/hooks/use-ai-chat";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";
import { ChatInput } from "./chat-input";
import { ChatMessage } from "./chat-message";

export interface ChatSheetProps {
  open: boolean;
  onClose: () => void;
  suggestedFaqs: SuggestedFaqItem[];
}

export function ChatSheet({ open, onClose, suggestedFaqs }: ChatSheetProps) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const {
    messages,
    loading,
    error,
    canRetry,
    sendMessage,
    retryLast,
    submitFeedback,
  } = useAiChat();

  function handleActionNavigate(href: string) {
    onClose();
    router.push(href);
  }

  useDialogAccessibility(open, onClose, panelRef);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [open, messages.length, loading, error]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col justify-end">
      <div
        className="absolute inset-0 bg-slate-900/50"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Asisten Fund & Zakat"
        tabIndex={-1}
        className="relative z-10 flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-secondary shadow-xl focus:outline-none"
      >
        <header className="flex items-center justify-between border-b border-border-subtle bg-white px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink-900">
                Asisten Fund &amp; Zakat
              </h2>
              <p className="text-[11px] text-ink-500">
                Informasi zakat, donasi, dan program
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup asisten AI"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] leading-snug text-amber-900">
          Jawaban bersifat informasi umum. Untuk kasus khusus, hubungi amil/ulama.
        </div>

        <div
          className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          aria-live="polite"
          aria-relevant="additions"
        >
          <div className="rounded-2xl rounded-bl-sm border border-border-subtle bg-white p-3.5 text-sm leading-relaxed text-ink-800">
            Assalamu&apos;alaikum! Saya asisten informasi Fund &amp; Zakat. Silakan
            tanyakan seputar zakat, sedekah, wakaf, cara berdonasi, atau penggunaan
            platform.
          </div>

          {messages.length === 0 && suggestedFaqs.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink-600">
                Pertanyaan Populer
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestedFaqs.map((faq) => (
                  <button
                    key={faq.id}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(faq.question)}
                    className="min-h-11 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-left text-xs font-medium text-primary transition-colors hover:bg-primary-soft disabled:opacity-60"
                  >
                    {faq.question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              onFeedback={(id, helpful) => void submitFeedback(id, helpful)}
              onActionNavigate={handleActionNavigate}
            />
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="rounded-2xl rounded-bl-sm border border-border-subtle bg-white px-3.5 py-2.5 text-xs text-ink-500">
                Sedang menyiapkan jawaban...
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              {canRetry && (
                <button
                  type="button"
                  onClick={() => void retryLast()}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Coba lagi</span>
                </button>
              )}
            </div>
          )}

          <div ref={endRef} />
        </div>

        <ChatInput ref={inputRef} loading={loading} onSend={(t) => void sendMessage(t)} />
      </section>
    </div>
  );
}
