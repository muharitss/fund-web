"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { ArticleStatus } from "@prisma/client";
import { setArticleArchived } from "@/features/articles/services/archive-article";
import { createAdminArticle } from "@/features/articles/services/create-article";
import {
  createArticleCategory,
  deleteArticleCategory,
  updateArticleCategory,
} from "@/features/articles/services/manage-categories";
import {
  publishArticle,
  unpublishArticle,
} from "@/features/articles/services/publish-article";
import { updateAdminArticle } from "@/features/articles/services/update-article";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface ArticleActionState {
  status: "idle" | "success" | "error";
  message?: string;
  warning?: string;
  createdId?: string;
}

function revalidateArticlePaths() {
  revalidatePath("/admin/artikel");
  revalidatePath("/kabar");
  revalidatePath("/");
}

export async function saveArticleAction(
  _prev: ArticleActionState,
  formData: FormData,
): Promise<ArticleActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const articleId = String(formData.get("articleId") ?? "").trim();
  const rawPublishedAt = String(formData.get("publishedAt") ?? "").trim();

  const payload = {
    title: formData.get("title"),
    slug: formData.get("slug") ?? "",
    excerpt: formData.get("excerpt"),
    content: formData.get("content"),
    categoryId: formData.get("categoryId"),
    coverImageUrl: formData.get("coverImageUrl"),
    coverImagePublicId: formData.get("coverImagePublicId") ?? undefined,
    authorName: formData.get("authorName"),
    sourceNote: formData.get("sourceNote") ?? undefined,
    isFeatured: formData.get("isFeatured") === "on",
    status:
      formData.get("status") === ArticleStatus.PUBLISHED
        ? ArticleStatus.PUBLISHED
        : ArticleStatus.DRAFT,
    publishedAt: rawPublishedAt ? rawPublishedAt : null,
  };

  if (articleId) {
    const res = await updateAdminArticle(actor, articleId, payload, {
      ip: extractClientIp(hdrs),
    });
    if (!res.ok) return { status: "error", message: res.message };
    revalidateArticlePaths();
    revalidatePath(`/admin/artikel/${articleId}/edit`);
    return {
      status: "success",
      message: "Artikel berhasil diperbarui.",
      warning: res.warning,
    };
  }

  const res = await createAdminArticle(actor, payload, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { status: "error", message: res.message };
  revalidateArticlePaths();
  return {
    status: "success",
    message: "Artikel berhasil dibuat.",
    createdId: res.id,
  };
}

export async function toggleArticlePublishAction(
  articleId: string,
  publish: boolean,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const ip = extractClientIp(hdrs);
  const res = publish
    ? await publishArticle(actor, articleId, null, { ip })
    : await unpublishArticle(actor, articleId, { ip });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateArticlePaths();
  return {
    ok: true,
    message: publish ? "Artikel diterbitkan." : "Artikel dikembalikan ke Draft.",
  };
}

export async function toggleArticleArchiveAction(
  articleId: string,
  archive: boolean,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await setArticleArchived(actor, articleId, archive, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateArticlePaths();
  return {
    ok: true,
    message: archive ? "Artikel diarsipkan." : "Artikel dipulihkan dari arsip.",
  };
}

export async function createArticleCategoryAction(
  _prev: ArticleActionState,
  formData: FormData,
): Promise<ArticleActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await createArticleCategory(
    actor,
    { name: formData.get("name"), sortOrder: formData.get("sortOrder") ?? 0 },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) return { status: "error", message: res.message };
  revalidateArticlePaths();
  return { status: "success", message: "Kategori artikel ditambahkan." };
}

export async function updateArticleCategoryAction(
  categoryId: string,
  name: string,
  sortOrder: number,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await updateArticleCategory(
    actor,
    categoryId,
    { name, sortOrder },
    { ip: extractClientIp(hdrs) },
  );
  if (!res.ok) return { ok: false, message: res.message };
  revalidateArticlePaths();
  return { ok: true, message: "Kategori diperbarui." };
}

export async function deleteArticleCategoryAction(
  categoryId: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await deleteArticleCategory(actor, categoryId, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateArticlePaths();
  return { ok: true, message: "Kategori dihapus." };
}
