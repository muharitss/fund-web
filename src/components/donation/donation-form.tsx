"use client";

import { useMemo, useState } from "react";
import { ProgramCategoryType } from "@prisma/client";
import { ArrowLeft, BadgeCheck, CheckCircle2, HeartHandshake, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DONATION_MAX_AMOUNT,
  DONATION_MESSAGE_MAX_LENGTH,
  DONATION_MIN_AMOUNT,
  DONATION_PRESET_AMOUNTS,
} from "@/config/donation";
import { formatRupiah } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import {
  buildWakafPledgeText,
  createDonationSchema,
  parseDonorContact,
} from "@/lib/validations/donation";
import {
  PackageSelector,
  type DonationPackageOption,
} from "./package-selector";
import { PayButton, type PayButtonPayload } from "./pay-button";

export interface DonationFormProps {
  program: {
    id: string;
    slug: string;
    title: string;
    categoryType?: ProgramCategoryType;
    organizerName?: string | null;
    organizerVerified?: boolean;
    packages?: DonationPackageOption[];
  };
  initialAmount?: number;
  initialUser?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  midtransClientKey?: string;
  midtransIsProduction: boolean;
}

type FormStep = 1 | 2 | 3;

const STEP_LABELS: Record<FormStep, string> = {
  1: "Nominal",
  2: "Identitas & Doa",
  3: "Konfirmasi",
};

function generateClientUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `don-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function DonationForm({
  program,
  initialAmount,
  initialUser,
  midtransClientKey,
  midtransIsProduction,
}: DonationFormProps) {
  const [step, setStep] = useState<FormStep>(1);
  const packages = useMemo(() => program.packages ?? [], [program.packages]);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(
    null,
  );
  const [packageQuantity, setPackageQuantity] = useState(1);
  const [amountText, setAmountText] = useState(
    initialAmount &&
      initialAmount >= DONATION_MIN_AMOUNT &&
      initialAmount <= DONATION_MAX_AMOUNT
      ? String(initialAmount)
      : "50000",
  );
  const [donorName, setDonorName] = useState(initialUser?.name ?? "");
  const [donorContact, setDonorContact] = useState(
    () => initialUser?.email?.trim() || initialUser?.phone?.trim() || "",
  );
  const [hasOnBehalfOf, setHasOnBehalfOf] = useState(false);
  const [onBehalfOf, setOnBehalfOf] = useState("");
  const [message, setMessage] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const isWakaf = program.categoryType === ProgramCategoryType.WAKAF;
  const [wakafPledgeAccepted, setWakafPledgeAccepted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [idempotencyKey] = useState(() => generateClientUuid());

  const selectedPackage = useMemo(
    () => packages.find((pkg) => pkg.id === selectedPackageId) ?? null,
    [packages, selectedPackageId],
  );

  const parsedAmount = useMemo(() => {
    if (selectedPackage) {
      return selectedPackage.unitAmount * packageQuantity;
    }
    const digits = amountText.replace(/\D/g, "");
    return digits ? Number(digits) : 0;
  }, [amountText, selectedPackage, packageQuantity]);

  const parsedContact = useMemo(
    () => parseDonorContact(donorContact),
    [donorContact],
  );

  const payload: PayButtonPayload = useMemo(
    () => ({
      programId: program.id,
      amount: parsedAmount,
      ...(selectedPackage
        ? { packageId: selectedPackage.id, packageQuantity }
        : {}),
      donorName: donorName.trim(),
      donorEmail:
        parsedContact.ok && parsedContact.type === "email"
          ? parsedContact.value
          : undefined,
      donorPhone:
        parsedContact.ok && parsedContact.type === "phone"
          ? parsedContact.value
          : undefined,
      onBehalfOf: hasOnBehalfOf ? onBehalfOf.trim() || undefined : undefined,
      isAnonymous,
      message: message.trim() || undefined,
      ...(isWakaf ? { wakafPledgeAccepted } : {}),
    }),
    [
      program.id,
      parsedAmount,
      selectedPackage,
      packageQuantity,
      donorName,
      parsedContact,
      hasOnBehalfOf,
      onBehalfOf,
      isAnonymous,
      message,
      isWakaf,
      wakafPledgeAccepted,
    ],
  );

  function validateStep(targetStep: FormStep): boolean {
    const result = createDonationSchema.safeParse(payload);
    if (result.success) {
      setFieldErrors({});
      return true;
    }

    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !errors[key]) {
        errors[key] = issue.message;
      }
    }

    const step1Keys = ["amount", "packageId", "packageQuantity"];
    const step2Keys = ["donorName", "onBehalfOf", "message"];
    const relevantKeys = targetStep === 1 ? step1Keys : step2Keys;
    const filtered: Record<string, string> = {};
    for (const key of relevantKeys) {
      if (errors[key]) filtered[key] = errors[key];
    }
    if (
      targetStep === 1 &&
      selectedPackage &&
      (parsedAmount < DONATION_MIN_AMOUNT || parsedAmount > DONATION_MAX_AMOUNT)
    ) {
      filtered.amount = `Total nominal paket harus antara ${formatRupiah(DONATION_MIN_AMOUNT)} dan ${formatRupiah(DONATION_MAX_AMOUNT)}`;
    }

    if (targetStep === 2 && !parsedContact.ok) {
      filtered.donorContact = parsedContact.error;
    }

    if (targetStep === 2 && hasOnBehalfOf && !onBehalfOf.trim()) {
      filtered.onBehalfOf = "Nama penerima atas nama wajib diisi";
    }

    setFieldErrors(filtered);
    return Object.keys(filtered).length === 0;
  }

  function handleNextFromStep1() {
    setServerError("");
    if (validateStep(1)) setStep(2);
  }

  function handleNextFromStep2() {
    setServerError("");
    if (validateStep(2)) setStep(3);
  }

  function handleServerError(
    errMessage: string,
    serverFields?: Record<string, string>,
  ) {
    setServerError(errMessage);
    if (serverFields && Object.keys(serverFields).length > 0) {
      const mappedFields = { ...serverFields };
      const contactError = mappedFields.donorEmail ?? mappedFields.donorPhone;
      if (contactError && !mappedFields.donorContact) {
        mappedFields.donorContact = contactError;
      }
      setFieldErrors(mappedFields);
      if (mappedFields.amount || mappedFields.packageId || mappedFields.packageQuantity) {
        setStep(1);
      } else {
        setStep(2);
      }
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-2 p-3.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-ink-500">
              Anda akan berdonasi untuk
            </p>
            <h1 className="line-clamp-2 text-sm font-bold text-ink-900">
              {program.title}
            </h1>
            {program.organizerName && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500">
                <span className="truncate">Oleh {program.organizerName}</span>
                {program.organizerVerified && (
                  <BadgeCheck
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-label="Penyelenggara terverifikasi"
                  />
                )}
              </p>
            )}
          </div>
        </div>

        <ol className="grid grid-cols-3 gap-1.5 pt-1">
          {([1, 2, 3] as const).map((item) => {
            const active = step === item;
            const completed = step > item;
            return (
              <li
                key={item}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium",
                  active && "bg-primary-soft text-primary-hover",
                  completed && "bg-success-soft text-green-700",
                  !active && !completed && "bg-slate-100 text-ink-500",
                )}
              >
                {completed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <span className="font-bold">{item}.</span>
                )}
                <span className="truncate">{STEP_LABELS[item]}</span>
              </li>
            );
          })}
        </ol>
      </Card>

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {serverError}
        </div>
      )}

      {step === 1 && (
        <Card className="space-y-4">
          <PackageSelector
            packages={packages}
            selectedPackageId={selectedPackageId}
            quantity={packageQuantity}
            onSelectPackage={(pkgId) => {
              setSelectedPackageId(pkgId);
              setPackageQuantity(1);
              setFieldErrors({});
            }}
            onChangeQuantity={(qty) => {
              setPackageQuantity(qty);
              setFieldErrors({});
            }}
          />

          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink-900">
              {packages.length > 0
                ? "Atau Pilih Nominal Bebas"
                : "Pilih Nominal Donasi"}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DONATION_PRESET_AMOUNTS.map((preset) => {
                const selected = !selectedPackage && parsedAmount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSelectedPackageId(null);
                      setAmountText(String(preset));
                      setFieldErrors({});
                    }}
                    className={cn(
                      "min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
                      selected
                        ? "border-primary bg-primary-soft text-primary-hover"
                        : "border-border-subtle bg-white text-ink-900 hover:bg-slate-50",
                    )}
                  >
                    {formatRupiah(preset)}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Atau masukkan nominal lain (Rp)"
            type="text"
            inputMode="numeric"
            value={selectedPackage ? String(parsedAmount) : amountText}
            onChange={(e) => {
              setSelectedPackageId(null);
              setAmountText(e.target.value.replace(/\D/g, ""));
              if (fieldErrors.amount) {
                setFieldErrors((prev) => ({ ...prev, amount: "" }));
              }
            }}
            placeholder="Contoh: 50000"
            error={fieldErrors.amount || fieldErrors.packageQuantity || fieldErrors.packageId}
            hint={`Minimal ${formatRupiah(DONATION_MIN_AMOUNT)} — Maksimal ${formatRupiah(DONATION_MAX_AMOUNT)}`}
          />

          <Button type="button" size="lg" fullWidth onClick={handleNextFromStep1}>
            Lanjut Isi Identitas
          </Button>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-ink-700 hover:text-ink-900"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Ubah Nominal ({formatRupiah(parsedAmount)})</span>
            </button>
          </div>

          <Input
            label="Nama Lengkap"
            required
            value={donorName}
            onChange={(e) => setDonorName(e.target.value)}
            placeholder="Nama Anda"
            error={fieldErrors.donorName}
          />

          <div className="space-y-1.5">
            <Input
              label="Email atau Nomor WhatsApp"
              required
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={donorContact}
              onChange={(e) => {
                setDonorContact(e.target.value);
                if (fieldErrors.donorContact) {
                  setFieldErrors((prev) => ({ ...prev, donorContact: "" }));
                }
              }}
              onBlur={() => {
                if (donorContact.trim() && !parsedContact.ok) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    donorContact: parsedContact.error,
                  }));
                }
              }}
              placeholder="nama@contoh.com atau 081234567890"
              error={fieldErrors.donorContact || undefined}
              hint={
                !parsedContact.ok
                  ? "Bukti donasi dikirim ke email atau WhatsApp ini."
                  : undefined
              }
            />
            {parsedContact.ok && !fieldErrors.donorContact && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                {parsedContact.type === "email" ? (
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="min-w-0 truncate">
                  {parsedContact.type === "email"
                    ? `Terdeteksi sebagai Email (${parsedContact.value})`
                    : `Terdeteksi sebagai WhatsApp (${parsedContact.value})`}
                </span>
              </p>
            )}
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border-subtle px-3 py-2 text-sm text-ink-900">
            <input
              type="checkbox"
              checked={hasOnBehalfOf}
              onChange={(e) => setHasOnBehalfOf(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>Donasi atas nama orang lain</span>
          </label>

          {hasOnBehalfOf && (
            <Input
              label="Atas Nama"
              required
              value={onBehalfOf}
              onChange={(e) => setOnBehalfOf(e.target.value)}
              placeholder="Nama keluarga atau orang yang dituju"
              error={fieldErrors.onBehalfOf}
            />
          )}

          <div className="space-y-1.5">
            <Textarea
              label="Doa atau Pesan Kebaikan (Opsional)"
              value={message}
              maxLength={DONATION_MESSAGE_MAX_LENGTH}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan doa terbaik Anda untuk program ini..."
              error={fieldErrors.message}
              hint={`${message.length}/${DONATION_MESSAGE_MAX_LENGTH} karakter`}
            />
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border-subtle px-3 py-2 text-sm text-ink-900">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>Sembunyikan nama saya (tampil sebagai Hamba Allah)</span>
          </label>

          <Button type="button" size="lg" fullWidth onClick={handleNextFromStep2}>
            Lanjut ke Ringkasan
          </Button>
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-ink-700 hover:text-ink-900"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Ubah Identitas & Doa</span>
            </button>
          </div>

          <div className="space-y-2.5 rounded-lg bg-slate-50 p-3.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
              Ringkasan Donasi
            </p>
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Program</span>
              <span className="max-w-[60%] text-right font-medium text-ink-900">
                {program.title}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Donatur</span>
              <span className="text-right font-medium text-ink-900">
                {isAnonymous ? "Hamba Allah (Anonim)" : donorName.trim()}
              </span>
            </div>
            {hasOnBehalfOf && onBehalfOf.trim() && (
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Atas Nama</span>
                <span className="text-right font-medium text-ink-900">
                  {onBehalfOf.trim()}
                </span>
              </div>
            )}
            {parsedContact.ok && (
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">
                  {parsedContact.type === "email" ? "Email" : "WhatsApp"}
                </span>
                <span className="max-w-[60%] truncate text-right font-medium text-ink-900">
                  {parsedContact.value}
                </span>
              </div>
            )}
            {selectedPackage && (
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Paket Dampak</span>
                <span className="max-w-[60%] text-right font-medium text-ink-900">
                  {selectedPackage.title} ({packageQuantity} {selectedPackage.unitLabel} ×{" "}
                  {formatRupiah(selectedPackage.unitAmount)})
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Nominal Donasi</span>
              <span className="font-medium text-ink-900">
                {formatRupiah(parsedAmount)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-500">Biaya Tambahan</span>
              <span className="font-medium text-ink-900">Rp 0</span>
            </div>
            <div className="flex justify-between gap-2 border-t border-border-subtle pt-2.5">
              <span className="font-bold text-ink-900">Total Pembayaran</span>
              <span className="text-base font-bold text-primary">
                {formatRupiah(parsedAmount)}
              </span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-ink-500">
            Metode pembayaran (QRIS, Virtual Account, atau e-wallet) akan dipilih
            pada jendela aman Midtrans Snap setelah Anda menekan tombol di bawah.
          </p>

          {isWakaf && (
            <div className="space-y-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                Ikrar Niat Wakaf Digital
              </p>
              <p className="text-xs leading-relaxed text-ink-900">
                {buildWakafPledgeText({
                  wakifName: donorName.trim() || "Wakif",
                  onBehalfOf: hasOnBehalfOf ? onBehalfOf.trim() : undefined,
                  amount: parsedAmount,
                  programTitle: program.title,
                })}
              </p>
              <label className="flex min-h-11 cursor-pointer items-start gap-2.5 pt-1 text-xs font-medium text-ink-900">
                <input
                  type="checkbox"
                  checked={wakafPledgeAccepted}
                  onChange={(e) => setWakafPledgeAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                />
                <span>
                  Saya mengikrarkan niat wakaf di atas dengan ikhlas dan memahami sertifikat ini adalah bukti kontribusi wakaf digital lembaga.
                </span>
              </label>
              {fieldErrors.wakafPledgeAccepted && (
                <p className="text-xs text-danger">
                  {fieldErrors.wakafPledgeAccepted}
                </p>
              )}
            </div>
          )}

          <PayButton
            idempotencyKey={idempotencyKey}
            payload={payload}
            disabled={isWakaf && !wakafPledgeAccepted}
            midtransClientKey={midtransClientKey}
            midtransIsProduction={midtransIsProduction}
            onError={handleServerError}
          />
        </Card>
      )}
    </div>
  );
}
