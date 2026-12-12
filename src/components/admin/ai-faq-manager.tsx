"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  archiveAiFaqAction,
  createAiFaqAction,
  publishAiFaqAction,
  type KnowledgeActionState,
} from "@/features/ai-assistant/actions/knowledge-actions";

const INITIAL_STATE: KnowledgeActionState = { status: "idle" };

export function AIFaqManager({
  faqs,
}: {
  faqs: Array<{
    id: string;
    question: string;
    answer: string;
    category: AIKnowledgeCategory;
    sourceReference: string | null;
    status: AIKnowledgeStatus;
    sortOrder: number;
  }>;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createAiFaqAction,
    INITIAL_STATE,
  );
  const [rowPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">Tambah FAQ AI Assistant</h3>
        <form action={formAction} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Kategori"
              name="category"
              options={Object.values(AIKnowledgeCategory).map((c) => ({
                value: c,
                label: c,
              }))}
            />
            <Input
              label="Rujukan Sumber"
              name="sourceReference"
              placeholder="Wajib untuk kategori keagamaan saat terbit"
            />
            <Input label="Urutan" name="sortOrder" type="number" defaultValue={0} min={0} />
          </div>
          <Input label="Pertanyaan" name="question" required />
          <Textarea label="Jawaban" name="answer" rows={3} required />
          <div className="flex flex-wrap items-center gap-3">
            <Select
              label="Status"
              name="status"
              defaultValue={AIKnowledgeStatus.DRAFT}
              options={[
                { value: AIKnowledgeStatus.DRAFT, label: "Draft" },
                { value: AIKnowledgeStatus.PUBLISHED, label: "Terbitkan" },
              ]}
            />
          </div>
          {state.status !== "idle" && state.message && (
            <p className={state.status === "success" ? "text-xs text-emerald-700" : "text-xs text-danger"}>
              {state.message}
            </p>
          )}
          <Button type="submit" size="sm" loading={isPending}>
            Simpan FAQ
          </Button>
        </form>
      </Card>

      {msg && <p className="text-xs text-ink-700">{msg}</p>}

      <div className="space-y-2.5">
        {faqs.map((faq) => (
          <Card key={faq.id} className="space-y-2 p-3.5 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-ink-900">{faq.question}</p>
                <p className="text-ink-500">
                  {faq.category} {faq.sourceReference ? `· Sumber: ${faq.sourceReference}` : ""}
                </p>
              </div>
              <StatusBadge status={faq.status} />
            </div>
            <p className="text-ink-700">{faq.answer}</p>
            <div className="flex gap-2">
              {faq.status !== AIKnowledgeStatus.PUBLISHED && (
                <Button
                  type="button"
                  size="sm"
                  disabled={rowPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await publishAiFaqAction(faq.id);
                      setMsg(res.message);
                      if (res.ok) router.refresh();
                    })
                  }
                >
                  Terbitkan
                </Button>
              )}
              {faq.status !== AIKnowledgeStatus.ARCHIVED && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={rowPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await archiveAiFaqAction(faq.id);
                      setMsg(res.message);
                      if (res.ok) router.refresh();
                    })
                  }
                >
                  Arsipkan
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
