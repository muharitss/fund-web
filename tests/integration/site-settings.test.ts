import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  updateSiteSettings,
  type SiteSettingsRepository,
} from "@/features/settings/services/update-site-settings";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Site settings validation & persistence", () => {
  it("requires confirmation for non-placeholder legal items and rejects non-admin", async () => {
    const repo: SiteSettingsRepository = {
      saveInTx: vi.fn().mockResolvedValue(undefined),
    };

    const nonAdmin = await updateSiteSettings(USER, {}, {}, { repo });
    expect(nonAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const unconfirmedLegal = await updateSiteSettings(
      ADMIN,
      {
        orgName: "Yayasan Amanah",
        orgDescription: "Lembaga filantropi Islam terpercaya dan transparan.",
        contactWhatsapp: "081234567890",
        contactWebsite: "https://amanah.org",
        legalItems: [
          { label: "SK Kemenkumham", number: "AHU-001", isPlaceholder: false },
        ],
        confirmLegalAccuracy: false,
      },
      {},
      { repo },
    );
    expect(unconfirmedLegal).toMatchObject({ ok: false, statusCode: 400 });

    const onUpdated = vi.fn();
    const okRes = await updateSiteSettings(
      ADMIN,
      {
        orgName: "Yayasan Amanah",
        orgDescription: "Lembaga filantropi Islam terpercaya dan transparan.",
        contactWhatsapp: "0812-3456-7890",
        contactWebsite: "https://amanah.org",
        legalItems: [
          { label: "SK Kemenkumham", number: "AHU-001", isPlaceholder: false },
        ],
        confirmLegalAccuracy: true,
      },
      { onUpdated },
      { repo },
    );

    expect(okRes).toEqual({ ok: true });
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(repo.saveInTx).toHaveBeenCalledWith(
      expect.objectContaining({
        entries: expect.arrayContaining([
          { key: "contact.whatsapp", value: "6281234567890" },
        ]),
      }),
    );
  });
});
