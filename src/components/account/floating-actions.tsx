import { MessageCircle } from "lucide-react";
import { AiFab } from "@/components/ai/ai-fab";
import type { SuggestedFaqItem } from "@/lib/validations/ai-chat";

export interface FloatingActionsProps {
  whatsappHref: string | null;
  aiAvailable?: boolean;
  suggestedFaqs?: SuggestedFaqItem[];
}

export function FloatingActions({
  whatsappHref,
  aiAvailable = false,
  suggestedFaqs = [],
}: FloatingActionsProps) {
  if (!whatsappHref && !aiAvailable) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-[480px] flex-col items-end gap-2 px-4">
      {aiAvailable && (
        <AiFab
          available={aiAvailable}
          suggestedFaqs={suggestedFaqs}
          placement="inline"
        />
      )}
      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Hubungi admin via WhatsApp"
          className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          <span>Bantuan</span>
        </a>
      )}
    </div>
  );
}
