import { useEffect, useRef } from "react";
import { AlertTriangle, Check, Cpu, ShieldCheck, TerminalSquare, X } from "lucide-react";
import type { HealthResponse } from "../../shared/protocol";

interface MissionBriefProps {
  open: boolean;
  health: HealthResponse | null;
  loading: boolean;
  onClose: () => void;
}

export function MissionBrief({ open, health, loading, onClose }: MissionBriefProps) {
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>("button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex='-1'])"),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose, open]);

  if (!open) return null;

  const checks = health
    ? [
        ["Linux Container", health.checks.linux],
        ["原版 Bomb", health.checks.bomb],
        ["GDB", health.checks.gdb],
        ["objdump", health.checks.objdump],
      ] as const
    : [];

  return (
    <div className="modal-backdrop" role="presentation">
      <section ref={dialogRef} tabIndex={-1} className="mission-brief" role="dialog" aria-modal="true" aria-labelledby="mission-title">
        <button className="modal-close" type="button" onClick={onClose} aria-label="关闭任务简报" title="关闭">
          <X size={18} />
        </button>
        <div className="brief-kicker"><ShieldCheck size={17} /> SELF-STUDY UNIT / DEVICE 0</div>
        <h1 id="mission-title">任务简报</h1>
        <p className="brief-lead">
          这是 CMU CS:APP 的原版 x86-64 Bomb。你将用 GDB 和反汇编理解六个阶段，再把推导出的字符串提交给真实程序。
        </p>

        <div className="brief-rule">
          <AlertTriangle size={19} />
          <p><strong>先调试，再提交。</strong>错误输入会让当前进程立即爆炸，但不会连接评分服务器。</p>
        </div>

        <div className="brief-columns">
          <div>
            <span className="brief-label"><Cpu size={14} /> 环境链路</span>
            {loading ? (
              <p className="checking">正在检查 Docker Runtime 与容器工具链...</p>
            ) : (
              <ul className="check-list">
                {checks.map(([name, passed]) => (
                  <li key={name} className={passed ? "passed" : "failed"}>
                    {passed ? <Check size={14} /> : <X size={14} />}
                    <span>{name}</span>
                    <b>{passed ? "READY" : "MISSING"}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <span className="brief-label"><TerminalSquare size={14} /> 推荐节奏</span>
            <ol className="brief-steps">
              <li><b>01</b><span>在 Linux 容器终端打开 GDB</span></li>
              <li><b>02</b><span>反汇编当前 Phase</span></li>
              <li><b>03</b><span>逐步验证自己的推导</span></li>
              <li><b>04</b><span>回到工作台提交输入</span></li>
            </ol>
          </div>
        </div>

        {health?.diagnostics.length ? (
          <div className="brief-diagnostics">{health.diagnostics.join(" ")}</div>
        ) : null}

        <button className="enter-button" type="button" onClick={onClose} disabled={loading}>
          进入拆弹工作台
        </button>
      </section>
    </div>
  );
}
