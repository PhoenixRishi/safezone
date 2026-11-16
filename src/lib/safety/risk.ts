export const SEVERITY_WEIGHTS = {
  uneasy: 1,
  threatened: 3,
  dangerous: 6,
} as const;
export type Severity = keyof typeof SEVERITY_WEIGHTS;
export type RiskLevel = "low" | "medium" | "high" | "critical";
export const HALF_LIFE_DAYS = 14;
export const REPORT_RETENTION_DAYS = 90;
export const PUBLIC_MIN_REPORTERS = 3;

/** Deterministic counterpart to the Postgres risk formula, for tests and previews. */
export function decayedWeight(severity: Severity, elapsedDays: number): number {
  if (!Number.isFinite(elapsedDays) || elapsedDays < 0) throw new RangeError("Invalid age");
  return SEVERITY_WEIGHTS[severity] * Math.pow(0.5, elapsedDays / HALF_LIFE_DAYS);
}
export function riskLevel(score: number): RiskLevel {
  if (!Number.isFinite(score) || score < 0) throw new RangeError("Invalid score");
  if (score < 4) return "low";
  if (score < 9) return "medium";
  if (score < 18) return "high";
  return "critical";
}
/** Only independently reported, corroborated zones can become public. */
export function isPubliclyVisible(reporterIds: readonly string[]): boolean {
  return new Set(reporterIds).size >= PUBLIC_MIN_REPORTERS;
}
