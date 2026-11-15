"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { registrationSchema, loginSchema, forgotSchema, resetSchema } from "@/lib/auth/validation";

type Mode = "signup" | "login" | "forgot" | "reset" | "resend";
const captions: Record<Mode, string> = {
  signup: "Create your personal SafeZone account",
  login: "Sign in to SafeZone",
  forgot: "Reset your password",
  reset: "Choose a new password",
  resend: "Request another verification email",
};
const fieldStyle = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-950 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-slate-600 dark:bg-slate-900 dark:text-white";

export function AuthForm({ mode, token }: { mode: Mode; token?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setMessage("");
    const input = new FormData(event.currentTarget);
    const name = String(input.get("name") || "");
    const username = String(input.get("username") || "");
    const identifier = String(input.get("identifier") || "");
    const email = String(input.get("email") || "");
    const password = String(input.get("password") || "");
    setPending(true);
    try {
      if (mode === "signup") {
        const result = registrationSchema.safeParse({ name, username, email, password });
        if (!result.success) throw new Error(result.error.issues[0].message);
        const response = await authClient.signUp.email({ ...result.data, callbackURL: "/login?verified=1" });
        if (response.error) throw new Error(response.error.message || "Registration failed");
        router.push("/check-email");
      } else if (mode === "login") {
        const result = loginSchema.safeParse({ identifier, password });
        if (!result.success) throw new Error(result.error.issues[0].message);
        const inputName = result.data.identifier.trim();
        const response = inputName.includes("@")
          ? await authClient.signIn.email({ email: inputName.toLowerCase(), password })
          : await authClient.signIn.username({ username: inputName.toLowerCase(), password });
        if (response.error) throw new Error(response.error.message || "Unable to sign in");
        router.push("/account"); router.refresh();
      } else if (mode === "forgot") {
        const parsed = forgotSchema.safeParse({ email });
        if (!parsed.success) throw new Error(parsed.error.issues[0].message);
        await authClient.requestPasswordReset({ email: parsed.data.email, redirectTo: "/reset-password" });
        setMessage("If this account exists, a password reset email will be sent.");
      } else if (mode === "reset") {
        const parsed = resetSchema.safeParse({ token, newPassword: password });
        if (!parsed.success) throw new Error(parsed.error.issues[0].message);
        const response = await authClient.resetPassword(parsed.data);
        if (response.error) throw new Error(response.error.message || "Reset link has expired");
        router.push("/login?reset=1");
      } else {
        const parsed = forgotSchema.safeParse({ email });
        if (!parsed.success) throw new Error(parsed.error.issues[0].message);
        await authClient.sendVerificationEmail({ email: parsed.data.email, callbackURL: "/login?verified=1" });
        setMessage("If this address is eligible, a verification email will be sent.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request failed, please retry.");
    } finally { setPending(false); }
  }

  const field = (id: string, label: string, type = "text", autoComplete = "off") => (
    <label key={id} className="block text-sm font-medium">
      {label}
      <input id={id} name={id} type={type} required autoComplete={autoComplete}
        minLength={id === "password" && mode === "signup" ? 8 : undefined}
        maxLength={id === "password" ? 128 : undefined}
        className={fieldStyle} />
    </label>
  );

  return (
    <main id="main" className="mx-auto max-w-md px-5 py-12">
      <h1 className="text-2xl font-extrabold">{captions[mode]}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Your exact incident location will never be published as part of your account.</p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        {mode === "signup" && <>{field("name", "Full name", "text", "name")}{field("username", "Username", "text", "username")}</>}
        {(mode === "signup" || mode === "forgot" || mode === "resend") && field("email", "Email address", "email", "email")}
        {mode === "login" && field("identifier", "Email or username", "text", "username")}
        {(mode === "signup" || mode === "login" || mode === "reset") && field("password", mode === "reset" ? "New password (at least 8 characters)" : "Password", "password", mode === "login" ? "current-password" : "new-password")}
        {error && <p role="alert" className="rounded-lg bg-rose-100 px-3 py-2 text-sm text-rose-900">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-emerald-100 px-3 py-2 text-sm text-emerald-950">{message}</p>}
        <button type="submit" disabled={pending || (mode === "reset" && !token)}
          className="w-full rounded-lg bg-rose-700 px-4 py-3 font-semibold text-white hover:bg-rose-800 disabled:opacity-60">
          {pending ? "Working…" : mode === "signup" ? "Create account" : mode === "login" ? "Sign in" : mode === "forgot" ? "Email reset link" : mode === "reset" ? "Reset password" : "Resend email"}
        </button>
        {mode === "reset" && !token && <p role="alert" className="text-sm text-rose-700">Missing reset token. Request a new reset email.</p>}
      </form>
      {mode === "login" && process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED === "true" &&
        <button type="button" disabled={pending} onClick={async () => {
          setPending(true);
          try {
            const result = await authClient.signIn.social({ provider: "google", callbackURL: "/account" });
            if (result.error) throw new Error(result.error.message || "Google login failed");
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Google login failed");
            setPending(false);
          }
        }} className="mt-5 w-full rounded-lg border border-slate-400 p-3 text-sm font-semibold">Continue with Google</button>}
      <nav className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-rose-700 underline underline-offset-4 dark:text-rose-300" aria-label="Account links">
        {mode !== "login" && <Link href="/login">Sign in</Link>}
        {mode !== "signup" && <Link href="/signup">Create account</Link>}
        {mode !== "forgot" && <Link href="/forgot-password">Forgot password?</Link>}
      </nav>
    </main>
  );
}
