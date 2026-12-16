"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ProgramPackagesEditor,
  serializeProgramPackagesDraft,
  type ProgramPackageDraft,
} from "@/components/program/program-packages-editor";
import { Button } from "@/components/ui/button";
import { saveAdminProgramPackagesAction } from "@/features/programs/actions/admin-program-actions";

export interface ProgramPackagesAdminCardProps {
  programId: string;
  initialPackages: Array<{
    id: string;
    title: string;
    description: string;
    unitLabel: string;
    unitAmount: number;
    isActive: boolean;
  }>;
}

export function ProgramPackagesAdminCard({
  programId,
  initialPackages,
}: ProgramPackagesAdminCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [packages, setPackages] = useState<ProgramPackageDraft[]>(() =>
    initialPackages.map((pkg) => ({
      id: pkg.id,
      title: pkg.title,
      description: pkg.description,
      unitLabel: pkg.unitLabel,
      unitAmount: String(pkg.unitAmount),
      isActive: pkg.isActive,
    })),
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function handleSave() {
    setFeedback(null);
    startTransition(async () => {
      const payload = serializeProgramPackagesDraft(packages);
      const res = await saveAdminProgramPackagesAction(programId, payload);
      setFeedback(res);
      if (res.ok) {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3">
      <ProgramPackagesEditor items={packages} onChange={setPackages} />
      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.ok ? "text-emerald-700" : "text-danger"
          }`}
        >
          {feedback.message}
        </p>
      )}
      <Button type="button" size="sm" loading={isPending} onClick={handleSave}>
        Simpan Paket Donasi
      </Button>
    </div>
  );
}
