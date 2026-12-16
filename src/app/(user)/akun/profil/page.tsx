import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { NotificationPreferencesForm } from "@/components/account/notification-preferences-form";
import { PrivacyActionsCard } from "@/components/account/privacy-actions-card";
import { ProfileForm } from "@/components/account/profile-form";
import { getNotificationPreferences } from "@/features/notifications/services/preferences";
import { getUserProfile } from "@/features/users/services/get-user-profile";
import { requirePageUser } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profil Saya",
};

export default async function ProfilPage() {
  const sessionUser = await requirePageUser("/akun/profil");
  const [profile, preferences] = await Promise.all([
    getUserProfile(sessionUser.id),
    getNotificationPreferences(sessionUser.id),
  ]);
  if (!profile) {
    notFound();
  }

  const canUploadAvatar = isCloudinaryConfigured();

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center gap-2">
        <Link
          href="/akun"
          aria-label="Kembali ke halaman akun"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-ink-900">Profil Saya</h1>
          <p className="text-xs text-ink-500">
            Kelola informasi pribadi dan keamanan akun Anda.
          </p>
        </div>
      </div>

      <ProfileForm profile={profile} canUploadAvatar={canUploadAvatar} />
      <NotificationPreferencesForm initialPreferences={preferences} />
      <ChangePasswordForm />
      <PrivacyActionsCard />
    </div>
  );
}
