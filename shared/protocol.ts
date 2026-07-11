export type SessionStatus =
  | "idle"
  | "starting"
  | "running"
  | "exploded"
  | "completed"
  | "stopped"
  | "error";

export type DebuggerStatus = "idle" | "starting" | "running" | "stopped" | "error";

export interface SessionSnapshot {
  status: SessionStatus;
  currentPhase: number;
  defusedPhases: number[];
  secretFound: boolean;
  secretDefused: boolean;
  lastError?: string;
}

export interface HealthResponse {
  ready: boolean;
  runtime: string;
  bombPath: string;
  bombSha256: string | null;
  checks: {
    linux: boolean;
    bomb: boolean;
    gdb: boolean;
    objdump: boolean;
    stdbuf: boolean;
    script: boolean;
  };
  diagnostics: string[];
}

export type ClientMessage =
  | { type: "session:start" }
  | { type: "session:submit"; text: string }
  | { type: "session:restart" }
  | { type: "session:stop" }
  | { type: "debugger:start" }
  | { type: "debugger:input"; data: string }
  | { type: "debugger:stop" };

export type ServerMessage =
  | { type: "session:snapshot"; snapshot: SessionSnapshot }
  | { type: "process:output"; text: string; channel: "stdout" | "diagnostic" }
  | { type: "phase:defused"; phase: number }
  | { type: "bomb:exploded" }
  | { type: "session:completed" }
  | { type: "secret:found" }
  | { type: "secret:defused" }
  | { type: "session:error"; message: string }
  | { type: "debugger:status"; status: DebuggerStatus }
  | { type: "debugger:output"; data: string }
  | { type: "debugger:error"; message: string };

export function isClientMessage(value: unknown): value is ClientMessage {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  const message = value as { type?: unknown; text?: unknown; data?: unknown };
  const keys = Object.keys(value);
  if (message.type === "session:submit") {
    return keys.length === 2 && keys.includes("text") && typeof message.text === "string";
  }
  if (message.type === "debugger:input") {
    return keys.length === 2 && keys.includes("data") && typeof message.data === "string";
  }
  return (
    keys.length === 1 &&
    [
      "session:start",
      "session:restart",
      "session:stop",
      "debugger:start",
      "debugger:stop",
    ].includes(String(message.type))
  );
}
