"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FundraiserApplicationStatus } from "@prisma/client";
import { AlertCircle, Clock, HeartHandshake } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  FUNDRAISER_APPLICATION_STATUS_META,
  FUNDRAISER_REAPPLY_COOLDOWN_DAYS,
} from "@/config/fundraiser";
import {
  applyFundraiserAction,
  type FundraiserActionState,
} from "@/features/fundraisers/actions/fundraiser-actions";
import type { FundraiserApplicationRecord } from "@/features/fundraisers/services/apply";
import { formatDate } from "@/lib/utils/format";

const INITIAL_STATE: FundraiserActionState = { status: "idle" };

export function FundraiserApplicationView({
  latestApplication,
}: {
  latestApplication: FundraiserApplicationRecord | null;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [motivation, setMotivation] = useState("");
  const [socialMediaUrl, setSocialMediaUrl] = useState("");
  const [nowMs] = useState(() => Date.now());
  const [state, action, pending] = useActionState(
    applyFundraiserAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      showToast({ message: state.message, variant: "success" });
      router.refresh();
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, router, showToast]);

  const isPending =
    latestApplication?.status === FundraiserApplicationStatus.PENDING;
  const isRejected =
    latestApplication?.status === FundraiserApplicationStatus.REJECTED;
  const cooldownUntil =
    isRejected && latestApplication?.reviewedAt
      ? new Date(
          new Date(latestApplication.reviewedAt).getTime() +
            FUNDRAISER_REAPPLY_COOLDOWN_DAYS * 24 * 60 * 60 * 1000,
        )
      : null;
  const isInCooldown =
    cooldownUntil !== null && cooldownUntil.getTime() > nowMs;

  return (
    <div className="space-y-4">
      <Card className="space-y-2.5 p-4">
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-5 w-5 text-primary" aria-hidden="true" />
          <h1 className="text-base font-bold text-ink-900">
            Relawan Fundraiser Kebaikan
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-ink-600">
          Bantu menyebarkan informasi program kebaikan secara sukarela melalui tautan referral unik dan pantau dampak donasi yang terhimpun secara transparan. Program relawan ini bersifat sukarela murni tanpa sistem imbalan atau potongan dana.
        </p>
      </Card>

      {latestApplication && (
        <Card className="space-y-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-700">
              Status Pengajuan Terakhir
            </span>
            <Badge
              variant={
                FUNDRAISER_APPLICATION_STATUS_META[latestApplication.status].variant
              }
            >
              {FUNDRAISER_APPLICATION_STATUS_META[latestApplication.status].label}
            </Badge>
          </div>

          {isPending && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Pengajuan Anda dikirim pada{" "}
                {formatDate(latestApplication.createdAt, "long")} dan sedang menunggu tinjauan admin.
              </span>
            </div>
          )}

          {isRejected && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Alasan Penolakan</p>
                <p>{latestApplication.rejectionReason ?? "-"}</p>
                <p className="mt-1 text-[11px]">
                  {isInCooldown && cooldownUntil
                    ? `Pengajuan ulang tersedia mulai ${formatDate(cooldownUntil, "long")}.`
                    : "Masa jeda telah berakhir. Anda dapat mengajukan ulang pendaftaran fundraiser."}
                </p>
              </div>
            </div>
          )}
        </Card>
      )}

      {!isPending && !isInCooldown && (
        <Card className="space-y-4 p-4">
          <h2 className="text-sm font-bold text-ink-900">
            Formulir Pendaftaran Relawan Fundraiser
          </h2>

          <form action={action} className="space-y-3.5">
            <Textarea
              label="Motivasi Bergabung"
              name="motivation"
              rows={4}
              required
              minLength={20}
              maxLength={500}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              error={state.fieldErrors?.motivation}
              placeholder="Ceritakan alasan dan rencana Anda membantu menyebarkan program kebaikan (min. 20 karakter)"
            />

            <Input
              label="Tautan Media Sosial / Komunitas (Opsional)"
              name="socialMediaUrl"
              type="url"
              value={socialMediaUrl}
              onChange={(e) => setSocialMediaUrl(e.target.value)}
              error={state.fieldErrors?.socialMediaUrl}
              placeholder="https://instagram.com/akunanda"
            />

            {state.status === "error" && state.message && (
              <p className="text-xs text-danger">{state.message}</p>
            )}

            <Button type="submit" fullWidth loading={pending}>
              Kirim Pengajuan Fundraiser
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
