"use client";

import { forwardRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Send } from "lucide-react";
import { AI_MAX_MESSAGE_LENGTH } from "@/lib/validations/ai-chat";

export interface ChatInputProps {
  loading: boolean;
  onSend: (text: string) => void;
}

export const ChatInput = forwardRef<HTMLTextAreaElement, ChatInputProps>(
  function ChatInput({ loading, onSend }, ref) {
    const [value, setValue] = useState("");
    const trimmedLength = value.trim().length;
    const isOverLimit = value.length > AI_MAX_MESSAGE_LENGTH;
    const canSend = !loading && trimmedLength > 0 && !isOverLimit;

    function submit() {
      if (!canSend) return;
      const text = value.trim();
      setValue("");
      onSend(text);
    }

    function handleSubmit(event: FormEvent) {
      event.preventDefault();
      submit();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        submit();
      }
    }

    return (
      <form
        onSubmit={handleSubmit}
        className="border-t border-border-subtle bg-white px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="ai-chat-input" className="sr-only">
              Tulis pertanyaan untuk asisten
            </label>
            <textarea
              ref={ref}
              id="ai-chat-input"
              rows={2}
              value={value}
              maxLength={AI_MAX_MESSAGE_LENGTH}
              disabled={loading}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Tanya seputar zakat, donasi, atau program..."
              className="w-full resize-none rounded-xl border border-border-subtle bg-slate-50 px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-primary focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-ink-400">
              <span>Tekan Enter untuk kirim</span>
              <span>
                {value.length}/{AI_MAX_MESSAGE_LENGTH}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Kirim pertanyaan"
            className="mb-5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-ink-400"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    );
  },
);
