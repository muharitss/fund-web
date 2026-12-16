"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startNavigationProgress } from "@/components/shared/navigation-progress";
import { Pagination } from "@/components/ui/pagination";

export interface UrlPaginationProps {
  page: number;
  totalPages: number;
  paramName?: string;
  className?: string;
}

export function UrlPagination({
  page,
  totalPages,
  paramName = "halaman",
  className,
}: UrlPaginationProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();

  function handlePageChange(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) {
      params.delete(paramName);
    } else {
      params.set(paramName, String(nextPage));
    }
    const qs = params.toString();
    startNavigationProgress();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <Pagination
      page={page}
      totalPages={totalPages}
      onPageChange={handlePageChange}
      className={className}
    />
  );
}
