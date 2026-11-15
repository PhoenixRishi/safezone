export type DependencyState = "up" | "down";

export function getHealthResult(database: DependencyState, redis: DependencyState) {
  const healthy = database === "up" && redis === "up";
  return {
    status: healthy ? "ok" as const : "degraded" as const,
    checks: { database, redis },
  };
}
