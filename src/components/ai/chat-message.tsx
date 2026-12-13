"use client";

import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { UiChatMessage } from "@/hooks/use-ai-chat";

export interface ChatMessageProps {
  message: UiChatMessage;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn("flex flex-col", isUser ? "items-end" : "items-start")}
    >
      <div
        className={cn(
          "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words",
          isUser
            ? "rounded-br-sm bg-primary text-white"
            : "rounded-bl-sm border border-border-subtle bg-white text-ink-900",
        )}
      >
        {message.content}
      </div>

      {!isUser && message.sources && message.sources.length > 0 && (
        <div className="mt-1.5 max-w-[88%] rounded-xl border border-border-subtle bg-slate-50 px-3 py-2">
          <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink-600">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Sumber Informasi</span>
          </p>
          <ul className="space-y-0.5 text-[11px] text-ink-500">
            {message.sources.map((src, idx) => (
              <li key={`${src.title}-${idx}`} className="leading-snug">
                • {src.title}
                {src.sourceReference ? ` (${src.sourceReference})` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
