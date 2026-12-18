"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  registerAction,
  type AuthActionState,
} from "@/features/auth/actions/auth-actions";

const INITIAL_STATE: AuthActionState = {};

export function RegisterForm({ callbackUrl }: { callbackUrl: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [state, formAction, isPending] = useActionState(
    registerAction,
    INITIAL_STATE,
  );

  return (
    <Card className="space-y-5 p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-ink-900">Buat Akun Baru</h2>
        <p className="text-xs text-ink-500">
          Daftar gratis untuk menyimpan riwayat kebaikan Anda.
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

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <Input
          name="name"
          type="text"
          label="Nama Lengkap"
          placeholder="Contoh: Ahmad Fauzi"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={state.fieldErrors?.name}
          required
        />
        <Input
          name="email"
          type="email"
          label="Email"
          placeholder="nama@contoh.id"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={state.fieldErrors?.email}
          required
        />
        <Input
          name="password"
          type="password"
          label="Password"
          placeholder="Minimal 8 karakter (huruf & angka)"
          autoComplete="new-password"
          hint="Minimal 8 karakter, maksimal 72 karakter, kombinasi huruf dan angka."
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={state.fieldErrors?.password}
          required
        />
        <Input
          name="confirmPassword"
          type="password"
          label="Konfirmasi Password"
          placeholder="Ulangi password"
          autoComplete="new-password"
          maxLength={72}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={state.fieldErrors?.confirmPassword}
          required
        />
        <Button type="submit" fullWidth loading={isPending}>
          <UserPlus className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
          Daftar
        </Button>
      </form>

      <p className="text-center text-xs text-ink-500">
        Sudah memiliki akun?{" "}
        <Link
          href="/masuk"
          className="font-semibold text-primary hover:text-primary-hover"
        >
          Masuk di sini
        </Link>
      </p>
    </Card>
  );
}
