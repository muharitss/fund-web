"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  updatePersonalCampaignAction,
  type FundraiserActionState,
} from "@/features/fundraisers/actions/fundraiser-actions";

const INITIAL_STATE: FundraiserActionState = { status: "idle" };

export function PersonalCampaignEditor({
  referralId,
  customTitle,
  personalStory,
  personalTarget,
  isPublished,
  moderatedNote,
  onClose,
}: {
  referralId: string;
  customTitle: string | null;
  personalStory: string | null;
  personalTarget: string | null;
  isPublished: boolean;
  moderatedNote: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const isBlockedByAdmin = !isPublished && moderatedNote !== null;
  const [title, setTitle] = useState(customTitle ?? "");
  const [story, setStory] = useState(personalStory ?? "");
  const [target, setTarget] = useState(personalTarget ?? "");
  const [published, setPublished] = useState(isPublished);
  const [state, action, pending] = useActionState(
    updatePersonalCampaignAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      showToast({ message: state.message, variant: "success" });
      onClose();
      router.refresh();
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, onClose, router, showToast]);

  return (
    <form
      action={action}
      className="space-y-2.5 rounded-lg border border-border-subtle bg-secondary p-3"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-900">
          <Pencil className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Kustomisasi Kampanye Personal</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center px-2 text-[11px] font-semibold text-ink-500 hover:text-ink-900"
        >
          Tutup
        </button>
      </div>

      {moderatedNote && (
        <p className="rounded bg-amber-50 p-2 text-[11px] text-amber-900">
          Catatan admin: {moderatedNote}
        </p>
      )}

      <input type="hidden" name="referralId" value={referralId} />
      <Input
        label="Judul Ajakan (maks. 100 karakter)"
        name="customTitle"
        maxLength={100}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Contoh: Ayo Bantu Beasiswa Santri Pelosok"
      />
      <Textarea
        label="Cerita Ajakan Pribadi (maks. 600 karakter)"
        name="personalStory"
        rows={3}
        maxLength={600}
        value={story}
        onChange={(e) => setStory(e.target.value)}
        placeholder="Ceritakan alasan Anda mengajak sahabat ikut berdonasi..."
      />
      <Input
        label="Target Penggalangan Pribadi (Rp, opsional)"
        name="personalTarget"
        type="number"
        min={10000}
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        placeholder="Contoh: 2500000"
      />
      <label
        className={`flex min-h-11 items-center gap-2 text-xs text-ink-700${isBlockedByAdmin ? " cursor-not-allowed opacity-60" : ""}`}
      >
        <input
          type="checkbox"
          name="isPublished"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
          disabled={isBlockedByAdmin}
          className="h-4 w-4 rounded border-border-subtle text-primary"
        />
        <span>
          Tampilkan halaman kampanye personal ke publik
          {isBlockedByAdmin ? " (dinonaktifkan admin)" : ""}
        </span>
      </label>

      {state.status === "error" && state.message && (
        <p className="text-xs text-danger">{state.message}</p>
      )}

      <Button type="submit" size="sm" fullWidth loading={pending}>
        Simpan Kampanye Personal
      </Button>
    </form>
  );
}
