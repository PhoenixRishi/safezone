import { AuthForm } from "@/components/auth/auth-form";
export default async function Login({ searchParams }: { searchParams: Promise<{ verified?: string; reset?: string; invited?: string }> }) {
  const params = await searchParams;
  return <>{(params.verified === "1" || params.reset === "1" || params.invited === "1") &&
    <p role="status" className="mx-auto mt-5 max-w-md rounded-lg bg-emerald-100 p-3 text-sm text-emerald-950">
      {params.verified === "1" ? "Email verified. You can now sign in." : params.invited === "1" ? "Police invitation accepted. Sign in again to activate your new role." : "Password updated. Sign in again."}
    </p>}
    <AuthForm mode="login" /></>;
}
