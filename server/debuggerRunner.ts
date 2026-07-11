import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { EventEmitter } from "node:events";
import { StringDecoder } from "node:string_decoder";
import type { BombConfig } from "./config.js";

export interface DebuggerRunnerEvents {
  output: [runId: number, data: string];
  started: [runId: number];
  exited: [runId: number, code: number | null, expected: boolean];
  error: [runId: number, error: Error];
}

interface ActiveRun {
  id: number;
  child: ChildProcessWithoutNullStreams;
  stopping: boolean;
  inputBackpressured: boolean;
  closed: Promise<void>;
  resolveClosed: () => void;
}

function quoteShell(value: string): string {
  return `'${value.replaceAll("'", `'"'"'`)}'`;
}

function gdbCommand(executable: string): string {
  return (
    "stty cols 120 rows 32; exec gdb --nx --quiet " +
    "-ex 'set pagination off' -ex 'set confirm off' " +
    `-ex 'set disassembly-flavor att' ${quoteShell(executable)}`
  );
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

export class DebuggerRunner extends EventEmitter<DebuggerRunnerEvents> {
  private currentRun: ActiveRun | null = null;
  private nextRunId = 1;

  constructor(private readonly config: BombConfig) {
    super();
  }

  get active(): boolean {
    return this.currentRun !== null;
  }

  start(): number {
    if (this.currentRun) throw new Error("A debugger session is already active.");

    const child = spawn(
      "script",
      [
        "-q",
        "-e",
        "-f",
        "-E",
        "never",
        "-c",
        gdbCommand(this.config.bombExecutable),
        "/dev/null",
      ],
      {
        cwd: this.config.bombDirectory,
        detached: process.platform !== "win32",
        shell: false,
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );

    let resolveClosed: () => void = () => {};
    const closed = new Promise<void>((resolve) => {
      resolveClosed = resolve;
    });
    const run: ActiveRun = {
      id: this.nextRunId++,
      child,
      stopping: false,
      inputBackpressured: false,
      closed,
      resolveClosed,
    };
    this.currentRun = run;
    const decoder = new StringDecoder("utf8");
    let ready = false;
    let promptWindow = "";

    child.stdout.on("data", (buffer: Buffer) => {
      if (this.currentRun !== run) return;
      const data = decoder.write(buffer);
      this.emit("output", run.id, data);
      if (!ready) {
        promptWindow = `${promptWindow}${data}`.slice(-256);
        if (promptWindow.includes("(gdb)")) {
          ready = true;
          this.emit("started", run.id);
        }
      }
    });
    child.stderr.on("data", (buffer: Buffer) => {
      if (this.currentRun !== run) return;
      const text = buffer.toString("utf8").trim();
      if (!text) return;
      this.emit("output", run.id, `\r\n\x1b[31m[bridge] ${text}\x1b[0m\r\n`);
    });
    child.once("error", (error) => {
      if (this.currentRun === run && !run.stopping) this.emit("error", run.id, error);
    });
    child.once("close", (code) => {
      const isCurrent = this.currentRun === run;
      const trailing = decoder.end();
      if (isCurrent && trailing) this.emit("output", run.id, trailing);
      if (isCurrent) this.currentRun = null;
      run.resolveClosed();
      this.emit("exited", run.id, code, run.stopping);
    });

    return run.id;
  }

  input(data: string): void {
    const run = this.currentRun;
    if (!run || run.stopping || !run.child.stdin.writable) {
      throw new Error("The debugger is not running.");
    }
    if (run.inputBackpressured) {
      throw new Error("The debugger input channel is temporarily saturated.");
    }
    if (Buffer.byteLength(data, "utf8") > 4096) {
      throw new Error("Debugger input must be 4096 bytes or fewer.");
    }
    if (!run.child.stdin.write(data)) {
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
      if (run.child.stdin.writable) {
        run.child.stdin.write("\x03");
        setTimeout(() => {
          if (this.currentRun === run && run.child.stdin.writable) {
            run.child.stdin.write("quit\r");
          }
        }, 100).unref();
      }
      setTimeout(() => {
        if (this.currentRun === run) terminateProcessGroup(run.child, "SIGTERM");
      }, 800).unref();
      setTimeout(() => {
        if (this.currentRun === run) terminateProcessGroup(run.child, "SIGKILL");
      }, 1600).unref();
    }

    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        run.closed,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Timed out while stopping GDB.")), 3000);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
