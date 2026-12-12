"use client";

import { useActionState, useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  updateProfileAction,
  uploadAvatarAction,
  type ProfileActionState,
} from "@/features/users/actions/profile-actions";
import type { UserProfileView } from "@/features/users/services/get-user-profile";

const INITIAL_STATE: ProfileActionState = { status: "idle" };

export interface ProfileFormProps {
  profile: UserProfileView;
  canUploadAvatar: boolean;
}

export function ProfileForm({ profile, canUploadAvatar }: ProfileFormProps) {
  const { showToast } = useToast();
  const [avatarUrl, setAvatarUrl] = useState(profile.image);

  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    INITIAL_STATE,
  );
  const [avatarState, avatarAction, avatarPending] = useActionState(
    uploadAvatarAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (profileState.status === "success" && profileState.message) {
      showToast({ message: profileState.message, variant: "success" });
    } else if (profileState.status === "error" && profileState.message) {
      showToast({ message: profileState.message, variant: "error" });
    }
  }, [profileState, showToast]);

  useEffect(() => {
    if (avatarState.status === "success") {
      if (avatarState.imageUrl) {
        setAvatarUrl(avatarState.imageUrl);
      }
      if (avatarState.message) {
        showToast({ message: avatarState.message, variant: "success" });
      }
    } else if (avatarState.status === "error" && avatarState.message) {
      showToast({ message: avatarState.message, variant: "error" });
    }
  }, [avatarState, showToast]);

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="flex items-center gap-3.5">
          <Avatar name={profile.name} src={avatarUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-900">Foto Profil</p>
            <p className="text-xs text-ink-500">
              {canUploadAvatar
                ? "Format JPEG, PNG, atau WebP (maks. 2 MB)."
                : "Foto profil menggunakan inisial nama Anda."}
            </p>
          </div>
        </div>

        {canUploadAvatar && (
          <form action={avatarAction} className="space-y-2.5 border-t border-border-subtle pt-3">
            <input
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Pilih foto profil"
              required
              className="block w-full text-xs text-ink-700 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-subtle file:bg-slate-50 file:px-3 file:text-xs file:font-semibold file:text-ink-900 hover:file:bg-slate-100"
            />
            {avatarState.status === "error" && avatarState.message && (
              <p className="text-xs text-danger">{avatarState.message}</p>
            )}
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={avatarPending}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Unggah Foto</span>
            </Button>
          </form>
        )}
      </Card>

      <Card className="space-y-4 p-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-ink-900">Data Diri</h2>
          <p className="text-xs text-ink-500">
            Email akun tidak dapat diubah melalui halaman ini.
          </p>
        </div>

        <form action={profileAction} className="space-y-3.5">
          <Input
            label="Email"
            type="email"
            value={profile.email}
            disabled
            readOnly
          />

          <Input
            label="Nama Lengkap"
            name="name"
            defaultValue={profile.name ?? ""}
            required
            minLength={2}
            maxLength={100}
            error={profileState.fieldErrors?.name}
            placeholder="Masukkan nama lengkap"
          />

          <Input
            label="Nomor WhatsApp / Telepon"
            name="phone"
            type="tel"
            defaultValue={profile.phone ?? ""}
            error={profileState.fieldErrors?.phone}
            placeholder="Contoh: 081234567890"
          />

          <Textarea
            label="Alamat"
            name="address"
            rows={2}
            maxLength={300}
            defaultValue={profile.address ?? ""}
            error={profileState.fieldErrors?.address}
            placeholder="Alamat domisili Anda (opsional)"
          />

          <Textarea
            label="Bio Singkat"
            name="bio"
            rows={2}
            maxLength={300}
            defaultValue={profile.bio ?? ""}
            error={profileState.fieldErrors?.bio}
            placeholder="Ceritakan sedikit tentang Anda (opsional)"
          />

          {profileState.status === "error" && profileState.message && (
            <p className="text-xs text-danger">{profileState.message}</p>
          )}

          <Button type="submit" fullWidth loading={profilePending}>
            Simpan Perubahan
          </Button>
        </form>
      </Card>
    </div>
  );
}
