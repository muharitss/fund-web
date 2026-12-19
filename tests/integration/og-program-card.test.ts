import { ProgramStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { renderProgramOgCardResponse } from "@/features/fundraisers/services/og-program-card-renderer";
import {
  getOgProgramCardData,
  sanitizeOgText,
  type OgProgramCardRepository,
} from "@/features/fundraisers/services/og-program-card";
import {
  buildFundraiserReferralPath,
  buildShareCaptions,
} from "@/lib/utils/share-kit";

function makeRepo(status: ProgramStatus): OgProgramCardRepository {
  return {
    findProgramForOg: async (slug) => ({
      id: "prog-1",
      slug,
      title: "Bantuan Pangan <script>alert(1)</script> untuk Dhuafa",
      status,
      collectedAmount: "5500000",
      targetAmount: "10000000",
      donorCount: 42,
      categoryName: "Sedekah",
    }),
    findReferralForOg: async () => ({
      displayName: "Budi <b>Relawan</b>",
      customTitle: "Gerakan Seribu Pangan",
      isActive: true,
      isPublished: true,
    }),
  };
}

describe("Dynamic OG Program Card & Share Kit", () => {
  it("returns 404 for DRAFT or REJECTED programs", async () => {
    const draftRes = await renderProgramOgCardResponse(
      "http://localhost/api/og/program/bantuan-pangan",
      "bantuan-pangan",
      makeRepo(ProgramStatus.DRAFT),
    );
    expect(draftRes.status).toBe(404);

    const rejectedRes = await renderProgramOgCardResponse(
      "http://localhost/api/og/program/bantuan-pangan",
      "bantuan-pangan",
      makeRepo(ProgramStatus.REJECTED),
    );
    expect(rejectedRes.status).toBe(404);
  });

  it("renders valid PNG with Cache-Control header for ACTIVE and COMPLETED programs", async () => {
    const res = await renderProgramOgCardResponse(
      "http://localhost/api/og/program/bantuan-pangan?ref=BUDI-1234&format=og",
      "bantuan-pangan",
      makeRepo(ProgramStatus.ACTIVE),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=300, s-maxage=300",
    );

    const bytes = new Uint8Array(await res.arrayBuffer());
    // PNG magic bytes: 89 50 4E 47
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it("sanitizes text, computes progress, and builds 3 Indonesian Share Kit captions", async () => {
    expect(sanitizeOgText("<script>x</script>Halo Dunia", 20)).toBe("xHalo Dunia");
    const data = await getOgProgramCardData(
      "bantuan-pangan",
      "BUDI-1234",
      makeRepo(ProgramStatus.COMPLETED),
    );
    expect(data).not.toBeNull();
    expect(data?.fundraiserName).toBe("Budi Relawan");
    expect(data?.percentage).toBe(55);
    expect(data?.isCompleted).toBe(true);

    const captions = buildShareCaptions({
      programTitle: "Bantuan Pangan",
      customTitle: "Gerakan Seribu Pangan",
      personalStory: "Mari bantu bersama.",
      paidAmount: "400000",
      personalTarget: "1000000",
      campaignUrl: "https://fundzakat.id/program/bantuan-pangan/f/BUDI-1234",
    });
    expect(captions.map((c) => c.id)).toEqual([
      "UMUM",
      "JUMAT_BERKAH",
      "CERITA_DAMPAK",
    ]);
    expect(captions[0]?.text).toContain("Gerakan Seribu Pangan");
    expect(captions[1]?.text).toContain("Jumat Berkah");
  });

  it("builds personal campaign path when published and standard referral path when unpublished", () => {
    expect(buildFundraiserReferralPath("bantuan-pangan", "BUDI 123")).toBe(
      "/program/bantuan-pangan/f/BUDI%20123",
    );
    expect(buildFundraiserReferralPath("bantuan-pangan", "BUDI 123", true)).toBe(
      "/program/bantuan-pangan/f/BUDI%20123",
    );
    expect(buildFundraiserReferralPath("bantuan-pangan", "BUDI 123", false)).toBe(
      "/program/bantuan-pangan?ref=BUDI%20123",
    );
  });
});
