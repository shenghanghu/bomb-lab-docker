import {
  ArrowLeft,
  ArrowDown,
  BookOpen,
  Cpu,
  Gauge,
  Power,
  RefreshCcw,
  ShieldCheck,
  TerminalSquare,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HealthResponse } from "../../shared/protocol";
import { isHealthReady } from "../utils/health";

interface OnboardingConsoleProps {
  open: boolean;
  required: boolean;
  health: HealthResponse | null;
  loading: boolean;
  connected: boolean;
  onRefresh: () => Promise<HealthResponse>;
  onComplete: () => void;
  onClose: () => void;
}

const story = [
  {
    image: "/assets/comic/intro-01.png",
    alt: "深夜实验室里，学生第一次观察六模块训练装置",
    kicker: "02:13 / SYSTEMS LAB",
    title: "读取任务档案",
    caption: "凌晨 02:13，系统实验室收到一颗不会倒计时、却会惩罚每次错误的逻辑炸弹。",
  },
  {
    image: "/assets/comic/intro-02.png",
    alt: "学生研究显示控制流与六道锁的屏幕",
    kicker: "THE CHALLENGE",
    title: "识别威胁模型",
    caption: "Dr. Evil 留下六道机器级指令锁。猜测只会让它爆炸。",
  },
  {
    image: "/assets/comic/intro-03.png",
    alt: "学生在调试工作站观察训练装置的机器证据",
    kicker: "OBSERVE / VERIFY",
    title: "接通分析工具",
    caption: "真正的工具是 Linux 容器、GDB 与 objdump：观察、验证，再行动。",
  },
  {
    image: "/assets/comic/intro-04.png",
    alt: "学生合上工具链主电闸，四路指示灯亮起",
    kicker: "YOUR TURN",
    title: "取得工作台控制权",
    caption: "合上工具链电闸。现在，你不是猜答案的人，而是拆解程序的人。",
  },
] as const;

type BreakerId = "linux" | "bomb" | "gdb" | "objdump";

const breakers: Array<{
  id: BreakerId;
  label: string;
  sublabel: string;
  icon: typeof Cpu;
}> = [
  { id: "linux", label: "LINUX", sublabel: "CONTAINER OS", icon: Cpu },
  { id: "bomb", label: "BOMB", sublabel: "ORIGINAL BINARY", icon: ShieldCheck },
  { id: "gdb", label: "GDB", sublabel: "DEBUGGER + PTY", icon: TerminalSquare },
  { id: "objdump", label: "OBJDUMP", sublabel: "DISASSEMBLER", icon: Gauge },
];

function breakerPasses(id: BreakerId, health: HealthResponse | null) {
  if (!health) return false;
  if (id === "gdb") return health.checks.gdb && health.checks.script;
  return health.checks[id];
}

export function OnboardingConsole({
  open,
  required,
  health,
  loading,
  connected,
  onRefresh,
  onComplete,
  onClose,
}: OnboardingConsoleProps) {
  const [stage, setStage] = useState<"story" | "power">("story");
  const [panel, setPanel] = useState(0);
  const [advanceLocked, setAdvanceLocked] = useState(false);
  const advanceTimerRef = useRef<number | null>(null);
  const [latched, setLatched] = useState<Record<BreakerId, boolean>>({
    linux: false,
    bomb: false,
    gdb: false,
    objdump: false,
  });
  const [diagnostic, setDiagnostic] = useState("逐一合上断路器，确认本机工具真实可用。");

  useEffect(() => {
    if (open) {
      setStage("story");
      setPanel(0);
      setLatched({ linux: false, bomb: false, gdb: false, objdump: false });
      setDiagnostic("逐一合上断路器，确认本机工具真实可用。");
    }
  }, [open]);

  useEffect(() => () => {
    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
  }, []);

  const allLatched = breakers.every(({ id }) => latched[id]);
  const canArm = allLatched && isHealthReady(health) && connected;
  const currentStory = story[panel];

  useEffect(() => {
    if (canArm) {
      setDiagnostic("四路工具链已经接通。请点击右下角「解锁工作台」进入控制台。");
    }
  }, [canArm]);

  if (!open) return null;

  async function toggleBreaker(id: BreakerId) {
    if (latched[id]) {
      setLatched((current) => ({ ...current, [id]: false }));
      return;
    }
    const value = health ?? (await onRefresh());
    if (breakerPasses(id, value)) {
      setLatched((current) => ({ ...current, [id]: true }));
      setDiagnostic(`${breakers.find((item) => item.id === id)?.label} 检查通过，回路已锁定。`);
    } else {
      const refreshed = await onRefresh();
      if (breakerPasses(id, refreshed)) {
        setLatched((current) => ({ ...current, [id]: true }));
        setDiagnostic(`${breakers.find((item) => item.id === id)?.label} 检查通过，回路已锁定。`);
      } else {
        setDiagnostic(refreshed.diagnostics[0] ?? `${id} 检查失败，请确认 Docker Runtime 与容器工具链。`);
      }
    }
  }

  async function recheck() {
    const value = await onRefresh();
    setLatched((current) => ({
      linux: current.linux && breakerPasses("linux", value),
      bomb: current.bomb && breakerPasses("bomb", value),
      gdb: current.gdb && breakerPasses("gdb", value),
      objdump: current.objdump && breakerPasses("objdump", value),
    }));
    setDiagnostic(isHealthReady(value) ? "工具链自检通过。现在逐一确认并合上断路器。" : value.diagnostics[0] ?? "仍有工具未就绪。");
  }

  function advanceStory() {
    if (advanceLocked) return;
    setAdvanceLocked(true);
    if (panel < story.length - 1) setPanel((value) => value + 1);
    else setStage("power");
    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => setAdvanceLocked(false), 420);
  }

  return (
    <div className="onboarding-overlay" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <section className={`onboarding-console stage-${stage}`}>
        <header className="onboarding-header">
          <div>
            <span className="eyebrow">BOMB LAB / MISSION ZERO</span>
            <h1 id="onboarding-title">机器证据不会说谎</h1>
          </div>
          {!required && (
            <button className="icon-button" type="button" onClick={onClose} aria-label="关闭任务简报" title="关闭任务简报"><X size={18} /></button>
          )}
        </header>

        {stage === "story" ? (
          <>
            <div className="comic-grid is-single-step" aria-live="polite">
              <figure key={currentStory.image} className="is-current is-revealed">
                <img src={currentStory.image} alt={currentStory.alt} />
                <figcaption>
                  <span>STEP {String(panel + 1).padStart(2, "0")} / {currentStory.kicker}</span>
                  <strong>{currentStory.title}</strong>
                  <p>{currentStory.caption}</p>
                  <small>任务已暂停，等待你的操作。</small>
                </figcaption>
              </figure>
            </div>
            <footer className="comic-controls">
              <div className="story-progress" aria-label={`第 ${panel + 1} 格，共 4 格`}>
                {story.map((_, index) => <i key={index} className={index <= panel ? "is-active" : ""} />)}
                <span>{panel + 1} / 4</span>
              </div>
              <div>
                <button className="icon-button" type="button" disabled={panel === 0} onClick={() => setPanel((value) => value - 1)} aria-label="上一格"><ArrowLeft size={18} /></button>
                <button className="command-button tutorial-continue" type="button" disabled={advanceLocked} onClick={advanceStory}>
                  {panel < 3 ? <>继续 <ArrowDown size={16} /></> : <><Power size={16} /> 进入工具链自检</>}
                </button>
              </div>
            </footer>
          </>
        ) : (
          <div className="power-stage">
            <div className="power-stage-heading">
              <BookOpen size={22} />
              <div><span>TOOLCHAIN PRE-FLIGHT</span><h2>给分析工具上电</h2><p>这些开关只确认工具可用，不会安装软件，也不会启动 Bomb。</p></div>
            </div>
            <div className="breaker-bank">
              {breakers.map(({ id, label, sublabel, icon: Icon }) => {
                const on = latched[id];
                return (
                  <button key={id} type="button" role="switch" aria-checked={on} className={`breaker ${on ? "is-on" : ""}`} onClick={() => void toggleBreaker(id)} disabled={loading}>
                    <span className="breaker-label"><Icon size={18} /><b>{label}</b><small>{sublabel}</small></span>
                    <span className="breaker-track"><i /><em>{on ? "VERIFIED" : "CHECK"}</em></span>
                  </button>
                );
              })}
            </div>
            <div className="interlock-row">
              <span className={health?.checks.stdbuf ? "is-good" : "is-bad"}><i /> I/O BUFFER / STDBUF</span>
              <span className={connected ? "is-good" : "is-bad"}><i /> CONTROL LINK / WEBSOCKET</span>
              <button type="button" onClick={() => void recheck()} disabled={loading}><RefreshCcw size={14} /> {loading ? "CHECKING" : "RECHECK"}</button>
            </div>
            <div className={`power-diagnostic ${canArm ? "is-ready" : ""}`} role="status">{diagnostic}</div>
            <footer className="master-arm-row">
              <button className="back-command" type="button" onClick={() => setStage("story")}><ArrowLeft size={15} /> 返回简报</button>
              <button className={`master-arm ${canArm ? "is-ready" : ""}`} type="button" disabled={!canArm} onClick={onComplete}>
                <Power size={20} /><span><b>解锁工作台</b><small>{canArm ? "READY / 点击进入控制台" : "等待四路工具链检查通过"}</small></span>
              </button>
            </footer>
          </div>
        )}
      </section>
    </div>
  );
}
