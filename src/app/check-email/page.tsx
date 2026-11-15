import { AuthForm } from "@/components/auth/auth-form";
export default function CheckEmail() {
  return <><div className="mx-auto mt-8 max-w-md px-5"><p role="status" className="rounded-lg bg-emerald-100 p-4 text-sm text-emerald-950">Check your inbox for your SafeZone verification email. You must verify your address before signing in.</p></div><AuthForm mode="resend" /></>;
}
