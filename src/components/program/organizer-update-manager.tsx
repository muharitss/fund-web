"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { SafeImage } from "@/components/shared/safe-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { PROGRAM_UPDATE_MAX_IMAGES } from "@/config/program";
import {
  createProgramUpdateAction,
  deleteProgramUpdateAction,
  editProgramUpdateAction,
  type OrganizerProgramActionState,
} from "@/features/programs/actions/organizer-program-actions";
import { formatDate } from "@/lib/utils/format";
import { RichTextField } from "./rich-text-field";

const INITIAL_STATE: OrganizerProgramActionState = { status: "idle" };

export interface OrganizerUpdateItem {
  id: string;
  title: string;
  rawContent: string;
  contentHtml: string;
  imageUrls: string[];
  publishedAt: Date;
}

export function OrganizerUpdateManager({
  programId,
  updates,
  canUploadImages,
}: {
  programId: string;
  updates: OrganizerUpdateItem[];
  canUploadImages: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);

  const [createState, createAction, createPending] = useActionState(
    createProgramUpdateAction,
    INITIAL_STATE,
  );
  const [editState, editAction, editPending] = useActionState(
    editProgramUpdateAction,
    INITIAL_STATE,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteProgramUpdateAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (createState.status === "success" && createState.message) {
      showToast({ message: createState.message, variant: "success" });
      router.refresh();
    } else if (createState.status === "error" && createState.message) {
      showToast({ message: createState.message, variant: "error" });
    }
  }, [createState, router, showToast]);

  useEffect(() => {
    if (editState.status === "success" && editState.message) {
      showToast({ message: editState.message, variant: "success" });
      setEditingId(null);
      router.refresh();
    } else if (editState.status === "error" && editState.message) {
      showToast({ message: editState.message, variant: "error" });
    }
  }, [editState, router, showToast]);

  useEffect(() => {
    if (deleteState.status === "success" && deleteState.message) {
      showToast({ message: deleteState.message, variant: "success" });
      router.refresh();
    } else if (deleteState.status === "error" && deleteState.message) {
      showToast({ message: deleteState.message, variant: "error" });
    }
  }, [deleteState, router, showToast]);

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink-900">Tambah Kabar Terbaru</h2>
        </div>

        <form action={createAction} className="space-y-3">
          <input type="hidden" name="programId" value={programId} />
          <Input
            label="Judul Kabar"
            name="title"
            required
            minLength={5}
            maxLength={120}
            error={createState.fieldErrors?.title}
            placeholder="Contoh: Penyaluran Tahap 1 ke Wilayah Binaan"
          />
          <RichTextField
            label="Isi Kabar"
            name="content"
            rows={4}
            error={createState.fieldErrors?.content}
            placeholder="<p>Ceritakan perkembangan penyaluran atau kondisi terbaru (min. 20 karakter)...</p>"
          />
          {canUploadImages && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-ink-900">
                Foto Pendukung (Opsional, maks. {PROGRAM_UPDATE_MAX_IMAGES} foto, maks. 3 MB/foto)
              </p>
              <input
                type="file"
                name="images"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="block w-full text-xs text-ink-700 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-subtle file:bg-slate-50 file:px-3 file:text-xs file:font-semibold file:text-ink-900 hover:file:bg-slate-100"
              />
            </div>
          )}
          <Button type="submit" fullWidth loading={createPending}>
            Terbitkan Kabar
          </Button>
        </form>
      </Card>

      {updates.length === 0 ? (
        <EmptyState
          title="Belum ada kabar program"
          description="Tambahkan kabar terbaru agar donatur dapat mengikuti perkembangan program."
        />
      ) : (
        <div className="space-y-3">
          {updates.map((item) => (
            <Card key={item.id} className="space-y-3 p-4">
              {editingId === item.id ? (
                <form action={editAction} className="space-y-3">
                  <input type="hidden" name="programId" value={programId} />
                  <input type="hidden" name="updateId" value={item.id} />
                  <Input
                    label="Judul Kabar"
                    name="title"
                    required
                    minLength={5}
                    maxLength={120}
                    defaultValue={item.title}
                  />
                  <RichTextField
                    label="Isi Kabar"
                    name="content"
                    rows={4}
                    initialValue={item.rawContent}
                  />
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" loading={editPending}>
                      Simpan
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingId(null)}
                    >
                      Batal
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-500">
                        {formatDate(item.publishedAt, "long")}
                      </p>
                      <h3 className="text-sm font-bold text-ink-900">{item.title}</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(item.id)}
                        aria-label="Edit kabar"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <form action={deleteAction}>
                        <input type="hidden" name="programId" value={programId} />
                        <input type="hidden" name="updateId" value={item.id} />
                        <button
                          type="submit"
                          disabled={deletePending}
                          aria-label="Hapus kabar"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-danger hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>
                    </div>
                  </div>
                  {item.imageUrls.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {item.imageUrls.map((src, idx) => (
                        <div
                          key={`${item.id}-${idx}`}
                          className="relative aspect-video overflow-hidden rounded-lg bg-slate-100"
                        >
                          <SafeImage
                            src={src}
                            alt={`${item.title} ${idx + 1}`}
                            fill
                            sizes="200px"
                            className="object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <div
                    className="article-prose text-sm"
                    dangerouslySetInnerHTML={{ __html: item.contentHtml }}
                  />
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
