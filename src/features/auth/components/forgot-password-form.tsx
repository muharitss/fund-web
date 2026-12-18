"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  requestPasswordResetAction,
  type AuthActionState,
} from "@/features/auth/actions/auth-actions";

const INITIAL_STATE: AuthActionState = {};

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [state, formAction, isPending] = useActionState(
    requestPasswordResetAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.success) {
      setEmail("");
    }
  }, [state]);

  return (
    <Card className="space-y-5 p-5">
      <div className="space-y-1">
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Mail className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-ink-900">Lupa Password</h2>
        <p className="text-xs text-ink-500">
          Masukkan email akun Anda. Kami akan mengirimkan tautan reset password
          yang berlaku selama 30 menit.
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

      {state.success && (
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
      )}

      <form action={formAction} className="space-y-4">
        <Input
          name="email"
          type="email"
          label="Email Terdaftar"
          placeholder="nama@contoh.id"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={state.fieldErrors?.email}
          required
        />
        <Button type="submit" fullWidth loading={isPending}>
          Kirim Tautan Reset
        </Button>
      </form>

      <div className="text-center">
        <Link
          href="/masuk"
          className="inline-flex min-h-11 items-center justify-center px-3 text-xs font-semibold text-primary hover:text-primary-hover"
        >
          Kembali ke Halaman Masuk
        </Link>
      </div>
    </Card>
  );
}
