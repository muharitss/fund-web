"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  changePasswordAction,
  type ProfileActionState,
} from "@/features/users/actions/profile-actions";

const INITIAL_STATE: ProfileActionState = { status: "idle" };

export function ChangePasswordForm() {
  const { showToast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(
    changePasswordAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      if (state.message) {
        showToast({ message: state.message, variant: "success" });
      }
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, showToast]);

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-ink-900">Ganti Password</h2>
        <p className="text-xs text-ink-500">
          Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.
        </p>
      </div>

      <form ref={formRef} action={action} className="space-y-3.5">
        <Input
          label="Password Saat Ini"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          maxLength={72}
          required
          error={state.fieldErrors?.currentPassword}
        />

        <Input
          label="Password Baru"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          error={state.fieldErrors?.newPassword}
        />

        <Input
          label="Konfirmasi Password Baru"
          name="confirmNewPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          error={state.fieldErrors?.confirmNewPassword}
        />

        {state.status === "error" && state.message && (
          <p className="text-xs text-danger">{state.message}</p>
        )}

        <Button type="submit" variant="outline" fullWidth loading={pending}>
          Ubah Password
        </Button>
      </form>
    </Card>
  );
}
