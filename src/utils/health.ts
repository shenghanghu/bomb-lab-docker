import type { HealthResponse } from "../../shared/protocol";

export function isHealthReady(health: HealthResponse | null | undefined): boolean {
  if (!health) return false;
  const { linux, bomb, gdb, objdump, stdbuf, script } = health.checks;
  return linux && bomb && gdb && objdump && stdbuf && script;
}
