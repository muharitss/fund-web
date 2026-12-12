import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AdminBreadcrumb } from "@/config/admin-navigation";

export interface BreadcrumbsProps {
  items: AdminBreadcrumb[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
        {items.map((crumb, index) => (
          <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
            {index > 0 && (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {crumb.href ? (
              <Link href={crumb.href} className="hover:text-ink-900">
                {crumb.label}
              </Link>
            ) : (
              <span className="font-medium text-ink-900">{crumb.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
