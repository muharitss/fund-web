"use client";

import { useRef, useState } from "react";
import { Bold, Heading2, Italic, List } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

export interface RichTextFieldProps {
  label: string;
  name: string;
  initialValue?: string;
  value?: string;
  onChange?: (next: string) => void;
  placeholder?: string;
  rows?: number;
  error?: string;
  helperText?: string;
}

export function RichTextField({
  label,
  name,
  initialValue = "",
  value,
  onChange,
  placeholder,
  rows = 6,
  error,
  helperText,
}: RichTextFieldProps) {
  const [internalValue, setInternalValue] = useState(initialValue);
  const currentValue = value !== undefined ? value : internalValue;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function updateValue(next: string) {
    if (value === undefined) {
      setInternalValue(next);
    }
    onChange?.(next);
  }

  function wrapSelection(before: string, after: string, fallback: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? currentValue.length;
    const end = el.selectionEnd ?? currentValue.length;
    const selected = currentValue.slice(start, end) || fallback;
    const next = `${currentValue.slice(0, start)}${before}${selected}${after}${currentValue.slice(end)}`;
    updateValue(next);
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink-900">{label}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => wrapSelection("<strong>", "</strong>", "teks tebal")}
            aria-label="Tebalkan teks"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
          >
            <Bold className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection("<em>", "</em>", "teks miring")}
            aria-label="Miringkan teks"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
          >
            <Italic className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection("<h3>", "</h3>\n", "Subjudul")}
            aria-label="Tambah subjudul"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
          >
            <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection("<ul>\n  <li>", "</li>\n</ul>\n", "Poin utama")}
            aria-label="Tambah daftar poin"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Textarea
        ref={textareaRef}
        name={name}
        value={currentValue}
        onChange={(e) => updateValue(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        error={error}
        hint={
          helperText ??
          "Mendukung tag HTML dasar (<p>, <strong>, <em>, <h3>, <ul>, <li>) yang disanitasi di server."
        }
      />
    </div>
  );
}
