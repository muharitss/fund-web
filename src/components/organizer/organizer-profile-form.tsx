"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { OrganizerType, VerificationStatus } from "@prisma/client";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { VERIFICATION_STATUS_META } from "@/config/program";
import {
  saveOrganizerProfileAction,
  type OrganizerActionState,
} from "@/features/organizers/actions/organizer-actions";
import type { OrganizerProfileRecord } from "@/features/organizers/services/organizer-profile";

const INITIAL_STATE: OrganizerActionState = { status: "idle" };

export interface OrganizerProfileFormProps {
  profile: OrganizerProfileRecord | null;
  redirectOnCreateTo?: string;
}

export function OrganizerProfileForm({
  profile,
  redirectOnCreateTo,
}: OrganizerProfileFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [state, action, pending] = useActionState(
    saveOrganizerProfileAction,
    INITIAL_STATE,
  );

  const isLocked = profile?.verificationStatus === VerificationStatus.SUBMITTED;
  const isIdentityLocked =
    isLocked || profile?.verificationStatus === VerificationStatus.APPROVED;
  const statusMeta = profile
    ? VERIFICATION_STATUS_META[profile.verificationStatus]
    : null;

  useEffect(() => {
    if (state.status === "success" && state.message) {
      showToast({ message: state.message, variant: "success" });
      if (!profile && redirectOnCreateTo) {
        router.push(redirectOnCreateTo);
      } else {
        router.refresh();
      }
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, profile, redirectOnCreateTo, router, showToast]);

  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink-900">
            {profile ? "Profil Organizer" : "Daftar sebagai Organizer"}
          </h2>
          <p className="text-xs text-ink-500">
            Isi informasi penanggung jawab atau lembaga tanpa mencantumkan NIK/nomor identitas dalam teks.
          </p>
        </div>
        {statusMeta && <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>}
      </div>

      {profile?.verificationStatus === VerificationStatus.SUBMITTED && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Profil sedang ditinjau oleh admin. Data dikunci sementara hingga proses verifikasi selesai.
          </span>
        </div>
      )}

      {profile?.verificationStatus === VerificationStatus.REJECTED &&
        profile.rejectionReason && (
          <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Verifikasi Ditolak</p>
              <p>{profile.rejectionReason}</p>
            </div>
          </div>
        )}

      {profile?.verificationStatus === VerificationStatus.APPROVED && (
        <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Akun organizer Anda terverifikasi. Anda dapat membuat dan mengajukan program donasi. Jenis dan nama resmi organizer dikunci setelah verifikasi.
          </span>
        </div>
      )}

      <form action={action} className="space-y-3.5">
        {profile && !isLocked && isIdentityLocked && (
          <>
            <input type="hidden" name="type" value={profile.type} />
            <input type="hidden" name="name" value={profile.name} />
          </>
        )}
        <Select
          label="Jenis Organizer"
          name="type"
          defaultValue={profile?.type ?? OrganizerType.INDIVIDUAL}
          disabled={isIdentityLocked}
          error={state.fieldErrors?.type}
          options={[
            { value: OrganizerType.INDIVIDUAL, label: "Perorangan" },
            { value: OrganizerType.INSTITUTION, label: "Lembaga / Yayasan" },
          ]}
        />

        <Input
          label="Nama Penanggung Jawab / Lembaga"
          name="name"
          defaultValue={profile?.name ?? ""}
          required
          minLength={3}
          maxLength={120}
          disabled={isIdentityLocked}
          error={state.fieldErrors?.name}
          placeholder="Contoh: Yayasan Cahaya Amanah"
        />

        <Textarea
          label="Deskripsi Profil & Aktivitas"
          name="description"
          rows={3}
          defaultValue={profile?.description ?? ""}
          required
          minLength={20}
          maxLength={1000}
          disabled={isLocked}
          error={state.fieldErrors?.description}
          placeholder="Jelaskan profil dan fokus kegiatan sosial Anda (min. 20 karakter)"
        />

        <Input
          label="Nomor Telepon / WhatsApp Aktif"
          name="phone"
          type="tel"
          defaultValue={profile?.phone ?? ""}
          required
          disabled={isLocked}
          error={state.fieldErrors?.phone}
          placeholder="Contoh: 081234567890"
        />

        <Textarea
          label="Alamat Lengkap"
          name="address"
          rows={2}
          defaultValue={profile?.address ?? ""}
          required
          minLength={10}
          maxLength={300}
          disabled={isLocked}
          error={state.fieldErrors?.address}
          placeholder="Alamat operasional saat ini"
        />

        <Input
          label="Situs Web (Opsional)"
          name="websiteUrl"
          type="url"
          defaultValue={profile?.websiteUrl ?? ""}
          disabled={isLocked}
          error={state.fieldErrors?.websiteUrl}
          placeholder="https://contoh.or.id"
        />

        {state.status === "error" && state.message && (
          <p className="text-xs text-danger">{state.message}</p>
        )}

        <Button type="submit" fullWidth disabled={isLocked} loading={pending}>
          {profile ? "Simpan Profil Organizer" : "Simpan & Lanjutkan"}
        </Button>
      </form>
    </Card>
  );
}
