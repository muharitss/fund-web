"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { OrganizerType, VerificationStatus } from "@prisma/client";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { VERIFICATION_STATUS_META } from "@/config/program";
import {
  saveOrganizerProfileAction,
  type OrganizerActionState,
} from "@/features/organizers/actions/organizer-actions";
import type { OrganizerProfileRecord } from "@/features/organizers/services/organizer-profile";
import { useActionFeedback } from "@/hooks/use-action-feedback";

const INITIAL_STATE: OrganizerActionState = { status: "idle" };

function toFormValues(profile: OrganizerProfileRecord | null) {
  return {
    type: profile?.type ?? OrganizerType.INDIVIDUAL,
    name: profile?.name ?? "",
    description: profile?.description ?? "",
    phone: profile?.phone ?? "",
    address: profile?.address ?? "",
    websiteUrl: profile?.websiteUrl ?? "",
  };
}

export interface OrganizerProfileFormProps {
  profile: OrganizerProfileRecord | null;
  redirectOnCreateTo?: string;
}

export function OrganizerProfileForm({
  profile,
  redirectOnCreateTo,
}: OrganizerProfileFormProps) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    saveOrganizerProfileAction,
    INITIAL_STATE,
  );
  const [form, setForm] = useState(() => toFormValues(profile));
  const profileSyncKey = profile
    ? `${profile.id}:${new Date(profile.updatedAt).getTime()}`
    : "new";
  const prevSyncKeyRef = useRef(profileSyncKey);

  useEffect(() => {
    if (prevSyncKeyRef.current !== profileSyncKey) {
      prevSyncKeyRef.current = profileSyncKey;
      setForm(toFormValues(profile));
    }
  }, [profileSyncKey, profile]);

  useActionFeedback(state, {
    onSuccess: () => {
      if (!profile && redirectOnCreateTo) {
        router.push(redirectOnCreateTo);
      }
    },
  });

  const isLocked = profile?.verificationStatus === VerificationStatus.SUBMITTED;
  const isIdentityLocked =
    isLocked || profile?.verificationStatus === VerificationStatus.APPROVED;
  const statusMeta = profile
    ? VERIFICATION_STATUS_META[profile.verificationStatus]
    : null;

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
          value={form.type}
          onChange={(e) =>
            setForm((prev) => ({
              ...prev,
              type: e.target.value as OrganizerType,
            }))
          }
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
          value={form.name}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, name: e.target.value }))
          }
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
          value={form.description}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, description: e.target.value }))
          }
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
          value={form.phone}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, phone: e.target.value }))
          }
          required
          disabled={isLocked}
          error={state.fieldErrors?.phone}
          placeholder="Contoh: 081234567890"
        />

        <Textarea
          label="Alamat Lengkap"
          name="address"
          rows={2}
          value={form.address}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, address: e.target.value }))
          }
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
          value={form.websiteUrl}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, websiteUrl: e.target.value }))
          }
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
