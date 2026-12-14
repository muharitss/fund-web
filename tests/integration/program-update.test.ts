import { ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createProgramUpdate,
  type CreateUpdateRepository,
} from "@/features/programs/services/create-update";
import {
  deleteProgramUpdate,
  type DeleteUpdateRepository,
} from "@/features/programs/services/delete-update";
import {
  updateProgramUpdate,
  type UpdateProgramUpdateRepository,
} from "@/features/programs/services/update-update";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("program updates (ownership, status, sanitization, daily limit, audit)", () => {
  it("enforces ownership, ACTIVE/COMPLETED status, HTML sanitization, and 10/day rate limit", async () => {
    let programStatus: ProgramStatus = ProgramStatus.DRAFT;
    let todayCount = 0;
    let savedContent = "";

    const createRepo: CreateUpdateRepository = {
      findOwnedProgram: async (organizerId, programId) => {
        if (organizerId !== "org_1" || programId !== "prog_1") return null;
        return { id: "prog_1", status: programStatus };
      },
      countTodayUpdates: async () => todayCount,
      createUpdateInTx: async (input) => {
        savedContent = input.content;
        return { id: "upd_1" };
      },
    };

    const draftBlocked = await createProgramUpdate(
      { id: "org_1", userId: "user_1" },
      "prog_1",
      {
        title: "Penyaluran Tahap 1",
        content: "<p>Dana telah disalurkan ke penerima manfaat di desa.</p>",
      },
      [],
      {},
      { repo: createRepo },
    );
    expect(draftBlocked.ok).toBe(false);
    if (!draftBlocked.ok) expect(draftBlocked.statusCode).toBe(409);

    programStatus = ProgramStatus.ACTIVE;
    const otherOrg = await createProgramUpdate(
      { id: "org_other", userId: "user_2" },
      "prog_1",
      {
        title: "Penyaluran Tahap 1",
        content: "<p>Dana telah disalurkan ke penerima manfaat di desa.</p>",
      },
      [],
      {},
      { repo: createRepo },
    );
    expect(otherOrg.ok).toBe(false);
    if (!otherOrg.ok) expect(otherOrg.statusCode).toBe(404);

    const created = await createProgramUpdate(
      { id: "org_1", userId: "user_1" },
      "prog_1",
      {
        title: "Penyaluran Tahap 1",
        content:
          '<p>Bantuan sembako telah tiba di lokasi pengungsian.</p><script>alert("xss")</script>',
      },
      [],
      {},
      { repo: createRepo },
    );
    expect(created.ok).toBe(true);
    expect(savedContent).not.toContain("<script>");
    expect(savedContent).toContain("<p>Bantuan sembako telah tiba");

    todayCount = 10;
    const rateLimited = await createProgramUpdate(
      { id: "org_1", userId: "user_1" },
      "prog_1",
      {
        title: "Update ke-11",
        content: "<p>Isi kabar yang melebihi batas harian program.</p>",
      },
      [],
      {},
      { repo: createRepo },
    );
    expect(rateLimited.ok).toBe(false);
    if (!rateLimited.ok) expect(rateLimited.statusCode).toBe(429);
  });

  it("blocks IDOR on edit/delete and audits deletion", async () => {
    const auditDeleted: string[] = [];

    const editRepo: UpdateProgramUpdateRepository = {
      findById: async () => ({
        id: "upd_1",
        programId: "prog_1",
        title: "Judul Lama",
        content: "<p>Konten lama yang panjangnya cukup.</p>",
        programOrganizerId: "org_1",
        programStatus: ProgramStatus.ACTIVE,
      }),
      updateInTx: async () => {},
    };

    const idorEdit = await updateProgramUpdate(
      { id: "org_2", userId: "u2" },
      "upd_1",
      { title: "Judul Baru", content: "<p>Konten baru minimal 20 karakter.</p>" },
      {},
      { repo: editRepo },
    );
    expect(idorEdit.ok).toBe(false);
    if (!idorEdit.ok) expect(idorEdit.statusCode).toBe(403);

    let programStatusForDelete: ProgramStatus = ProgramStatus.ACTIVE;
    let updateIsHidden = false;

    const deleteRepo: DeleteUpdateRepository = {
      findById: async () => ({
        id: "upd_1",
        programId: "prog_1",
        title: "Judul Lama",
        imagePublicIds: ["img_pub_1"],
        isHidden: updateIsHidden,
        programOrganizerId: "org_1",
        programStatus: programStatusForDelete,
      }),
      deleteInTx: async (input) => {
        auditDeleted.push(input.updateId);
      },
    };

    const idorDel = await deleteProgramUpdate(
      { id: "org_2", userId: "u2" },
      "upd_1",
      {},
      { repo: deleteRepo },
    );
    expect(idorDel.ok).toBe(false);
    if (!idorDel.ok) expect(idorDel.statusCode).toBe(403);

    programStatusForDelete = ProgramStatus.SUSPENDED;
    const suspendedDel = await deleteProgramUpdate(
      { id: "org_1", userId: "u1" },
      "upd_1",
      {},
      { repo: deleteRepo },
    );
    expect(suspendedDel).toMatchObject({ ok: false, statusCode: 409 });

    programStatusForDelete = ProgramStatus.ACTIVE;
    updateIsHidden = true;
    const hiddenDel = await deleteProgramUpdate(
      { id: "org_1", userId: "u1" },
      "upd_1",
      {},
      { repo: deleteRepo },
    );
    expect(hiddenDel).toMatchObject({ ok: false, statusCode: 409 });

    updateIsHidden = false;

    const deletedAssets: string[] = [];
    const ownerDel = await deleteProgramUpdate(
      { id: "org_1", userId: "u1" },
      "upd_1",
      {},
      {
        repo: deleteRepo,
        deleteAsset: async (id) => {
          deletedAssets.push(id);
        },
      },
    );
    expect(ownerDel.ok).toBe(true);
    expect(auditDeleted).toEqual(["upd_1"]);
    expect(deletedAssets).toEqual(["img_pub_1"]);
  });
});
