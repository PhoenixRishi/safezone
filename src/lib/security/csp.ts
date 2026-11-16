export function buildCsp(nonce: string, isDevelopment: boolean, isHttps: boolean): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    // Next.js/Tailwind styles require inline style allowances; scripts do not.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://api.maptiler.com",
    "font-src 'self' data:",
    "connect-src 'self' https://api.maptiler.com",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(!isDevelopment && isHttps ? ["upgrade-insecure-requests"] : []),
  ].filter(Boolean).join("; ");
}
