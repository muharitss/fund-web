import { AIKnowledgeCategory, AIKnowledgeStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createKnowledgeEntry,
  type KnowledgeCreateRepository,
} from "@/features/ai-assistant/services/knowledge/create";
import {
  publishKnowledgeEntry,
  type KnowledgePublishRepository,
} from "@/features/ai-assistant/services/knowledge/publish";
import { detectManualNisabWarning } from "@/lib/validations/ai-knowledge";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("AI knowledge base governance", () => {
  it("blocks publishing religious categories without sourceReference and non-admin", async () => {
    const createRepo: KnowledgeCreateRepository = {
      createArticleInTx: vi.fn().mockResolvedValue({ id: "kb-1" }),
      createFaqInTx: vi.fn(),
    };

    const nonAdmin = await createKnowledgeEntry(USER, {}, {}, { repo: createRepo });
    expect(nonAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const publishWithoutSource = await createKnowledgeEntry(
      ADMIN,
      {
        title: "Hukum Zakat Maal",
        content: "Penjelasan umum syarat wajib zakat maal bagi muslim yang memenuhi nisab dan haul.",
        category: AIKnowledgeCategory.ZAKAT,
        status: AIKnowledgeStatus.PUBLISHED,
      },
      {},
      { repo: createRepo },
    );
    expect(publishWithoutSource).toMatchObject({ ok: false, statusCode: 400 });

    const draftWithoutSource = await createKnowledgeEntry(
      ADMIN,
      {
        title: "Hukum Zakat Maal",
        content: "Penjelasan umum syarat wajib zakat maal bagi muslim yang memenuhi nisab dan haul.",
        category: AIKnowledgeCategory.ZAKAT,
        status: AIKnowledgeStatus.DRAFT,
      },
      {},
      { repo: createRepo },
    );
    expect(draftWithoutSource).toEqual({ ok: true, id: "kb-1" });
  });

  it("blocks publishKnowledgeEntry on religious category without sourceReference and detects manual nisab", async () => {
    const pubRepo: KnowledgePublishRepository = {
      findKnowledgeById: async () => ({
        id: "kb-1",
        category: AIKnowledgeCategory.QURAN,
        sourceReference: null,
        status: AIKnowledgeStatus.DRAFT,
      }),
      publishKnowledgeInTx: vi.fn(),
      findFaqById: vi.fn(),
      publishFaqInTx: vi.fn(),
    };

    const rejected = await publishKnowledgeEntry(ADMIN, "kb-1", {}, { repo: pubRepo });
    expect(rejected).toMatchObject({ ok: false, statusCode: 400 });
    expect(pubRepo.publishKnowledgeInTx).not.toHaveBeenCalled();

    expect(
      detectManualNisabWarning("Nisab zakat maal setara 85 gram emas atau Rp 85.000.000."),
    ).not.toBeNull();
  });
});
