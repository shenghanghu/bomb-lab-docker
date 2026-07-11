import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import { promisify } from "node:util";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { spawn } from "node:child_process";
import type { HealthResponse } from "../shared/protocol.js";
import type { BombConfig } from "./config.js";
import { BombOutputParser, type BombEvent } from "./bombParser.js";

const execFileAsync = promisify(execFile);

export interface BombRunnerEvents {
  output: [runId: number, text: string];
  diagnostic: [runId: number, text: string];
  bombEvent: [runId: number, event: BombEvent];
  started: [runId: number];
  exited: [runId: number, code: number | null, expected: boolean];
  error: [runId: number, error: Error];
}

interface ActiveRun {
  id: number;
  child: ChildProcessWithoutNullStreams;
  parser: BombOutputParser;
  stopping: boolean;
  inputBackpressured: boolean;
  closed: Promise<void>;
  resolveClosed: () => void;
}

export class BombRunner extends EventEmitter<BombRunnerEvents> {
  private currentRun: ActiveRun | null = null;
  private nextRunId = 1;

  constructor(private readonly config: BombConfig) {
    super();
  }

  get active(): boolean {
    return this.currentRun !== null;
  }

  start(): number {
    if (this.currentRun) throw new Error("A bomb session is already active.");

    const args = ["-o0", "-e0", this.config.bombExecutable];

    const child = spawn("stdbuf", args, {
      cwd: this.config.bombDirectory,
      detached: process.platform !== "win32",
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let resolveClosed: () => void = () => {};
    const closed = new Promise<void>((resolve) => {
      resolveClosed = resolve;
    });
    const run: ActiveRun = {
      id: this.nextRunId++,
      child,
      parser: new BombOutputParser(),
      stopping: false,
      inputBackpressured: false,
      closed,
      resolveClosed,
    };
    this.currentRun = run;

    child.once("spawn", () => {
      if (this.currentRun === run) this.emit("started", run.id);
    });
    child.stdout.on("data", (buffer: Buffer) => {
      if (this.currentRun !== run || run.stopping) return;
      const text = buffer.toString("utf8");
      this.emit("output", run.id, text);
      for (const event of run.parser.push(text)) this.emit("bombEvent", run.id, event);
    });
    child.stderr.on("data", (buffer: Buffer) => {
      if (this.currentRun !== run || run.stopping) return;
      const text = buffer.toString("utf8").trim();
      if (text) this.emit("diagnostic", run.id, text);
    });
    child.once("error", (error) => {
      if (this.currentRun === run && !run.stopping) this.emit("error", run.id, error);
    });
    child.once("close", (code) => {
      const isCurrent = this.currentRun === run;
      if (isCurrent && !run.stopping) {
        for (const event of run.parser.flush()) this.emit("bombEvent", run.id, event);
      }
      if (isCurrent) this.currentRun = null;
      run.resolveClosed();
      this.emit("exited", run.id, code, run.stopping);
    });
    return run.id;
  }

  submit(text: string): void {
    const run = this.currentRun;
    if (!run || run.stopping || !run.child.stdin.writable) {
      throw new Error("The bomb is not running.");
    }
    if (run.inputBackpressured) {
      throw new Error("The bomb input channel is temporarily saturated.");
    }
    const byteLength = Buffer.byteLength(text, "utf8");
    if (byteLength > 512) throw new Error("Input must be 512 bytes or fewer.");
    if (/[\r\n\0]/.test(text)) throw new Error("Input must contain exactly one line.");
    if (!run.child.stdin.write(`${text}\n`)) {
      run.inputBackpressured = true;
      run.child.stdin.once("drain", () => {
        run.inputBackpressured = false;
      });
    }
  }

  async stop(): Promise<void> {
    const run = this.currentRun;
    if (!run) return;
    if (!run.stopping) {
      run.stopping = true;
      run.child.stdin.end();
      terminateProcessGroup(run.child, "SIGTERM");
      setTimeout(() => {
        if (this.currentRun === run) terminateProcessGroup(run.child, "SIGKILL");
      }, 800).unref();
    }
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        run.closed,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Timed out while stopping the previous bomb process.")),
            3000,
          );
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

function terminateProcessGroup(
  child: ChildProcessWithoutNullStreams,
  signal: NodeJS.Signals,
): void {
  if (!child.pid) return;
  try {
    if (process.platform !== "win32") process.kill(-child.pid, signal);
    else child.kill(signal);
  } catch {
    child.kill(signal);
  }
}

async function commandExists(command: string): Promise<boolean> {
  try {
    await execFileAsync(command, ["--version"], { windowsHide: true, timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function probeBombEnvironment(
  config: BombConfig,
): Promise<HealthResponse> {
  const diagnostics: string[] = [];
  const checks = {
    linux: process.platform === "linux",
    bomb: false,
    gdb: false,
    objdump: false,
    stdbuf: false,
    script: false,
  };
  let bombSha256: string | null = null;

  if (!checks.linux) diagnostics.push("The Bomb Lab runtime requires Linux.");

  try {
    await access(config.bombPath, constants.X_OK);
    checks.bomb = true;
  } catch {
    diagnostics.push(`Bomb is missing or not executable: ${config.bombPath}`);
  }

  for (const key of ["gdb", "objdump", "stdbuf", "script"] as const) {
    checks[key] = await commandExists(key);
    if (!checks[key]) diagnostics.push(`${key} check failed.`);
  }

  if (checks.bomb) {
    try {
      const content = await readFile(config.bombPath);
      bombSha256 = createHash("sha256").update(content).digest("hex");
    } catch {
      diagnostics.push("Could not calculate the bomb SHA-256 hash.");
    }
  }

  return {
    ready:
      checks.linux &&
      checks.bomb &&
      checks.gdb &&
      checks.objdump &&
      checks.stdbuf &&
      checks.script,
    runtime: config.runtime,
    bombPath: config.bombPath,
    bombSha256,
    checks,
    diagnostics,
  };
}
