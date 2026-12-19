import type { Metadata } from "next";
import Link from "next/link";
import { FundraiserApplicationStatus } from "@prisma/client";
import { BellRing, Bookmark } from "lucide-react";
import { AccountHeader } from "@/components/account/account-header";
import { AdminAccountView } from "@/components/account/admin-account-view";
import { CategoryGrid } from "@/components/account/category-grid";
import { DonationSummaryCard } from "@/components/account/donation-summary-card";
import { FloatingActions } from "@/components/account/floating-actions";
import { FundraiserAccountView } from "@/components/account/fundraiser-account-view";
import { GuestState } from "@/components/account/guest-state";
import { NotificationsCard } from "@/components/account/notifications-card";
import { OrganizerAccountView } from "@/components/account/organizer-account-view";
import { RecentActivity } from "@/components/account/recent-activity";
import { RecommendedPrograms } from "@/components/account/recommended-programs";
import { AccountStats } from "@/components/account/stats";
import { SiteFooter } from "@/components/public/site-footer";
import type { BadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getAccountDashboardData } from "@/features/account/services/get-account-dashboard";
import {
  getAccountRoleContext,
  type AccountRoleContext,
} from "@/features/account/services/get-account-role-context";
import { getSuggestedFaqs } from "@/features/ai-assistant/services/get-suggested-faqs";
import {
  getUnreadNotificationCount,
  listUserNotifications,
} from "@/features/notifications/services/notifications";
import { getSiteSettings } from "@/features/settings/services/get-site-settings";
import { getCurrentUser } from "@/lib/auth/guards";
import { ORGANIZER_MEMBER_ROLE_LABELS } from "@/lib/validations/organizer-member";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Akun",
  description: "Kelola akun dan pantau riwayat kebaikan Anda.",
};

function getRoleBadge(context: AccountRoleContext): {
  label: string;
  variant: BadgeVariant;
} {
  switch (context.kind) {
    case "admin":
      return { label: context.subRoleLabel, variant: "primary" };
    case "organizer":
      return context.access
        ? {
            label: context.access.isOwner
              ? "Organizer Terverifikasi"
              : `Tim Organizer · ${ORGANIZER_MEMBER_ROLE_LABELS[context.access.memberRole]}`,
            variant: "success",
          }
        : { label: "Calon Organizer", variant: "warning" };
    case "fundraiser":
      return context.isInactiveProfile
        ? { label: "Fundraiser Nonaktif", variant: "warning" }
        : { label: "Relawan Fundraiser", variant: "primary" };
    case "user":
      return { label: "Donatur", variant: "neutral" };
  }
}

export default async function AkunLandingPage() {
  const currentUser = await getCurrentUser();
  const data = await getAccountDashboardData(currentUser);

  const suggestedFaqs = data.aiAvailable ? await getSuggestedFaqs(4) : [];

  if (data.kind === "guest" || !currentUser) {
    return (
      <div className="px-4 py-6">
        <GuestState />
        <FloatingActions
          whatsappHref={data.whatsappHref}
          aiAvailable={data.aiAvailable}
          suggestedFaqs={suggestedFaqs}
        />
      </div>
    );
  }

  const [notifications, unreadCount, roleContext, settings] =
    await Promise.all([
      listUserNotifications(data.user.id, 5),
      getUnreadNotificationCount(data.user.id),
      getAccountRoleContext(currentUser),
      getSiteSettings(),
    ]);

  const roleBadge = getRoleBadge(roleContext);

  const organizerLink =
    roleContext.kind === "user"
      ? roleContext.organizerProfileStatus
        ? { href: "/organizer/profil", label: "Status Organizer" }
        : roleContext.pendingTeamInviteCount > 0
          ? { href: "/organizer/tim", label: "Undangan Tim Organizer" }
          : { href: "/organizer/daftar", label: "Daftar Organizer" }
      : null;

  const fundraiserLink =
    roleContext.kind === "user"
      ? roleContext.hasInactiveFundraiserProfile
        ? { href: "/akun/fundraiser", label: "Status Fundraiser" }
        : roleContext.latestFundraiserAppStatus ===
            FundraiserApplicationStatus.PENDING
          ? { href: "/akun/fundraiser", label: "Status Pengajuan Fundraiser" }
          : { href: "/akun/fundraiser", label: "Daftar Fundraiser" }
      : null;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 px-4 py-4">
        <AccountHeader
          user={data.user}
          roleShortcuts={[]}
          roleBadge={roleBadge}
        />

        {roleContext.kind === "admin" && (
          <AdminAccountView
            context={roleContext}
            notifications={notifications}
            unreadCount={unreadCount}
            summary={data.summary}
          />
        )}

        {roleContext.kind === "organizer" && (
          <OrganizerAccountView
            context={roleContext}
            notifications={notifications}
            unreadCount={unreadCount}
            summary={data.summary}
            recentActivity={data.recentActivity}
          />
        )}

        {roleContext.kind === "fundraiser" && (
          <FundraiserAccountView
            context={roleContext}
            notifications={notifications}
            unreadCount={unreadCount}
            summary={data.summary}
            recentActivity={data.recentActivity}
          />
        )}

        {roleContext.kind === "user" && (
          <>
            <NotificationsCard items={notifications} unreadCount={unreadCount} />
            <DonationSummaryCard summary={data.summary} />
            <CategoryGrid />
            <Link
              href="/akun/tersimpan"
              className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-2.5">
                <Bookmark className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Program Tersimpan</span>
              </span>
              <span className="text-xs font-medium text-primary">Lihat →</span>
            </Link>
            <Link
              href="/akun/pengingat"
              className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-2.5">
                <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Pengingat Sedekah &amp; Haul Zakat</span>
              </span>
              <span className="text-xs font-medium text-primary">Atur →</span>
            </Link>
            {roleContext.pendingTeamInviteCount > 0 &&
              organizerLink?.href !== "/organizer/tim" && (
                <Link
                  href="/organizer/tim"
                  className="flex min-h-11 items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-emerald-100/70"
                >
                  <span>
                    Undangan Tim Operator ({roleContext.pendingTeamInviteCount})
                  </span>
                  <span className="text-xs font-medium text-primary">
                    Tinjau →
                  </span>
                </Link>
              )}
            {organizerLink && fundraiserLink && (
              <Card className="space-y-2.5 p-3.5">
                <p className="text-xs font-bold text-ink-900">
                  Bergabung Bersama Kami
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={organizerLink.href}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-3 text-center text-xs font-semibold text-ink-900 hover:bg-slate-50"
                  >
                    {organizerLink.label}
                  </Link>
                  <Link
                    href={fundraiserLink.href}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-white px-3 text-center text-xs font-semibold text-ink-900 hover:bg-slate-50"
                  >
                    {fundraiserLink.label}
                  </Link>
                </div>
              </Card>
            )}
            <AccountStats
              donationPaidCount={data.summary.donationPaidCount}
              supportedProgramsCount={data.summary.supportedProgramsCount}
            />
            <RecentActivity items={data.recentActivity} />
            <RecommendedPrograms items={data.recommendations} />
          </>
        )}

        {roleContext.kind !== "admin" && (
          <FloatingActions
            whatsappHref={data.whatsappHref}
            aiAvailable={data.aiAvailable}
            suggestedFaqs={suggestedFaqs}
          />
        )}
      </div>
      <SiteFooter settings={settings} />
    </div>
  );
}
