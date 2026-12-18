"use client";

import { useId, useRef, useState } from "react";
import { FileText, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatFileSize, validateSelectedFiles } from "./file-dropzone-utils";

export interface FileDropzoneProps {
  name: string;
  label?: string;
  accept?: string;
  formatsLabel: string;
  maxSizeMb: number;
  multiple?: boolean;
  maxFiles?: number;
  disabled?: boolean;
  error?: string;
  className?: string;
}

export function FileDropzone({
  name,
  label,
  accept,
  formatsLabel,
  maxSizeMb,
  multiple = false,
  maxFiles,
  disabled = false,
  error,
  className,
}: FileDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  function syncInputFiles(files: File[]) {
    if (typeof DataTransfer === "undefined" || !inputRef.current) return;
    const dt = new DataTransfer();
    for (const file of files) {
      dt.items.add(file);
    }
    inputRef.current.files = dt.files;
  }

  function applyFiles(incomingList: FileList | File[]) {
    const incoming = Array.from(incomingList);
    if (incoming.length === 0) return;

    const result = validateSelectedFiles(incoming, {
      accept,
      maxSizeMb,
      multiple,
      maxFiles,
      existing: multiple ? selectedFiles : [],
    });

    setSelectedFiles(result.files);
    setClientError(result.error);
    syncInputFiles(result.files);
  }

  function removeFile(index: number) {
    const next = selectedFiles.filter((_, idx) => idx !== index);
    setSelectedFiles(next);
    setClientError(null);
    syncInputFiles(next);
  }

  const displayError = clientError ?? error;

  return (
    <div className={cn("space-y-2", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-ink-900"
        >
          {label}
        </label>
      )}

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => {
          if (!disabled) inputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsDragging(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          if (!disabled && e.dataTransfer.files.length > 0) {
            applyFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          isDragging
            ? "border-primary bg-primary-soft/60"
            : displayError
              ? "border-danger bg-danger-soft/30"
              : "border-slate-300 bg-secondary hover:border-primary/60 hover:bg-primary-soft/20",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          name={name}
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          tabIndex={-1}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              applyFiles(e.target.files);
            }
          }}
          className="sr-only"
        />

        <span className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <UploadCloud className="h-5 w-5" aria-hidden="true" />
        </span>

        <p className="text-sm font-semibold text-ink-900">
          Seret &amp; lepas berkas di sini
        </p>
        <p className="mt-0.5 text-xs text-ink-500">
          atau klik untuk memilih berkas
        </p>

        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) inputRef.current?.click();
          }}
          className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-4 text-xs font-semibold text-ink-900 shadow-2xs transition-colors hover:bg-slate-50 disabled:pointer-events-none"
        >
          Pilih Berkas
        </button>

        <p className="mt-3 text-[11px] text-ink-500">
          {formatsLabel} · Maksimal {maxSizeMb} MB
        </p>
      </div>

      {selectedFiles.length > 0 && (
        <ul className="space-y-1.5">
          {selectedFiles.map((file, idx) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-ink-900">
                  {file.name}
                </span>
                <span className="shrink-0 text-[11px] text-ink-500">
                  {formatFileSize(file.size)}
                </span>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeFile(idx)}
                aria-label={`Hapus berkas ${file.name}`}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-500 hover:bg-slate-100 hover:text-danger disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {displayError && <p className="text-xs text-danger">{displayError}</p>}
    </div>
  );
}
