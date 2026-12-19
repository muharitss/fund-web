"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, ExternalLink, Link2, MousePointerClick, Pencil, Share2, Sparkles, Users, Wallet } from "lucide-react";
import { PersonalCampaignEditor } from "@/components/fundraiser/personal-campaign-editor";
import { ShareKitSheet } from "@/components/fundraiser/share-kit-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import {
  createProgramReferralAction,
  type FundraiserActionState,
} from "@/features/fundraisers/actions/fundraiser-actions";
import type { FundraiserDashboardData } from "@/features/fundraisers/services/get-fundraiser-stats";
import { formatRupiah } from "@/lib/utils/format";
import { buildFundraiserReferralPath } from "@/lib/utils/share-kit";

const INITIAL_STATE: FundraiserActionState = { status: "idle" };

export function FundraiserDashboard({
  data,
}: {
  data: FundraiserDashboardData;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [editingReferralId, setEditingReferralId] = useState<string | null>(null);
  const [shareKitReferralId, setShareKitReferralId] = useState<string | null>(null);
  const handleCloseEditor = useCallback(() => setEditingReferralId(null), []);
  const handleCloseShareKit = useCallback(() => setShareKitReferralId(null), []);
  const [state, action, pending] = useActionState(
    createProgramReferralAction,
    INITIAL_STATE,
  );

  const existingProgramIds = new Set(data.referrals.map((r) => r.programId));
  const unlinkedPrograms = data.availablePrograms.filter(
    (p) => !existingProgramIds.has(p.id),
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      showToast({ message: state.message, variant: "success" });
      router.refresh();
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, router, showToast]);

  function buildLink(slug: string, code: string, isPublished = true): string {
    const path = buildFundraiserReferralPath(slug, code, isPublished);
    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return path;
  }

  async function handleCopy(slug: string, code: string, isPublished = true) {
    const url = buildLink(slug, code, isPublished);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      showToast({ message: "Tautan referral disalin.", variant: "success" });
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      showToast({ message: "Gagal menyalin tautan.", variant: "error" });
    }
  }

  async function handleShare(
    title: string,
    slug: string,
    code: string,
    isPublished = true,
  ) {
    const url = buildLink(slug, code, isPublished);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
      }
    }
    await handleCopy(slug, code, isPublished);
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-1 p-4">
        <p className="text-xs text-ink-500">Relawan Fundraiser</p>
        <h1 className="text-base font-bold text-ink-900">
          {data.profile.displayName}
        </h1>
        <p className="text-xs text-ink-500">
          Kode Induk: <span className="font-mono font-semibold text-ink-900">{data.profile.referralCode}</span>
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2">
        <Card className="space-y-1 p-3">
          <div className="flex items-center gap-1 text-[11px] text-ink-500">
            <Wallet className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Terkumpul</span>
          </div>
          <p className="text-xs font-bold text-primary">
            {formatRupiah(data.totalPaidAmount)}
          </p>
        </Card>
        <Card className="space-y-1 p-3">
          <div className="flex items-center gap-1 text-[11px] text-ink-500">
            <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Donatur</span>
          </div>
          <p className="text-xs font-bold text-ink-900">{data.totalPaidDonors}</p>
        </Card>
        <Card className="space-y-1 p-3">
          <div className="flex items-center gap-1 text-[11px] text-ink-500">
            <MousePointerClick className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Klik</span>
          </div>
          <p className="text-xs font-bold text-ink-900">{data.totalClicks}</p>
        </Card>
      </div>

      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink-900">
            Buat Tautan Program
          </h2>
        </div>

        {data.availablePrograms.length === 0 ? (
          <p className="text-xs text-ink-500">
            Belum ada program aktif yang tersedia untuk dipromosikan.
          </p>
        ) : unlinkedPrograms.length === 0 ? (
          <p className="text-xs text-ink-500">
            Semua program aktif sudah memiliki tautan referral Anda.
          </p>
        ) : (
          <form action={action} className="space-y-3">
            <Select
              key={unlinkedPrograms.map((p) => p.id).join(",")}
              label="Pilih Program Aktif"
              name="programId"
              defaultValue={unlinkedPrograms[0]?.id ?? ""}
              options={unlinkedPrograms.map((p) => ({
                value: p.id,
                label: p.title,
              }))}
            />
            <Button type="submit" fullWidth loading={pending}>
              Buat Tautan Referral
            </Button>
          </form>
        )}
      </Card>

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-ink-900">
          Program yang Didukung ({data.referrals.length})
        </h2>

        {data.referrals.length === 0 ? (
          <EmptyState
            title="Belum ada tautan program"
            description="Pilih program aktif di atas untuk mendapatkan tautan referral unik."
          />
        ) : (
          data.referrals.map((ref) => {
            const isPublished = ref.isPublished !== false;
            const sharePath = buildFundraiserReferralPath(
              ref.programSlug,
              ref.code,
              isPublished,
            );
            return (
              <Card key={ref.referralId} className="space-y-2.5 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-ink-900">
                      {ref.customTitle ?? ref.programTitle}
                    </p>
                    <p className="truncate font-mono text-[11px] text-ink-500">
                      {sharePath}
                    </p>
                  </div>
                  <Badge variant={isPublished ? "success" : "danger"}>
                    {isPublished ? "Tayang" : "Nonaktif"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-ink-600">
                  <span>
                    <strong className="text-primary">{formatRupiah(ref.paidAmount)}</strong> ({ref.paidCount} donatur)
                  </span>
                  <span>{ref.clickCount} klik</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleCopy(ref.programSlug, ref.code, isPublished)}
                  >
                    {copiedCode === ref.code ? (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedCode === ref.code ? "Tersalin" : "Salin Tautan"}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      handleShare(
                        ref.customTitle ?? ref.programTitle,
                        ref.programSlug,
                        ref.code,
                        isPublished,
                      )
                    }
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Bagikan</span>
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      setEditingReferralId((cur) =>
                        cur === ref.referralId ? null : ref.referralId,
                      )
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Atur Kampanye</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => setShareKitReferralId(ref.referralId)}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Share Kit</span>
                  </Button>
                  {isPublished && (
                    <Link
                      href={sharePath}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Lihat Halaman</span>
                    </Link>
                  )}
                </div>
                {shareKitReferralId === ref.referralId && (
                  <ShareKitSheet
                    programTitle={ref.programTitle}
                    programSlug={ref.programSlug}
                    code={ref.code}
                    customTitle={ref.customTitle}
                    personalStory={ref.personalStory}
                    paidAmount={ref.paidAmount}
                    personalTarget={ref.personalTarget}
                    campaignUrl={buildLink(ref.programSlug, ref.code, isPublished)}
                    onClose={handleCloseShareKit}
                  />
                )}
                {editingReferralId === ref.referralId && (
                  <PersonalCampaignEditor
                    referralId={ref.referralId}
                    customTitle={ref.customTitle ?? null}
                    personalStory={ref.personalStory ?? null}
                    personalTarget={ref.personalTarget ?? null}
                    isPublished={ref.isPublished ?? true}
                    moderatedNote={ref.moderatedNote ?? null}
                    onClose={handleCloseEditor}
                  />
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
