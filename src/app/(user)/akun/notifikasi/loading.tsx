export default function NotificationsLoading() {
  return (
    <div className="space-y-4 px-4 py-4" aria-busy="true" aria-label="Memuat notifikasi">
      <div className="h-11 w-48 animate-pulse rounded-lg bg-slate-200" />
      <div className="flex gap-2">
        <div className="h-10 w-20 animate-pulse rounded-full bg-slate-200" />
        <div className="h-10 w-24 animate-pulse rounded-full bg-slate-200" />
        <div className="h-10 w-28 animate-pulse rounded-full bg-slate-200" />
      </div>
      <div className="space-y-2.5">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-24 w-full animate-pulse rounded-xl bg-slate-100"
          />
        ))}
      </div>
    </div>
  );
}
