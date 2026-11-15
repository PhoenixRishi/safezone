import "server-only";
import { getAuthEnv } from "@/lib/env";

// Only sends plaintext email. No user-supplied HTML, tracking pixels, or secrets in logs.
export async function sendSafezoneEmail(to: string, subject: string, body: string) {
  const { RESEND_API_KEY, EMAIL_FROM } = getAuthEnv();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, text: body }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    // Do not log recipient, email content, auth URLs, or provider error body.
    throw new Error(`Email delivery request failed (HTTP ${response.status})`);
  }
}
