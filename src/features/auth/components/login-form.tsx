"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  loginAction,
  type AuthActionState,
} from "@/features/auth/actions/auth-actions";

const INITIAL_STATE: AuthActionState = {};

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [email, setEmail] = useState("");
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE,
  );

  return (
    <Card className="space-y-5 p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-ink-900">Masuk ke Akun</h2>
        <p className="text-xs text-ink-500">
          Pantau riwayat donasi dan zakat Anda dengan mudah.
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
          name="email"
          type="email"
          label="Email"
          placeholder="nama@contoh.id"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          name="password"
          type="password"
          label="Password"
          placeholder="Masukkan password"
          autoComplete="current-password"
          maxLength={72}
          required
        />
        <div className="flex justify-end">
          <Link
            href="/lupa-password"
            className="text-xs font-medium text-primary hover:text-primary-hover"
          >
            Lupa password?
          </Link>
        </div>
        <Button type="submit" fullWidth loading={isPending}>
          <LogIn className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
          Masuk
        </Button>
      </form>

      <p className="text-center text-xs text-ink-500">
        Belum punya akun?{" "}
        <Link
          href="/daftar"
          className="font-semibold text-primary hover:text-primary-hover"
        >
          Daftar sekarang
        </Link>
      </p>
    </Card>
  );
}
