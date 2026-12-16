export const CLOUDINARY_FOLDERS = {
  programs: "fund-zakat/programs",
  updates: "fund-zakat/updates",
  lpj: "fund-zakat/lpj",
  articles: "fund-zakat/articles",
  avatars: "fund-zakat/avatars",
  branding: "fund-zakat/branding",
  privateVerification: "fund-zakat/private/verification",
  privateWithdrawalProofs: "fund-zakat/private/withdrawal-proofs",
} as const;

const PRIVATE_ASSET_SEGMENTS = [
  "/private/",
  "private/verification",
  "private/withdrawal-proofs",
  "/authenticated/",
  "organizer-docs",
  "withdrawal-proofs",
] as const;

export function isPrivateCloudinaryAsset(publicIdOrUrl: string): boolean {
  const normalized = publicIdOrUrl.trim().toLowerCase();
  if (!normalized) return false;
  return PRIVATE_ASSET_SEGMENTS.some((segment) => normalized.includes(segment));
}
