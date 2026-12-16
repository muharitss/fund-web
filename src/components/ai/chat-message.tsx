"use client";

import {
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import type { UiChatMessage } from "@/hooks/use-ai-chat";
import { cn } from "@/lib/utils/cn";

export interface ChatMessageProps {
  message: UiChatMessage;
  onFeedback?: (localMsgId: string, isHelpful: boolean) => void;
  onActionNavigate?: (href: string) => void;
}

export function ChatMessage({
  message,
  onFeedback,
  onActionNavigate,
}: ChatMessageProps) {
  const isUser = message.role === "user";
  const citations = message.citations ?? [];
  const fallbackSources = citations.length === 0 ? (message.sources ?? []) : [];
  const suggestedActions = message.suggestedActions ?? [];
  const canGiveFeedback =
    !isUser &&
    Boolean(message.messageId) &&
    Boolean(message.feedbackToken) &&
    Boolean(onFeedback);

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

      {!isUser && citations.length > 0 && (
        <div className="mt-1.5 max-w-[88%] rounded-xl border border-border-subtle bg-slate-50 px-3 py-2">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-ink-600">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Sumber Resmi Knowledge Base</span>
          </p>
          <ul className="space-y-1.5 text-[11px] text-ink-600">
            {citations.map((cit) => (
              <li key={cit.id} className="leading-snug">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-primary ring-1 ring-emerald-200">
                    {cit.category}
                  </span>
                  <span className="font-medium text-ink-800">{cit.title}</span>
                </div>
                {(cit.sourceReference || cit.sourceUrl) && (
                  <p className="mt-0.5 text-[10px] text-ink-500">
                    {cit.sourceReference ?? "Rujukan resmi"}
                    {cit.sourceUrl && (
                      <>
                        {" · "}
                        <a
                          href={cit.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-primary underline"
                        >
                          <span>Tautan</span>
                          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isUser && fallbackSources.length > 0 && (
        <div className="mt-1.5 max-w-[88%] rounded-xl border border-border-subtle bg-slate-50 px-3 py-2">
          <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink-600">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Sumber Informasi</span>
          </p>
          <ul className="space-y-0.5 text-[11px] text-ink-500">
            {fallbackSources.map((src, idx) => (
              <li key={`${src.title}-${idx}`} className="leading-snug">
                • {src.title}
                {src.sourceReference ? ` (${src.sourceReference})` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isUser && suggestedActions.length > 0 && onActionNavigate && (
        <div className="mt-2 flex max-w-full flex-wrap gap-1.5">
          {suggestedActions.map((action) => (
            <button
              key={action.href}
              type="button"
              onClick={() => onActionNavigate(action.href)}
              className="inline-flex min-h-10 items-center gap-1 rounded-full border border-emerald-200 bg-primary-soft/60 px-3 py-1.5 text-xs font-semibold text-primary-hover transition-colors hover:bg-primary-soft"
            >
              <span>{action.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      {canGiveFeedback && (
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="text-[10px] text-ink-500">Jawaban membantu?</span>
          <button
            type="button"
            aria-label="Jawaban membantu"
            aria-pressed={message.feedbackHelpful === true}
            onClick={() => onFeedback?.(message.id, true)}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
              message.feedbackHelpful === true
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : "border-border-subtle bg-white text-ink-500 hover:bg-slate-50",
            )}
          >
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Jawaban kurang membantu"
            aria-pressed={message.feedbackHelpful === false}
            onClick={() => onFeedback?.(message.id, false)}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
              message.feedbackHelpful === false
                ? "border-red-300 bg-red-50 text-red-700"
                : "border-border-subtle bg-white text-ink-500 hover:bg-slate-50",
            )}
          >
            <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
