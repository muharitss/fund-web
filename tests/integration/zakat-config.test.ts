import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { ZakatConfigRow } from "@/features/zakat/services/get-active-config";
import {
  saveAndActivateZakatConfig,
  type SaveZakatConfigRepository,
} from "@/features/zakat/services/save-config";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const VALID_PAYLOAD = {
  effectiveFrom: "2026-12-01",
  goldPricePerGram: 1500000,
  nisabGoldGrams: 85,
  nisabIncomeMonthly: 7140000,
  nisabMaal: 85680000,
  rateIncome: 0.025,
  rateMaal: 0.025,
  fitrahAmountPerPerson: 45000,
  fitrahRiceKgPerPerson: 2.5,
  hijriYear: 1447,
  sourceNote: "SK Lembaga Amil Zakat Tahun 2026",
};

describe("saveAndActivateZakatConfig integration", () => {
  it("rejects unauthenticated and non-ADMIN actors on server", async () => {
    const repo: SaveZakatConfigRepository = {
      activateNewConfig: vi.fn(),
    };

    const guestRes = await saveAndActivateZakatConfig(
      VALID_PAYLOAD,
      { actor: null },
      repo,
    );
    expect(guestRes.ok).toBe(false);
    if (!guestRes.ok) expect(guestRes.statusCode).toBe(401);

    const userRes = await saveAndActivateZakatConfig(
      VALID_PAYLOAD,
      { actor: { id: "user_1", role: Role.USER } },
      repo,
    );
    expect(userRes.ok).toBe(false);
    if (!userRes.ok) expect(userRes.statusCode).toBe(403);
    expect(repo.activateNewConfig).not.toHaveBeenCalled();
  });

  it("activates new config, deactivates previous active config, and records audit", async () => {
    const store: ZakatConfigRow[] = [
      {
        id: "cfg_old",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00Z"),
        goldPricePerGram: "1200000.00",
        nisabGoldGrams: "85.0000",
        nisabIncomeMonthly: "8500000.00",
        nisabMaal: "102000000.00",
        rateIncome: "0.02500",
        rateMaal: "0.02500",
        fitrahAmountPerPerson: "40000.00",
        fitrahRiceKgPerPerson: "2.500",
        hijriYear: 1446,
        sourceNote: "SK Lama 2026",
        createdById: "admin_1",
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    ];
    const audits: Array<{ beforeId?: string; afterId: string }> = [];

    const repo: SaveZakatConfigRepository = {
      async activateNewConfig({ data, actorId }) {
        const previous = store.find((c) => c.isActive);
        for (const item of store) item.isActive = false;

        const created: ZakatConfigRow = {
          id: "cfg_new",
          isActive: true,
          effectiveFrom: data.effectiveFrom,
          goldPricePerGram: String(data.goldPricePerGram),
          nisabGoldGrams: String(data.nisabGoldGrams),
          nisabIncomeMonthly: String(data.nisabIncomeMonthly),
          nisabMaal: String(data.nisabMaal),
          rateIncome: String(data.rateIncome),
          rateMaal: String(data.rateMaal),
          fitrahAmountPerPerson: String(data.fitrahAmountPerPerson),
          fitrahRiceKgPerPerson:
            data.fitrahRiceKgPerPerson !== null
              ? String(data.fitrahRiceKgPerPerson)
              : null,
          hijriYear: data.hijriYear,
          sourceNote: data.sourceNote,
          createdById: actorId,
          createdAt: new Date("2026-12-01T00:00:00Z"),
        };
        store.push(created);
        audits.push({ beforeId: previous?.id, afterId: created.id });
        return created;
      },
    };

    const res = await saveAndActivateZakatConfig(
      VALID_PAYLOAD,
      { actor: { id: "admin_1", role: Role.ADMIN }, ip: "127.0.0.1" },
      repo,
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.config.id).toBe("cfg_new");
      expect(res.config.isActive).toBe(true);
      expect(res.config.sourceNote).toBe(VALID_PAYLOAD.sourceNote);
    }
    expect(store.filter((c) => c.isActive)).toHaveLength(1);
    expect(store[0]?.isActive).toBe(false);
    expect(audits).toEqual([{ beforeId: "cfg_old", afterId: "cfg_new" }]);
  });
});
