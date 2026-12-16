import {
  ArticleListSkeleton,
  ProgramListSkeleton,
} from "@/components/public/home-skeletons";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ProgramListPageSkeleton() {
  return (
    <div
      className="space-y-4 px-4 py-4"
      aria-busy="true"
      aria-label="Memuat daftar program"
    >
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-3.5 w-64" />
      </div>
      <Skeleton className="h-11 w-full rounded-lg" />
      <div className="flex gap-2 overflow-hidden">
        <Skeleton className="h-11 w-20 shrink-0 rounded-full" />
        <Skeleton className="h-11 w-24 shrink-0 rounded-full" />
        <Skeleton className="h-11 w-20 shrink-0 rounded-full" />
        <Skeleton className="h-11 w-20 shrink-0 rounded-full" />
      </div>
      <ProgramListSkeleton count={4} />
    </div>
  );
}

export function ProgramDetailSkeleton() {
  return (
    <div
      className="space-y-4 pb-20"
      aria-busy="true"
      aria-label="Memuat detail program"
    >
      <Skeleton className="aspect-[16/10] w-full rounded-none" />
      <div className="space-y-4 px-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <div className="flex gap-2">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
            </div>
          </div>
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Card className="space-y-3">
          <div className="flex justify-between">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-2.5 w-full rounded-full" />
          <div className="flex justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-3.5">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-4 w-44" />
          </div>
        </Card>
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            <Skeleton className="h-9 rounded-lg" />
            <Skeleton className="h-9 rounded-lg" />
            <Skeleton className="h-9 rounded-lg" />
            <Skeleton className="h-9 rounded-lg" />
          </div>
          <Card className="space-y-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ArticleListPageSkeleton() {
  return (
    <div
      className="space-y-4 px-4 py-4"
      aria-busy="true"
      aria-label="Memuat kabar dan edukasi"
    >
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-3.5 w-60" />
      </div>
      <Skeleton className="h-11 w-full rounded-lg" />
      <div className="flex gap-2 overflow-hidden">
        <Skeleton className="h-11 w-20 shrink-0 rounded-full" />
        <Skeleton className="h-11 w-24 shrink-0 rounded-full" />
        <Skeleton className="h-11 w-24 shrink-0 rounded-full" />
      </div>
      <Skeleton className="aspect-[16/9] w-full rounded-xl" />
      <ArticleListSkeleton count={3} />
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <div
      className="space-y-5 px-4 py-4"
      aria-busy="true"
      aria-label="Memuat artikel"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-10 w-10 rounded-lg" />
      </div>
      <div className="space-y-2.5">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-4/5" />
        <div className="flex gap-4">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      </div>
      <Skeleton className="aspect-video w-full rounded-xl" />
      <Card className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </Card>
    </div>
  );
}

export function MobileFormPageSkeleton() {
  return (
    <div
      className="space-y-4 px-4 py-4"
      aria-busy="true"
      aria-label="Memuat formulir"
    >
      <Skeleton className="h-8 w-36" />
      <Card className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
        <Skeleton className="h-12 w-full rounded-lg" />
      </Card>
    </div>
  );
}

export function MobileDetailPageSkeleton() {
  return (
    <div
      className="space-y-4 px-4 py-4"
      aria-busy="true"
      aria-label="Memuat halaman"
    >
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3.5 w-64" />
      </div>
      <Card className="space-y-3">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </Card>
      <Card className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </Card>
    </div>
  );
}

export function AdminListPageSkeleton() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label="Memuat data admin"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
      <Card className="flex flex-wrap gap-3 p-4">
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="h-10 w-40 rounded-lg" />
        <Skeleton className="h-10 w-36 rounded-lg" />
      </Card>
      <Card className="space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Skeleton key={idx} className="h-12 w-full rounded-lg" />
        ))}
      </Card>
    </div>
  );
}

export function AdminDetailPageSkeleton() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label="Memuat detail admin"
    >
      <Skeleton className="h-8 w-36" />
      <Skeleton className="h-7 w-64" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </Card>
        <Card className="space-y-3 p-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </Card>
      </div>
    </div>
  );
}
