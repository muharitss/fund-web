"use client";

import { useCallback, useState } from "react";
import {
  AI_MAX_HISTORY_MESSAGES,
  type AiChatHistoryItem,
  type AiChatResponsePayload,
  type AiChatSource,
} from "@/lib/validations/ai-chat";

export interface UiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: AiChatSource[];
  status?: AiChatResponsePayload["status"];
}

export function useAiChat() {
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || loading) return;

      const userMsg: UiChatMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        content: text,
      };

      const historyPayload: AiChatHistoryItem[] = messages
        .slice(-AI_MAX_HISTORY_MESSAGES)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);
      setError(null);
      setLastFailedInput(null);

      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, history: historyPayload }),
        });

        const data = (await response.json().catch(() => null)) as
          | (AiChatResponsePayload & { error?: string })
          | null;

        if (!response.ok || !data?.answer) {
          setError(
            data?.error ??
              "Gagal menghubungi asisten. Silakan coba beberapa saat lagi.",
          );
          setLastFailedInput(text);
          return;
        }

        const assistantMsg: UiChatMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          content: data.answer,
          sources: data.sources ?? [],
          status: data.status,
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        setError("Koneksi bermasalah. Periksa internet Anda lalu coba lagi.");
        setLastFailedInput(text);
      } finally {
        setLoading(false);
      }
    },
    [loading, messages],
  );

  const retryLast = useCallback(async () => {
    if (!lastFailedInput || loading) return;
    const text = lastFailedInput;
    setMessages((prev) => {
      const last = prev.at(-1);
      if (last?.role === "user" && last.content === text) {
        return prev.slice(0, -1);
      }
      return prev;
    });
    await sendMessage(text);
  }, [lastFailedInput, loading, sendMessage]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    messages,
    loading,
    error,
    canRetry: Boolean(lastFailedInput),
    sendMessage,
    retryLast,
    clearError,
  };
}
