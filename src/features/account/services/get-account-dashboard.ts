import "server-only";
import { Role } from "@prisma/client";
import {
  getRecentActivity,
  type RecentActivityItem,
} from "@/features/account/services/get-recent-activity";
import {
  getUserSummary,
  type UserDonationSummary,
} from "@/features/donations/services/get-user-summary";
import {
  getRecommendedPrograms,
  type RecommendedProgramItem,
} from "@/features/programs/services/get-recommendations";
import {
  getSiteSettings,
  sanitizeWhatsAppUrl,
} from "@/features/settings/services/get-site-settings";
import { isAIProviderAvailable } from "@/lib/ai";
import type { CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export interface RoleShortcut {
  label: string;
  href: string;
  role: Role;
}

export interface DashboardFeatureAvailability {
  adminDashboard: boolean;
  organizerDashboard: boolean;
  fundraiserDashboard: boolean;
  aiAssistant: boolean;
}

// shortcut: AI chat diaktifkan saat fase masing-masing selesai (phase-8).
export const DEFAULT_FEATURE_AVAILABILITY: DashboardFeatureAvailability = {
  adminDashboard: true,
  organizerDashboard: true,
  fundraiserDashboard: true,
  aiAssistant: false,
};

export function getRoleShortcuts(
  role: Role,
  availability: DashboardFeatureAvailability = DEFAULT_FEATURE_AVAILABILITY,
): RoleShortcut[] {
  const shortcuts: RoleShortcut[] = [];
  if (role === Role.ORGANIZER && availability.organizerDashboard) {
    shortcuts.push({
      label: "Dashboard Organizer",
      href: "/organizer",
      role: Role.ORGANIZER,
    });
  }
  if (role === Role.FUNDRAISER && availability.fundraiserDashboard) {
    shortcuts.push({
      label: "Dashboard Fundraiser",
      href: "/akun/fundraiser",
      role: Role.FUNDRAISER,
    });
  }
  if (role === Role.ADMIN && availability.adminDashboard) {
    shortcuts.push({
      label: "Dashboard Admin",
      href: "/admin",
      role: Role.ADMIN,
    });
  }
  return shortcuts;
}

export interface AccountDashboardUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: Role;
}

export type AccountDashboardData =
  | {
      kind: "guest";
      whatsappHref: string | null;
      aiAvailable: boolean;
    }
  | {
      kind: "authenticated";
      user: AccountDashboardUser;
      summary: UserDonationSummary;
      recentActivity: RecentActivityItem[];
      recommendations: RecommendedProgramItem[];
      roleShortcuts: RoleShortcut[];
      whatsappHref: string | null;
      aiAvailable: boolean;
    };

export interface AccountDashboardDeps {
  findUser: (
    userId: string,
  ) => Promise<(AccountDashboardUser & { isActive: boolean }) | null>;
  getSummary: (userId: string) => Promise<UserDonationSummary>;
  getRecentActivity: (
    userId: string,
    limit?: number,
  ) => Promise<RecentActivityItem[]>;
  getRecommendations: (
    userId: string,
    limit?: number,
  ) => Promise<RecommendedProgramItem[]>;
  getWhatsappNumber: () => Promise<string | null>;
  availability?: DashboardFeatureAvailability;
}

const defaultDeps: AccountDashboardDeps = {
  findUser: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        isActive: true,
      },
    }),
  getSummary: (userId) => getUserSummary(userId),
  getRecentActivity: (userId, limit = 3) => getRecentActivity(userId, limit),
  getRecommendations: (userId, limit = 5) =>
    getRecommendedPrograms(userId, limit),
  getWhatsappNumber: async () => {
    const settings = await getSiteSettings();
    return settings.contact.whatsapp;
  },
  availability: DEFAULT_FEATURE_AVAILABILITY,
};

export async function getAccountDashboardData(
  currentUser: CurrentUser | null,
  deps: AccountDashboardDeps = defaultDeps,
): Promise<AccountDashboardData> {
  const availability = deps.availability ?? {
    ...DEFAULT_FEATURE_AVAILABILITY,
    aiAssistant: isAIProviderAvailable(),
  };
  const whatsappRaw = await deps.getWhatsappNumber();
  const whatsappHref = sanitizeWhatsAppUrl(whatsappRaw);

  if (!currentUser) {
    return {
      kind: "guest",
      whatsappHref,
      aiAvailable: availability.aiAssistant,
    };
  }

  const user =
    deps === defaultDeps &&
    currentUser.email &&
    currentUser.image !== undefined
      ? {
          id: currentUser.id,
          name: currentUser.name ?? null,
          email: currentUser.email,
          image: currentUser.image,
          role: currentUser.role,
          isActive: true,
        }
      : await deps.findUser(currentUser.id);
  if (!user || !user.isActive) {
    return {
      kind: "guest",
      whatsappHref,
      aiAvailable: availability.aiAssistant,
    };
  }

  const [summary, recentActivity, recommendations] = await Promise.all([
    deps.getSummary(user.id),
    deps.getRecentActivity(user.id, 3),
    deps.getRecommendations(user.id, 5),
  ]);

  return {
    kind: "authenticated",
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
    },
    summary,
    recentActivity,
    recommendations,
    roleShortcuts: getRoleShortcuts(user.role, availability),
    whatsappHref,
    aiAvailable: availability.aiAssistant,
  };
}
