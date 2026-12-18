"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  resetPasswordAction,
  type AuthActionState,
} from "@/features/auth/actions/auth-actions";

const INITIAL_STATE: AuthActionState = {};

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [state, formAction, isPending] = useActionState(
    resetPasswordAction,
    INITIAL_STATE,
  );

  if (!token) {
    return (
      <Card className="space-y-4 p-5">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-ink-900">
            Tautan Tidak Valid
          </h2>
          <p className="text-xs text-ink-500">
            Token reset password tidak ditemukan pada URL ini. Silakan ajukan
            permintaan reset password baru.
          </p>
        </div>
        <Link
          href="/lupa-password"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Minta Tautan Baru
        </Link>
      </Card>
    );
  }

  return (
    <Card className="space-y-5 p-5">
      <div className="space-y-1">
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-ink-900">
          Atur Password Baru
        </h2>
        <p className="text-xs text-ink-500">
          Gunakan minimal 8 karakter yang mengandung kombinasi huruf dan angka.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          {state.error}
        </div>
      )}

      {state.success ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-primary-soft px-3.5 py-3 text-xs font-medium text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{state.success}</span>
          </div>
          <Link
            href="/masuk"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Masuk Sekarang
          </Link>
        </div>
      ) : (
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="token" value={token} />
          <Input
            name="password"
            type="password"
            label="Password Baru"
            placeholder="Minimal 8 karakter (huruf & angka)"
            autoComplete="new-password"
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={state.fieldErrors?.password}
            required
          />
          <Input
            name="confirmPassword"
            type="password"
            label="Konfirmasi Password Baru"
            placeholder="Ulangi password baru"
            autoComplete="new-password"
            maxLength={72}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={state.fieldErrors?.confirmPassword}
            required
          />
          <Button type="submit" fullWidth loading={isPending}>
            Simpan Password Baru
          </Button>
        </form>
      )}
    </Card>
  );
}
