import {
  Activity,
  CircleDot,
  Cpu,
  HardDrive,
  Send,
  ShieldAlert,
  TerminalSquare,
  Wifi,
} from "lucide-react";
import type { DebuggerStatus, HealthResponse } from "../../shared/protocol";
import { isHealthReady } from "../utils/health";

interface LabBriefPanelProps {
  health: HealthResponse | null;
  connected: boolean;
  debuggerStatus: DebuggerStatus;
  onCommand: (command: string) => void;
}

const commands = [
  { command: "break phase_1", label: "阶段断点" },
  { command: "break explode_bomb", label: "失败断点" },
  { command: "run", label: "启动目标" },
  { command: "disassemble phase_1", label: "反汇编" },
  { command: "info registers", label: "寄存器" },
  { command: "x/s $rdi", label: "检查字符串" },
  { command: "nexti", label: "单步越过" },
  { command: "continue", label: "继续执行" },
] as const;

export function LabBriefPanel({
  health,
  connected,
  debuggerStatus,
  onCommand,
}: LabBriefPanelProps) {
  const debuggerLive = connected && isHealthReady(health) && debuggerStatus === "running";
  const checks = [
    { label: "LINUX", ready: health?.checks.linux === true, icon: Cpu },
    { label: "BOMB", ready: health?.checks.bomb === true, icon: HardDrive },
    {
      label: "GDB / PTY",
      ready: health?.checks.gdb === true && health?.checks.script === true,
      icon: TerminalSquare,
    },
    { label: "OBJDUMP", ready: health?.checks.objdump === true, icon: Activity },
    { label: "CONTROL", ready: connected, icon: Wifi },
  ];

  return (
    <aside className="lab-brief-panel" aria-label="Bomb Lab 基本信息与命令速查">
      <header className="panel-header lab-brief-header">
        <div>
          <span className="eyebrow">FIELD DOSSIER / LOCAL INSTANCE</span>
          <strong>LAB BRIEF</strong>
        </div>
        <ShieldAlert size={18} />
      </header>

      <div className="lab-brief-body">
        <section className="brief-block mission-block">
          <span className="brief-index">01 / MISSION</span>
          <h2>从机器代码恢复约束</h2>
          <p>这是 CS:APP 的本地 x86-64 Bomb。六个阶段依次读取输入；真正的任务是观察控制流、寄存器和内存，而不是试答案。</p>
          <div className="brief-rule"><CircleDot size={13} /> BREAK → RUN → INSPECT → SUBMIT</div>
        </section>

        <section className="brief-block">
          <span className="brief-index">02 / ENVIRONMENT</span>
          <dl className="environment-table">
            <div><dt>RUNTIME</dt><dd>{health?.runtime ?? "PROBING"}</dd></div>
            <div><dt>TARGET</dt><dd>./bomb</dd></div>
            <div><dt>ARCH</dt><dd>x86-64</dd></div>
            <div><dt>MODE</dt><dd>LOCAL / NO SCORE SERVER</dd></div>
          </dl>
          <div className="environment-checks">
            {checks.map(({ label, ready, icon: Icon }) => (
              <span key={label} className={ready ? "is-ready" : "is-offline"}>
                <Icon size={12} /><b>{label}</b><em>{ready ? "READY" : "CHECK"}</em>
              </span>
            ))}
          </div>
        </section>

        <section className="brief-block command-rack">
          <div className="command-rack-heading">
            <span className="brief-index">03 / COMMAND RACK</span>
            <span className={`brief-debugger-state ${debuggerLive ? "is-live" : ""}`}>
              <i />{debuggerLive ? "GDB LIVE" : "GDB OFFLINE"}
            </span>
          </div>
          <div className="brief-command-grid">
            {commands.map(({ command, label }) => (
              <button
                type="button"
                key={command}
                disabled={!debuggerLive}
                onClick={() => onCommand(command)}
                title={`发送到 GDB：${command}`}
              >
                <span>{label}</span><code>{command}</code><Send size={11} />
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}
