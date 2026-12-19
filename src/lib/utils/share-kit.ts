import { formatRupiah } from "@/lib/utils/format";

export type ShareCaptionVariant = "UMUM" | "JUMAT_BERKAH" | "CERITA_DAMPAK";

export interface ShareCaptionOption {
  id: ShareCaptionVariant;
  label: string;
  text: string;
}

export function buildFundraiserReferralPath(
  slug: string,
  code: string,
  isPublished = true,
): string {
  const encodedCode = encodeURIComponent(code);
  return isPublished
    ? `/program/${slug}/f/${encodedCode}`
    : `/program/${slug}?ref=${encodedCode}`;
}

export function buildShareCaptions(input: {
  programTitle: string;
  customTitle?: string | null;
  personalStory?: string | null;
  paidAmount: string;
  personalTarget?: string | null;
  campaignUrl: string;
}): ShareCaptionOption[] {
  const headline = input.customTitle?.trim() || input.programTitle;
  const progressText = input.personalTarget
    ? `Saat ini sudah terkumpul ${formatRupiah(input.paidAmount)} dari target ${formatRupiah(input.personalTarget)}.`
    : `100% donasi disalurkan langsung ke program resmi "${input.programTitle}".`;
  const storySnippet = input.personalStory?.trim()
    ? `\n\n"${input.personalStory.trim()}"`
    : "";

  return [
    {
      id: "UMUM",
      label: "Ajakan Umum",
      text: `Assalamu'alaikum sahabat baik.\nYuk ikut ambil bagian dalam kebaikan "${headline}". ${progressText}${storySnippet}\n\nSalurkan sedekah terbaikmu lewat tautan resmi:\n${input.campaignUrl}`,
    },
    {
      id: "JUMAT_BERKAH",
      label: "Jumat Berkah",
      text: `Jumat Berkah, saatnya melipatgandakan pahala dengan berbagi.\nMari dukung program "${headline}" — mulai dari Rp 10.000 sudah sangat berarti bagi penerima manfaat.\n\nDonasi aman & transparan di sini:\n${input.campaignUrl}`,
    },
    {
      id: "CERITA_DAMPAK",
      label: "Cerita Dampak",
      text: `Setiap rupiah yang Anda titipkan menghadirkan harapan nyata melalui "${headline}".\n${progressText}${storySnippet}\n\nBersama kita wujudkan manfaat berkelanjutan:\n${input.campaignUrl}`,
    },
  ];
}
