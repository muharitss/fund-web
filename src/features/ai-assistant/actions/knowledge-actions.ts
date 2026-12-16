"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { AIKnowledgeCategory, AIKnowledgeStatus } from "@prisma/client";
import {
  archiveAiFaq,
  archiveKnowledgeEntry,
} from "@/features/ai-assistant/services/knowledge/archive";
import {
  createAiFaq,
  createKnowledgeEntry,
} from "@/features/ai-assistant/services/knowledge/create";
import {
  publishAiFaq,
  publishKnowledgeEntry,
} from "@/features/ai-assistant/services/knowledge/publish";
import { updateKnowledgeEntry } from "@/features/ai-assistant/services/knowledge/update";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface KnowledgeActionState {
  status: "idle" | "success" | "error";
  message?: string;
  createdId?: string;
}

export async function saveKnowledgeEntryAction(
  _prev: KnowledgeActionState,
  formData: FormData,
): Promise<KnowledgeActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const id = String(formData.get("id") ?? "").trim();
  const payload = {
    title: formData.get("title"),
    content: formData.get("content"),
    category: formData.get("category") as AIKnowledgeCategory,
    sourceReference: formData.get("sourceReference") ?? undefined,
    sourceUrl: formData.get("sourceUrl") ?? undefined,
    status:
      formData.get("status") === AIKnowledgeStatus.PUBLISHED
        ? AIKnowledgeStatus.PUBLISHED
        : AIKnowledgeStatus.DRAFT,
    isDemo: formData.get("isDemo") === "on",
  };

  if (id) {
    const res = await updateKnowledgeEntry(actor, id, payload, {
      ip: extractClientIp(hdrs),
    });
    if (!res.ok) return { status: "error", message: res.message };
    revalidatePath("/admin/knowledge-base");
    revalidatePath(`/admin/knowledge-base/${id}`);
    return { status: "success", message: "Entri knowledge base diperbarui." };
  }

  const res = await createKnowledgeEntry(actor, payload, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { status: "error", message: res.message };
  revalidatePath("/admin/knowledge-base");
  return {
    status: "success",
    message: "Entri knowledge base dibuat.",
    createdId: res.id,
  };
}

export async function publishKnowledgeEntryAction(
  id: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await publishKnowledgeEntry(actor, id, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidatePath("/admin/knowledge-base");
  revalidatePath(`/admin/knowledge-base/${id}`);
  return { ok: true, message: "Entri dipublikasikan dan siap dipakai AI Assistant." };
}

export async function archiveKnowledgeEntryAction(
  id: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await archiveKnowledgeEntry(actor, id, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidatePath("/admin/knowledge-base");
  revalidatePath(`/admin/knowledge-base/${id}`);
  return { ok: true, message: "Entri diarsipkan." };
}

export async function createAiFaqAction(
  _prev: KnowledgeActionState,
  formData: FormData,
): Promise<KnowledgeActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await createAiFaq(
    actor,
    {
      question: formData.get("question"),
      answer: formData.get("answer"),
      category: formData.get("category"),
      sourceReference: formData.get("sourceReference") ?? undefined,
      sortOrder: formData.get("sortOrder") ?? 0,
      status:
        formData.get("status") === AIKnowledgeStatus.PUBLISHED
          ? AIKnowledgeStatus.PUBLISHED
          : AIKnowledgeStatus.DRAFT,
      isDemo: formData.get("isDemo") === "on",
    },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) return { status: "error", message: res.message };
  revalidateTag("ai-faqs");
  revalidatePath("/admin/knowledge-base");
  return { status: "success", message: "FAQ AI berhasil disimpan." };
}

export async function publishAiFaqAction(
  id: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await publishAiFaq(actor, id, { ip: extractClientIp(hdrs) });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateTag("ai-faqs");
  revalidatePath("/admin/knowledge-base");
  return { ok: true, message: "FAQ dipublikasikan." };
}

export async function archiveAiFaqAction(
  id: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await archiveAiFaq(actor, id, { ip: extractClientIp(hdrs) });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateTag("ai-faqs");
  revalidatePath("/admin/knowledge-base");
  return { ok: true, message: "FAQ diarsipkan." };
}
