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
  isHidden?: boolean;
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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [createTitle, setCreateTitle] = useState("");
  const [createContent, setCreateContent] = useState("");
  const [createFormKey, setCreateFormKey] = useState(0);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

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
      setCreateTitle("");
      setCreateContent("");
      setCreateFormKey((prev) => prev + 1);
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
      setConfirmDeleteId(null);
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

        <form key={createFormKey} action={createAction} className="space-y-3">
          <input type="hidden" name="programId" value={programId} />
          <Input
            label="Judul Kabar"
            name="title"
            required
            minLength={5}
            maxLength={120}
            value={createTitle}
            onChange={(e) => setCreateTitle(e.target.value)}
            error={createState.fieldErrors?.title}
            placeholder="Contoh: Penyaluran Tahap 1 ke Wilayah Binaan"
          />
          <RichTextField
            label="Isi Kabar"
            name="content"
            rows={4}
            value={createContent}
            onChange={setCreateContent}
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
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    error={editState.fieldErrors?.title}
                  />
                  <RichTextField
                    label="Isi Kabar"
                    name="content"
                    rows={4}
                    value={editContent}
                    onChange={setEditContent}
                    error={editState.fieldErrors?.content}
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-ink-900">{item.title}</h3>
                        {item.isHidden && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-800">
                            Disembunyikan Admin
                          </span>
                        )}
                      </div>
                    </div>
                    {!item.isHidden && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            setEditingId(item.id);
                            setEditTitle(item.title);
                            setEditContent(item.rawContent);
                          }}
                          aria-label="Edit kabar"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <form action={deleteAction}>
                              <input type="hidden" name="programId" value={programId} />
                              <input type="hidden" name="updateId" value={item.id} />
                              <Button
                                type="submit"
                                size="sm"
                                variant="danger"
                                loading={deletePending}
                              >
                                Hapus
                              </Button>
                            </form>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={deletePending}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Batal
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label="Hapus kabar"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-danger hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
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
