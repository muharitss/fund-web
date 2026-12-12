import Link from "next/link";
import { BookOpen, Calculator, HeartHandshake, Landmark } from "lucide-react";

const CATEGORY_ITEMS = [
  {
    label: "Al-Qur'an",
    href: "/program?kategori=AL_QURAN",
    icon: BookOpen,
  },
  {
    label: "Sedekah",
    href: "/program?kategori=SEDEKAH",
    icon: HeartHandshake,
  },
  {
    label: "Wakaf",
    href: "/program?kategori=WAKAF",
    icon: Landmark,
  },
  {
    label: "Zakat",
    href: "/zakat",
    icon: Calculator,
  },
] as const;

export function CategoryGrid() {
  return (
    <section aria-labelledby="heading-kategori-kebaikan" className="space-y-2.5">
      <h2
        id="heading-kategori-kebaikan"
        className="text-base font-bold text-ink-900"
      >
        Tunaikan Kebaikan
      </h2>
      <div className="grid grid-cols-4 gap-2">
        {CATEGORY_ITEMS.map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-white px-2 py-3 text-center transition-colors hover:bg-slate-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-semibold text-ink-900">
              {label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
