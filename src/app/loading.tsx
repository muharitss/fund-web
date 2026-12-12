import { LoadingState } from "@/components/ui/loading-state";

export default function RootLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-100 p-4">
      <LoadingState label="Memuat halaman..." />
    </div>
  );
}
