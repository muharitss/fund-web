"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArticleStatus } from "@prisma/client";
import { Upload } from "lucide-react";
import { RichTextField } from "@/components/program/rich-text-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  saveArticleAction,
  type ArticleActionState,
} from "@/features/articles/actions/admin-article-actions";

const INITIAL_STATE: ArticleActionState = { status: "idle" };

export interface ArticleFormProps {
  categories: Array<{ id: string; name: string }>;
  cloudinaryEnabled: boolean;
  initial?: {
    id: string;
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    categoryId: string;
    coverImageUrl: string;
    coverImagePublicId: string | null;
    authorName: string;
    sourceNote: string | null;
    isFeatured: boolean;
    status: ArticleStatus;
    publishedAt: string;
  };
}

export function ArticleForm({
  categories,
  cloudinaryEnabled,
  initial,
}: ArticleFormProps) {
  const router = useRouter();
  const [coverUrl, setCoverUrl] = useState(
    initial?.coverImageUrl ?? "/images/placeholder-cover.svg",
  );
  const [coverPublicId, setCoverPublicId] = useState(
    initial?.coverImagePublicId ?? "",
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [state, formAction, isPending] = useActionState(
    saveArticleAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") {
      if (state.createdId) {
        router.push(`/admin/artikel/${state.createdId}/edit`);
      } else {
        router.refresh();
      }
    }
  }, [state, router]);

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/articles/upload-cover", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        secureUrl?: string;
        publicId?: string;
        error?: string;
      };
      if (!res.ok || !data.secureUrl) {
        setUploadError(data.error ?? "Gagal mengunggah sampul.");
        return;
      }
      setCoverUrl(data.secureUrl);
      setCoverPublicId(data.publicId ?? "");
    } catch {
      setUploadError("Gagal menghubungi server unggahan.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <form action={formAction} className="space-y-4">
        {initial && <input type="hidden" name="articleId" value={initial.id} />}
        <input type="hidden" name="coverImagePublicId" value={coverPublicId} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Judul Artikel (10–150 karakter)"
            name="title"
            defaultValue={initial?.title ?? ""}
            required
          />
          <Input
            label="Slug URL (opsional, otomatis dari judul jika kosong)"
            name="slug"
            defaultValue={initial?.slug ?? ""}
            placeholder="edukasi-zakat-penghasilan"
          />
          <Select
            label="Kategori"
            name="categoryId"
            defaultValue={initial?.categoryId ?? categories[0]?.id ?? ""}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Input
            label="Nama Penulis"
            name="authorName"
            defaultValue={initial?.authorName ?? "Tim Redaksi"}
            required
          />
        </div>

        <Textarea
          label="Ringkasan (maks. 200 karakter)"
          name="excerpt"
          rows={2}
          defaultValue={initial?.excerpt ?? ""}
          required
        />

        <RichTextField
          label="Isi Artikel (min. 100 karakter)"
          name="content"
          initialValue={initial?.content ?? ""}
          rows={10}
        />

        <div className="space-y-2 rounded-lg border border-border-subtle bg-slate-50 p-3">
          <Input
            label="URL Gambar Sampul (https:// atau /images/...)"
            name="coverImageUrl"
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
            required
          />
          {cloudinaryEnabled ? (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {uploading ? "Mengunggah..." : "Unggah Sampul (JPEG/PNG/WebP maks. 3 MB)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={handleCoverUpload}
              />
            </label>
          ) : (
            <p className="text-[11px] text-ink-500">
              Unggah file sampul dinonaktifkan karena Cloudinary belum dikonfigurasi;
              isi URL gambar valid di kolom atas.
            </p>
          )}
          {uploadError && <p className="text-xs text-danger">{uploadError}</p>}
        </div>

        <Textarea
          label="Catatan Sumber / Rujukan (Disarankan untuk konten keagamaan)"
          name="sourceNote"
          rows={2}
          defaultValue={initial?.sourceNote ?? ""}
          placeholder="Contoh: Fatwa MUI No. 3 Tahun 2003, QS. At-Taubah: 103..."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Status Publikasi"
            name="status"
            defaultValue={initial?.status ?? ArticleStatus.DRAFT}
            options={[
              { value: ArticleStatus.DRAFT, label: "Draft" },
              { value: ArticleStatus.PUBLISHED, label: "Terbitkan / Jadwalkan" },
            ]}
          />
          <Input
            label="Jadwal Terbit (opsional, tanggal mendatang = terjadwal)"
            name="publishedAt"
            type="datetime-local"
            defaultValue={initial?.publishedAt ?? ""}
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-ink-700">
          <input
            type="checkbox"
            name="isFeatured"
            defaultChecked={initial?.isFeatured ?? false}
            className="h-4 w-4"
          />
          <span>
            Jadikan Artikel Unggulan aktif (otomatis melepas unggulan sebelumnya)
          </span>
        </label>

        {state.status !== "idle" && state.message && (
          <div className="space-y-1 text-xs">
            <p
              className={
                state.status === "success"
                  ? "font-medium text-emerald-700"
                  : "font-medium text-danger"
              }
            >
              {state.message}
            </p>
            {state.warning && (
              <p className="rounded bg-warning-soft p-2 text-amber-900">
                {state.warning}
              </p>
            )}
          </div>
        )}

        <Button type="submit" loading={isPending}>
          {initial ? "Simpan Perubahan Artikel" : "Buat Artikel"}
        </Button>
      </form>
    </Card>
  );
}
