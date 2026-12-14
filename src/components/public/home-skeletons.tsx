import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function HeroCarouselSkeleton() {
  return (
    <div className="space-y-2.5">
      <Skeleton className="aspect-[16/9] w-full rounded-none" />
      <div className="flex justify-center gap-1.5">
        <Skeleton className="h-2 w-5 rounded-full" />
        <Skeleton className="h-2 w-2 rounded-full" />
        <Skeleton className="h-2 w-2 rounded-full" />
      </div>
    </div>
  );
}

export function ProgramListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="divide-y divide-border-subtle">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex gap-3 bg-transparent py-3">
          <Skeleton className="aspect-[16/9] w-40 shrink-0 self-start rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PrayerListSkeleton() {
  return (
    <div className="-mx-4 flex gap-3 overflow-hidden px-4 pb-1">
      {Array.from({ length: 2 }).map((_, index) => (
        <Card key={index} className="w-[280px] shrink-0 space-y-2 p-3.5">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-3 w-40" />
        </Card>
      ))}
    </div>
  );
}

export function ArticleListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="divide-y divide-border-subtle">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex gap-3 bg-transparent py-3">
          <Skeleton className="aspect-[16/9] w-40 shrink-0 self-start rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
