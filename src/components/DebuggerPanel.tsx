import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { CircleStop, CornerDownLeft, Power, RotateCcw, Send, Trash2, Zap } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { DebuggerStatus } from "../../shared/protocol";

interface DebuggerPanelProps {
  status: DebuggerStatus;
  connected: boolean;
  ready: boolean;
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
  onInput: (data: string) => void;
  subscribeOutput: (listener: (data: string) => void) => () => void;
}

const commandDeck = [
  "break phase_1",
  "run",
  "disassemble phase_1",
  "info registers",
  "x/s $rdi",
  "nexti",
  "continue",
];

const statusLabels: Record<DebuggerStatus, string> = {
  idle: "OFFLINE",
  starting: "BOOTING",
  running: "LIVE",
  stopped: "STOPPED",
  error: "FAULT",
};

export function DebuggerPanel({
  status,
  connected,
  ready,
  onStart,
  onStop,
  onRestart,
  onInput,
  subscribeOutput,
}: DebuggerPanelProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const [command, setCommand] = useState("");
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const inputEnabledRef = useRef(false);
  const focusRequestedRef = useRef(false);
  const inputEnabled = connected && ready && status === "running";
  inputEnabledRef.current = inputEnabled;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const terminal = new Terminal({
      allowProposedApi: false,
      convertEol: false,
      cursorBlink: true,
      cursorStyle: "block",
      disableStdin: !inputEnabledRef.current,
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      fontSize: 13,
      lineHeight: 1.2,
      screenReaderMode: true,
      scrollback: 5000,
      theme: {
        background: "#071011",
        foreground: "#c7d2cc",
        cursor: "#69d2c7",
        black: "#101718",
        red: "#ef6351",
        green: "#72c59b",
        yellow: "#e1b55f",
        blue: "#63a9c0",
        magenta: "#bd8fbf",
        cyan: "#69d2c7",
        white: "#d9dfdc",
        brightBlack: "#67716d",
      },
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(host);
    fit.fit();
    terminal.writeln("\x1b[36mBOMB LAB // REAL GDB PTY\x1b[0m");
    terminal.writeln("启动后可直接输入 GDB 命令；Ctrl-C 会发送到前台调试进程。\r\n");
    terminalRef.current = terminal;

    const inputDisposable = terminal.onData((data) => {
      if (inputEnabledRef.current) onInput(data);
    });
    const unsubscribe = subscribeOutput((data) => terminal.write(data));
    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(host);

    return () => {
      observer.disconnect();
      unsubscribe();
      inputDisposable.dispose();
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [onInput, subscribeOutput]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) return;
    terminal.options.disableStdin = !inputEnabled;
    if (inputEnabled && focusRequestedRef.current) {
      focusRequestedRef.current = false;
      requestAnimationFrame(() => terminal.focus());
    }
  }, [inputEnabled]);

  function sendAndFocus(data: string) {
    if (!inputEnabled) return;
    onInput(data);
    requestAnimationFrame(() => terminalRef.current?.focus());
  }

  function submitCommand(event: FormEvent) {
    event.preventDefault();
    const value = command.trim();
    if (!inputEnabled || !value) return;
    historyRef.current = [...historyRef.current.filter((item) => item !== value), value].slice(-40);
    historyIndexRef.current = historyRef.current.length;
    onInput(`${value}\r`);
    setCommand("");
    requestAnimationFrame(() => terminalRef.current?.focus());
  }

  function navigateHistory(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const history = historyRef.current;
    if (history.length === 0) return;
    if (event.key === "ArrowUp") {
      historyIndexRef.current = Math.max(0, historyIndexRef.current - 1);
    } else {
      historyIndexRef.current = Math.min(history.length, historyIndexRef.current + 1);
    }
    setCommand(history[historyIndexRef.current] ?? "");
  }

  const canBoot = connected && ready && !["starting", "running"].includes(status);

  return (
    <section className="debugger-panel" aria-label="真实 GDB 调试终端">
      <header className="panel-header debugger-header">
        <div>
          <span className="eyebrow">LINUX CONTAINER PTY / GNU DEBUGGER</span>
          <strong>GDB 调试台</strong>
        </div>
        <div className="debugger-actions">
          <span className={`debugger-state state-${status}`}><i />{statusLabels[status]}</span>
          {inputEnabled ? (
            <>
              <button className="icon-button small" type="button" onClick={() => sendAndFocus("\x03")} title="中断前台程序" aria-label="发送 Ctrl-C">
                <Zap size={14} />
              </button>
              <button className="icon-button small" type="button" onClick={onStop} title="关闭 GDB" aria-label="关闭 GDB">
                <CircleStop size={14} />
              </button>
            </>
          ) : (
            <button className="command-button" type="button" onClick={() => { focusRequestedRef.current = true; onStart(); }} disabled={!canBoot}>
              <Power size={15} /> 启动 GDB
            </button>
          )}
          <button className="icon-button small" type="button" onClick={() => { focusRequestedRef.current = true; onRestart(); }} disabled={!connected || !ready || status === "starting"} title="重启 GDB" aria-label="重启 GDB">
            <RotateCcw size={14} />
          </button>
          <button className="icon-button small" type="button" onClick={() => { terminalRef.current?.clear(); terminalRef.current?.focus(); }} title="清屏" aria-label="清空终端显示">
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      <div className="gdb-command-deck" aria-label="常用 GDB 命令">
        {commandDeck.map((command) => (
          <button
            type="button"
            key={command}
            disabled={!inputEnabled}
            onClick={() => sendAndFocus(`${command}\r`)}
            title={`发送 ${command}`}
          >
            <Send size={11} /> {command}
          </button>
        ))}
      </div>
      <div
        className="xterm-host"
        ref={hostRef}
        onClick={() => terminalRef.current?.focus()}
        aria-label="GDB 交互终端，点击后可以直接键入命令"
      />
      <form className="gdb-manual-input" onSubmit={submitCommand}>
        <span className="gdb-input-mode"><i />DIRECT INPUT</span>
        <span className="gdb-prompt">(gdb)</span>
        <input
          value={command}
          onChange={(event) => setCommand(event.target.value.replace(/[\r\n\0]/g, ""))}
          onKeyDown={navigateHistory}
          disabled={!inputEnabled}
          autoComplete="off"
          spellCheck={false}
          aria-label="手动输入 GDB 命令"
          placeholder={inputEnabled ? "手动输入命令，例如：break phase_1" : "先启动 GDB"}
        />
        <button type="submit" disabled={!inputEnabled || command.trim().length === 0} aria-label="发送 GDB 命令" title="发送 GDB 命令">
          <CornerDownLeft size={16} />
        </button>
      </form>
    </section>
  );
}
