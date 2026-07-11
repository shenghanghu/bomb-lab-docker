import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ClientMessage,
  DebuggerStatus,
  HealthResponse,
  ServerMessage,
  SessionSnapshot,
} from "../../shared/protocol";
import {
  createProgress,
  loadProgress,
  saveProgress,
  type ProgressV1,
  type SolvedInput,
} from "../types/progress";

export interface OutputEntry {
  id: number;
  text: string;
  channel: "stdout" | "diagnostic" | "command" | "system";
}

const initialSnapshot: SessionSnapshot = {
  status: "idle",
  currentPhase: 1,
  defusedPhases: [],
  secretFound: false,
  secretDefused: false,
};

const failedHealth = (error: unknown): HealthResponse => {
  const value = {
    ready: false,
    runtime: "unavailable",
    bombPath: "unknown",
    bombSha256: null,
    checks: {
      linux: false,
      bomb: false,
      gdb: false,
      objdump: false,
      stdbuf: false,
      script: false,
    },
    diagnostics: [error instanceof Error ? error.message : String(error)],
  };
  return value;
};

export function useBombSession() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [snapshot, setSnapshot] = useState<SessionSnapshot>(initialSnapshot);
  const [debuggerStatus, setDebuggerStatus] = useState<DebuggerStatus>("idle");
  const [outputs, setOutputs] = useState<OutputEntry[]>([]);
  const [progress, setProgress] = useState<ProgressV1>(() => createProgress());
  const [replaying, setReplaying] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const outputIdRef = useRef(0);
  const pendingInputRef = useRef<string | null>(null);
  const progressRef = useRef(progress);
  const replayQueueRef = useRef<SolvedInput[]>([]);
  const replayIndexRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const loadedHashRef = useRef<string | null>(null);
  const debuggerListenersRef = useRef(new Set<(data: string) => void>());

  const appendOutput = useCallback((text: string, channel: OutputEntry["channel"]) => {
    setOutputs((current) => [
      ...current.slice(-399),
      { id: outputIdRef.current++, text, channel },
    ]);
  }, []);

  const updateProgress = useCallback((updater: (value: ProgressV1) => ProgressV1) => {
    setProgress((current) => {
      const next = updater(current);
      progressRef.current = next;
      saveProgress(next);
      return next;
    });
  }, []);

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      throw new Error("本地桥接服务尚未连接。");
    }
    socket.send(JSON.stringify(message));
  }, []);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const value = (await response.json()) as HealthResponse;
      setHealth(value);
      const hash = value.bombSha256 ?? "unknown";
      if (loadedHashRef.current !== hash) {
        const stored = loadProgress(hash);
        loadedHashRef.current = hash;
        progressRef.current = stored;
        setProgress(stored);
      }
      return value;
    } catch (error) {
      const value = failedHealth(error);
      setHealth(value);
      return value;
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const sendReplayInput = useCallback(() => {
    const item = replayQueueRef.current[replayIndexRef.current];
    if (!item) {
      setReplaying(false);
      return;
    }
    appendOutput(`[恢复] 正在验证 Phase ${item.phase}\n`, "system");
    send({ type: "session:submit", text: item.text });
  }, [appendOutput, send]);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    let disposed = false;

    function connect() {
      if (disposed) return;
      const protocol = location.protocol === "https:" ? "wss" : "ws";
      const socket = new WebSocket(`${protocol}://${location.host}/ws`);
      socketRef.current = socket;
      socket.addEventListener("open", () => setConnected(true));
      socket.addEventListener("close", () => {
        setConnected(false);
        if (!disposed) reconnectTimerRef.current = window.setTimeout(connect, 1000);
      });
      socket.addEventListener("message", (event) => {
        const message = JSON.parse(String(event.data)) as ServerMessage;
        if (message.type === "session:snapshot") {
          setSnapshot(message.snapshot);
          if (
            message.snapshot.status === "running" &&
            replayQueueRef.current.length > 0 &&
            replayIndexRef.current === 0
          ) {
            window.setTimeout(sendReplayInput, 140);
          }
        } else if (message.type === "process:output") {
          appendOutput(message.text, message.channel);
        } else if (message.type === "phase:defused") {
          if (replayQueueRef.current.length > 0) {
            const expected = replayQueueRef.current[replayIndexRef.current];
            if (expected?.phase === message.phase) {
              replayIndexRef.current += 1;
              if (replayIndexRef.current < replayQueueRef.current.length) {
                window.setTimeout(sendReplayInput, 140);
              } else {
                replayQueueRef.current = [];
                setReplaying(false);
                appendOutput("[恢复] 已回到上次进度。\n", "system");
              }
            }
          } else if (pendingInputRef.current !== null) {
            const accepted = pendingInputRef.current;
            updateProgress((current) => ({
              ...current,
              solvedInputs: [
                ...current.solvedInputs.filter((item) => item.phase !== message.phase),
                { phase: message.phase, text: accepted },
              ].sort((a, b) => a.phase - b.phase),
            }));
          }
          pendingInputRef.current = null;
        } else if (message.type === "bomb:exploded") {
          pendingInputRef.current = null;
          if (replayQueueRef.current.length > 0) {
            replayQueueRef.current = [];
            setReplaying(false);
            appendOutput("[恢复失败] 已保存的输入与当前炸弹不匹配。\n", "system");
          }
        } else if (message.type === "session:error") {
          appendOutput(`[系统] ${message.message}\n`, "diagnostic");
        } else if (message.type === "debugger:status") {
          setDebuggerStatus(message.status);
        } else if (message.type === "debugger:output") {
          debuggerListenersRef.current.forEach((listener) => listener(message.data));
        } else if (message.type === "debugger:error") {
          const data = `\r\n\x1b[31m[bridge] ${message.message}\x1b[0m\r\n`;
          debuggerListenersRef.current.forEach((listener) => listener(data));
        }
      });
    }

    connect();
    return () => {
      disposed = true;
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      socketRef.current?.close();
    };
  }, [appendOutput, sendReplayInput, updateProgress]);

  const start = useCallback(
    (restore = true) => {
      setOutputs([]);
      pendingInputRef.current = null;
      const solved = restore ? progressRef.current.solvedInputs : [];
      replayQueueRef.current = solved;
      replayIndexRef.current = 0;
      setReplaying(solved.length > 0);
      const active = ["starting", "running", "exploded", "completed", "error"].includes(
        snapshot.status,
      );
      send({ type: active ? "session:restart" : "session:start" });
    },
    [send, snapshot.status],
  );

  const submit = useCallback(
    (text: string) => {
      pendingInputRef.current = text;
      appendOutput(`> ${text}\n`, "command");
      send({ type: "session:submit", text });
    },
    [appendOutput, send],
  );

  const stop = useCallback(() => send({ type: "session:stop" }), [send]);
  const startDebugger = useCallback(() => send({ type: "debugger:start" }), [send]);
  const stopDebugger = useCallback(() => send({ type: "debugger:stop" }), [send]);
  const restartDebugger = useCallback(() => {
    if (["starting", "running"].includes(debuggerStatus)) send({ type: "debugger:stop" });
    send({ type: "debugger:start" });
  }, [debuggerStatus, send]);
  const sendDebuggerInput = useCallback(
    (data: string) => send({ type: "debugger:input", data }),
    [send],
  );
  const subscribeDebuggerOutput = useCallback((listener: (data: string) => void) => {
    debuggerListenersRef.current.add(listener);
    return () => debuggerListenersRef.current.delete(listener);
  }, []);

  const setHintLevel = useCallback(
    (phase: number, level: number) => {
      updateProgress((current) => ({
        ...current,
        hintLevels: { ...current.hintLevels, [phase]: Math.max(0, Math.min(level, 4)) },
      }));
    },
    [updateProgress],
  );

  const setPreference = useCallback(
    (key: "soundEnabled" | "reducedMotion" | "briefingSeen", value: boolean) => {
      updateProgress((current) => ({ ...current, [key]: value }));
    },
    [updateProgress],
  );

  const completeOnboarding = useCallback(() => {
    updateProgress((current) => ({ ...current, briefingSeen: true, storyVersion: 2 }));
  }, [updateProgress]);

  const resetProgress = useCallback(() => {
    const next = createProgress(health?.bombSha256 ?? "unknown");
    next.briefingSeen = true;
    next.storyVersion = 2;
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
  }, [health?.bombSha256]);

  return {
    health,
    healthLoading,
    connected,
    snapshot,
    debuggerStatus,
    outputs,
    progress,
    replaying,
    refreshHealth,
    start,
    stop,
    submit,
    startDebugger,
    stopDebugger,
    restartDebugger,
    sendDebuggerInput,
    subscribeDebuggerOutput,
    setHintLevel,
    setPreference,
    completeOnboarding,
    resetProgress,
  };
}
