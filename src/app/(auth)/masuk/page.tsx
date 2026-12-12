import { LoginForm } from "@/features/auth/components/login-form";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const safeCallback = sanitizeCallbackUrl(params.callbackUrl, "/akun");

  return (
    <div className="px-4 py-6">
      <LoginForm callbackUrl={safeCallback} />
    </div>
  );
}
