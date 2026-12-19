import Link from "next/link";
import { HeartHandshake } from "lucide-react";

export interface FloatingDonateCtaProps {
  programId: string;
  canDonate: boolean;
  referralCode?: string;
  disabledLabel?: string;
}

export function FloatingDonateCta({
  programId,
  canDonate,
  referralCode,
  disabledLabel = "Program Telah Berakhir",
}: FloatingDonateCtaProps) {
  const trimmedRef = referralCode?.trim();
  const donateHref = trimmedRef
    ? `/donasi/${programId}?ref=${encodeURIComponent(trimmedRef)}`
    : `/donasi/${programId}`;

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 mx-auto w-full max-w-[480px] border-t border-border-subtle bg-white/95 px-4 py-3 backdrop-blur-xs">
      {canDonate ? (
        <Link
          href={donateHref}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
        >
          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
          <span>Donasi Sekarang</span>
        </Link>
      ) : (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-lg bg-slate-200 px-5 text-sm font-semibold text-ink-500"
        >
          {disabledLabel}
        </button>
      )}
    </div>
  );
}
