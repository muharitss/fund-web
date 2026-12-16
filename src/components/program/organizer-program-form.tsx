"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ProgramCategoryType } from "@prisma/client";
import { SafeImage } from "@/components/shared/safe-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { PROGRAM_MAX_TARGET, PROGRAM_MIN_TARGET } from "@/config/program";
import {
  createProgramAction,
  updateProgramAction,
  type OrganizerProgramActionState,
} from "@/features/programs/actions/organizer-program-actions";
import { formatJakartaDateInput } from "@/lib/utils/format";
import {
  ProgramPackagesEditor,
  serializeProgramPackagesDraft,
  type ProgramPackageDraft,
} from "./program-packages-editor";
import { RichTextField } from "./rich-text-field";

const INITIAL_STATE: OrganizerProgramActionState = { status: "idle" };

export interface ProgramCategoryOption {
  id: string;
  name: string;
  type: ProgramCategoryType;
}

export interface OrganizerProgramFormProps {
  mode: "create" | "edit";
  categories: ProgramCategoryOption[];
  canUploadCover: boolean;
  initialData?: {
    id: string;
    title: string;
    categoryId: string;
    summary: string;
    description: string;
    targetAmount: string;
    startDate: string;
    endDate: string;
    coverImageUrl: string;
    supportingDocUrl: string;
    packages?: Array<{
      id: string;
      title: string;
      description: string;
      unitLabel: string;
      unitAmount: number;
      isActive: boolean;
    }>;
  };
}

export function OrganizerProgramForm({
  mode,
  categories,
  canUploadCover,
  initialData,
}: OrganizerProgramFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [state, action, pending] = useActionState(
    mode === "create" ? createProgramAction : updateProgramAction,
    INITIAL_STATE,
  );

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [categoryId, setCategoryId] = useState(
    initialData?.categoryId ?? categories[0]?.id ?? "",
  );
  const [summary, setSummary] = useState(initialData?.summary ?? "");
  const [description, setDescription] = useState(
    initialData?.description ?? "",
  );
  const [targetAmount, setTargetAmount] = useState(
    initialData?.targetAmount ?? "10000000",
  );
  const [startDate, setStartDate] = useState(
    () => initialData?.startDate ?? formatJakartaDateInput(new Date()),
  );
  const [endDate, setEndDate] = useState(initialData?.endDate ?? "");
  const [supportingDocUrl, setSupportingDocUrl] = useState(
    initialData?.supportingDocUrl ?? "",
  );
  const [packages, setPackages] = useState<ProgramPackageDraft[]>(() =>
    (initialData?.packages ?? []).map((pkg) => ({
      id: pkg.id,
      title: pkg.title,
      description: pkg.description,
      unitLabel: pkg.unitLabel,
      unitAmount: String(pkg.unitAmount),
      isActive: pkg.isActive,
    })),
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      showToast({ message: state.message, variant: "success" });
      if (mode === "create" && state.programId) {
        router.push(`/organizer/program/${state.programId}`);
      } else {
        router.refresh();
      }
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, mode, router, showToast]);

  return (
    <Card className="space-y-4 p-4">
      <div>
        <h2 className="text-base font-bold text-ink-900">
          {mode === "create" ? "Buat Program Baru (Draft)" : "Edit Program"}
        </h2>
        <p className="text-xs text-ink-500">
          Simpan sebagai draft terlebih dahulu, lalu ajukan review setelah gambar sampul dan seluruh detail lengkap.
        </p>
      </div>

      <form action={action} className="space-y-3.5">
        {mode === "edit" && initialData && (
          <input type="hidden" name="programId" value={initialData.id} />
        )}

        <Input
          label="Judul Program"
          name="title"
          required
          minLength={10}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={state.fieldErrors?.title}
          placeholder="Minimal 10 karakter"
        />

        <Select
          label="Kategori Program"
          name="categoryId"
          required
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          error={state.fieldErrors?.categoryId}
          options={categories.map((cat) => ({
            value: cat.id,
            label: cat.name,
          }))}
        />

        <Textarea
          label="Ringkasan Singkat"
          name="summary"
          rows={2}
          required
          minLength={20}
          maxLength={200}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          error={state.fieldErrors?.summary}
          placeholder="Ringkasan program untuk kartu daftar program (20–200 karakter)"
        />

        <RichTextField
          label="Deskripsi Lengkap Program"
          name="description"
          value={description}
          onChange={setDescription}
          error={state.fieldErrors?.description}
          placeholder="<p>Jelaskan latar belakang, tujuan, dan rencana penyaluran dana (min. 100 karakter)...</p>"
        />

        <Input
          label="Target Dana (Rupiah)"
          name="targetAmount"
          type="number"
          required
          min={PROGRAM_MIN_TARGET}
          max={PROGRAM_MAX_TARGET}
          step={1}
          value={targetAmount}
          onChange={(e) => setTargetAmount(e.target.value)}
          error={state.fieldErrors?.targetAmount}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Tanggal Mulai"
            name="startDate"
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            error={state.fieldErrors?.startDate}
          />
          <Input
            label="Tanggal Selesai (Opsional)"
            name="endDate"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            error={state.fieldErrors?.endDate}
          />
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink-900">Gambar Sampul Program</p>
          {initialData?.coverImageUrl && (
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-slate-100">
              <SafeImage
                src={initialData.coverImageUrl}
                alt={initialData.title}
                fill
                sizes="400px"
                className="object-cover"
              />
            </div>
          )}
          {canUploadCover ? (
            <input
              type="file"
              name="cover"
              accept="image/jpeg,image/png,image/webp"
              className="block w-full text-xs text-ink-700 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-subtle file:bg-slate-50 file:px-3 file:text-xs file:font-semibold file:text-ink-900 hover:file:bg-slate-100"
            />
          ) : (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
              Unggah gambar sampul belum aktif karena Cloudinary belum dikonfigurasi. Anda masih dapat menyimpan draft, tetapi pengajuan review memerlukan gambar sampul.
            </p>
          )}
          {state.fieldErrors?.cover && (
            <p className="text-xs text-danger">{state.fieldErrors.cover}</p>
          )}
        </div>

        <Input
          label="Tautan Dokumen Pendukung (Opsional)"
          name="supportingDocUrl"
          type="url"
          value={supportingDocUrl}
          onChange={(e) => setSupportingDocUrl(e.target.value)}
          error={state.fieldErrors?.supportingDocUrl}
          placeholder="https://..."
        />

        <input
          type="hidden"
          name="packagesJson"
          value={JSON.stringify(serializeProgramPackagesDraft(packages))}
        />
        <ProgramPackagesEditor
          items={packages}
          onChange={setPackages}
          error={state.fieldErrors?.packages}
        />

        {state.status === "error" && state.message && (
          <p className="text-xs text-danger">{state.message}</p>
        )}

        <Button type="submit" fullWidth loading={pending}>
          {mode === "create" ? "Simpan Draft Program" : "Simpan Perubahan"}
        </Button>
      </form>
    </Card>
  );
}
