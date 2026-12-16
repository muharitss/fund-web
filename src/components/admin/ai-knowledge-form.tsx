"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  saveKnowledgeEntryAction,
  type KnowledgeActionState,
} from "@/features/ai-assistant/actions/knowledge-actions";
import {
  detectManualNisabWarning,
  isReligiousAICategory,
} from "@/lib/validations/ai-knowledge";

const INITIAL_STATE: KnowledgeActionState = { status: "idle" };

export function AIKnowledgeForm({
  initial,
  prefill,
}: {
  initial?: {
    id: string;
    title: string;
    content: string;
    category: AIKnowledgeCategory;
    sourceReference: string | null;
    sourceUrl: string | null;
    status: AIKnowledgeStatus;
    isDemo: boolean;
  };
  prefill?: {
    title?: string;
    category?: AIKnowledgeCategory;
  };
}) {
  const router = useRouter();
  const [category, setCategory] = useState<AIKnowledgeCategory>(
    initial?.category ?? prefill?.category ?? AIKnowledgeCategory.ZAKAT,
  );
  const [content, setContent] = useState(initial?.content ?? "");
  const [state, formAction, isPending] = useActionState(
    saveKnowledgeEntryAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") {
      if (state.createdId) {
        router.push(`/admin/knowledge-base/${state.createdId}`);
      } else {
        router.refresh();
      }
    }
  }, [state, router]);

  const religious = isReligiousAICategory(category);
  const nisabWarning = detectManualNisabWarning(content);

  return (
    <Card>
      <form action={formAction} className="space-y-4">
        {initial && <input type="hidden" name="id" value={initial.id} />}

        <div className="rounded-lg border border-amber-200 bg-warning-soft/50 p-3 text-xs text-amber-900">
          <strong>Catatan Keamanan &amp; Kepatuhan Syariah:</strong> Hanya entri
          berstatus <code>PUBLISHED</code> yang digunakan AI Assistant. Konten
          keagamaan harus diverifikasi oleh pihak berkompeten di lembaga dan wajib
          memiliki rujukan sumber sebelum diterbitkan.
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Judul Pengetahuan (maks. 150 karakter)"
            name="title"
            defaultValue={initial?.title ?? prefill?.title ?? ""}
            required
          />
          <Select
            label="Kategori"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as AIKnowledgeCategory)}
            options={Object.values(AIKnowledgeCategory).map((c) => ({
              value: c,
              label: c,
            }))}
          />
        </div>

        <Textarea
          label="Isi Pengetahuan (maks. 5000 karakter)"
          name="content"
          rows={8}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />

        {nisabWarning && (
          <div className="flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{nisabWarning}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={
              religious
                ? "Rujukan Sumber (Wajib untuk terbit pada kategori keagamaan)"
                : "Rujukan Sumber (Opsional)"
            }
            name="sourceReference"
            defaultValue={initial?.sourceReference ?? ""}
            placeholder="Contoh: BAZNAS RI / Fatwa MUI No. 3 Tahun 2003"
          />
          <Input
            label="URL Sumber (Opsional, harus https://)"
            name="sourceUrl"
            defaultValue={initial?.sourceUrl ?? ""}
            placeholder="https://..."
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Status"
            name="status"
            defaultValue={initial?.status ?? AIKnowledgeStatus.DRAFT}
            options={[
              { value: AIKnowledgeStatus.DRAFT, label: "Draft (Belum dipakai AI)" },
              { value: AIKnowledgeStatus.PUBLISHED, label: "Terbit (Dipakai AI)" },
            ]}
          />
          <label className="flex items-center gap-2 pt-6 text-xs text-ink-700">
            <input
              type="checkbox"
              name="isDemo"
              defaultChecked={initial?.isDemo ?? false}
              className="h-4 w-4"
            />
            <span>Tandai sebagai data contoh/demo</span>
          </label>
        </div>

        {state.status !== "idle" && state.message && (
          <p
            className={
              state.status === "success"
                ? "text-xs font-medium text-emerald-700"
                : "text-xs font-medium text-danger"
            }
          >
            {state.message}
          </p>
        )}

        <Button type="submit" loading={isPending}>
          {initial ? "Simpan Perubahan" : "Simpan Knowledge Base"}
        </Button>
      </form>
    </Card>
  );
}
