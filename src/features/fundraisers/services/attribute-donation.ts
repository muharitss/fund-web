import "server-only";

export interface AttributionTxClient {
  fundraiserReferral: {
    findUnique: (args: {
      where: { id: string };
      select: {
        id: true;
        programId: true;
        fundraiser: {
          select: {
            userId: true;
            isActive: true;
            user: { select: { isActive: true } };
          };
        };
      };
    }) => Promise<{
      id: string;
      programId: string;
      fundraiser: {
        userId: string;
        isActive: boolean;
        user: { isActive: boolean };
      };
    } | null>;
  };
  fundraiserAttribution: {
    create: (args: {
      data: {
        donationId: string;
        referralId: string;
      };
    }) => Promise<unknown>;
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Mengonfirmasi atribusi fundraiser saat donasi menjadi PAID.
 * Idempoten via unique constraint pada `donationId`, memblokir mismatch program dan self-referral.
 */
export async function confirmDonationAttribution(
  client: AttributionTxClient,
  input: {
    donationId: string;
    programId: string;
    donorUserId?: string | null;
    fundraiserReferralId?: string | null;
  },
): Promise<{ attributed: boolean }> {
  if (!input.fundraiserReferralId) {
    return { attributed: false };
  }

  const referral = await client.fundraiserReferral.findUnique({
    where: { id: input.fundraiserReferralId },
    select: {
      id: true,
      programId: true,
      fundraiser: {
        select: {
          userId: true,
          isActive: true,
          user: { select: { isActive: true } },
        },
      },
    },
  });

  if (
    !referral ||
    !referral.fundraiser.isActive ||
    !referral.fundraiser.user.isActive ||
    referral.programId !== input.programId
  ) {
    return { attributed: false };
  }

  if (input.donorUserId && referral.fundraiser.userId === input.donorUserId) {
    return { attributed: false };
  }

  try {
    await client.fundraiserAttribution.create({
      data: {
        donationId: input.donationId,
        referralId: referral.id,
      },
    });
    return { attributed: true };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { attributed: false };
    }
    throw error;
  }
}
