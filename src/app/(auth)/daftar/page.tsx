import { RegisterForm } from "@/features/auth/components/register-form";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";

export default async function DaftarPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const safeCallback = sanitizeCallbackUrl(params.callbackUrl, "/akun");

  return (
    <div className="px-4 py-6">
      <RegisterForm callbackUrl={safeCallback} />
    </div>
  );
}
