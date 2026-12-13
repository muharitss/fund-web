import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { POST as adminReconcilePost } from "@/app/api/admin/reconcile/route";
import { GET as adminExportGet } from "@/app/api/admin/transactions/export/route";
import { POST as organizerDocPost } from "@/app/api/organizer/documents/route";
import { approveProgram } from "@/features/programs/services/review-program";
import { approveWithdrawal } from "@/features/withdrawals/services/review-withdrawal";
import { requestWithdrawal } from "@/features/withdrawals/services/request-withdrawal";
import { getUserDonation } from "@/features/donations/services/get-user-donation";
import { getUserZakat } from "@/features/zakat/services/get-user-zakat";
import { changeUserRole } from "@/features/users/services/change-role";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

describe("keamanan otorisasi, matriks role, dan anti-IDOR", () => {
  it("menolak akses guest dan non-admin ke endpoint admin & upload dokumen", async () => {
    const reconcileUnauth = await adminReconcilePost(
      new Request("http://localhost:3000/api/admin/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: "DON-20261212-TEST000001" }),
      }),
    );
    expect(reconcileUnauth.status).toBe(401);

    const exportUnauth = await adminExportGet(
      new Request("http://localhost:3000/api/admin/transactions/export?type=donation"),
    );
    expect(exportUnauth.status).toBe(401);

    const docUploadUnauth = await organizerDocPost(
      new Request("http://localhost:3000/api/organizer/documents", {
        method: "POST",
      }),
    );
    expect(docUploadUnauth.status).toBe(401);
  });

  it("matriks role menolak USER/ORGANIZER/FUNDRAISER pada aksi khusus ADMIN", async () => {
    const nonAdmins = [
      null,
      { id: "u1", role: Role.USER },
      { id: "u2", role: Role.ORGANIZER },
      { id: "u3", role: Role.FUNDRAISER },
    ];

    for (const actor of nonAdmins) {
      expect(await approveProgram(actor, "prog_1")).toMatchObject({
        ok: false,
        statusCode: 403,
      });
      expect(await approveWithdrawal(actor, "wd_1")).toMatchObject({
        ok: false,
        statusCode: 403,
      });
      expect(
        await changeUserRole(actor, { userId: "u1", role: Role.ADMIN }),
      ).toMatchObject({ ok: false, statusCode: 403 });
    }

    // USER dan FUNDRAISER tidak boleh mengajukan pencairan dana organizer
    expect(
      await requestWithdrawal(
        { id: "u1", role: Role.USER },
        {
          programId: "prog_1",
          amount: "50000",
          purpose: "Tujuan uji coba pencairan dana tidak sah.",
          bankName: "Bank",
          accountNumber: "123456",
          accountHolder: "Pemilik",
        },
      ),
    ).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("mencegah IDOR membaca detail donasi dan zakat milik pengguna lain", async () => {
    const donDetail = await getUserDonation("attacker_1", "don_owner_1", {
      findByIdForUser: async (userId, donationId) => {
        if (userId === "owner_1" && donationId === "don_owner_1") {
          return { id: donationId } as never;
        }
        return null;
      },
    });
    expect(donDetail).toBeNull();

    const zakatDetail = await getUserZakat("attacker_1", "zkt_owner_1", {
      findByIdForUser: async (id, userId) => {
        if (userId === "owner_1" && id === "zkt_owner_1") {
          return { id } as never;
        }
        return null;
      },
    });
    expect(zakatDetail).toBeNull();
  });
});
