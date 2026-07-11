import { CornerDownLeft, Power, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SessionSnapshot } from "../../shared/protocol";
import type { OutputEntry } from "../hooks/useBombSession";

interface TerminalPanelProps {
  snapshot: SessionSnapshot;
  outputs: OutputEntry[];
  connected: boolean;
  ready: boolean;
  replaying: boolean;
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
  onSubmit: (text: string) => void;
}

export function TerminalPanel({
  snapshot,
  outputs,
  connected,
  ready,
  replaying,
  onStart,
  onStop,
  onRestart,
  onSubmit,
}: TerminalPanelProps) {
  const [input, setInput] = useState("");
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const running = snapshot.status === "running";

  useEffect(() => {
    const element = outputRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [outputs]);

  useEffect(() => {
    if (running && !replaying) inputRef.current?.focus();
  }, [running, replaying]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!running || replaying || input.length === 0) return;
    onSubmit(input);
    setInput("");
  }

  return (
    <section className="terminal-panel" aria-label="Bomb 输入终端">
      <header className="panel-header terminal-header">
        <div>
          <span className="eyebrow">STDIN / STDOUT</span>
          <strong>现场终端</strong>
        </div>
        <div className="terminal-actions">
          {running ? (
            <button className="icon-button small" type="button" onClick={onStop} title="停止进程" aria-label="停止进程">
              <Square size={14} />
            </button>
          ) : (
            <button
              className="command-button"
              type="button"
              onClick={snapshot.status === "idle" || snapshot.status === "stopped" ? onStart : onRestart}
              disabled={!connected || !ready || snapshot.status === "starting"}
            >
              {snapshot.status === "idle" || snapshot.status === "stopped" ? <Power size={15} /> : <RotateCcw size={15} />}
              {snapshot.status === "idle" || snapshot.status === "stopped" ? "启动炸弹" : "重新接通"}
            </button>
          )}
        </div>
      </header>

      <div className="terminal-output" ref={outputRef} role="log" aria-live="polite">
        {outputs.length === 0 ? (
          <div className="terminal-empty">
            <span>$</span>
            <p>{ready ? "控制链路已就绪，等待启动原版 Bomb。" : "环境检查未通过，请查看任务简报。"}</p>
          </div>
        ) : (
          outputs.map((entry) => (
            <span key={entry.id} className={`terminal-line line-${entry.channel}`}>
              {entry.text}
            </span>
          ))
        )}
      </div>

      <form className="terminal-input" onSubmit={submit}>
        <span className="prompt">phase_{snapshot.currentPhase}&gt;</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(event) => setInput(event.target.value.replace(/[\r\n\0]/g, ""))}
          maxLength={512}
          disabled={!running || replaying}
          autoComplete="off"
          spellCheck={false}
          aria-label={`Phase ${snapshot.currentPhase} 输入`}
          placeholder={replaying ? "正在恢复已通过阶段..." : running ? "输入你的拆弹字符串" : "先启动炸弹"}
        />
        <button
          className="submit-button"
          type="submit"
          disabled={!running || replaying || input.length === 0}
          aria-label="提交输入"
          title="提交输入"
        >
          <CornerDownLeft size={17} />
        </button>
      </form>
    </section>
  );
}
