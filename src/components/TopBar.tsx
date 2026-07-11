import {
  BookOpen,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { HealthResponse, SessionStatus } from "../../shared/protocol";
import { isHealthReady } from "../utils/health";

interface TopBarProps {
  health: HealthResponse | null;
  connected: boolean;
  status: SessionStatus;
  soundEnabled: boolean;
  canRestart: boolean;
  onRestart: () => void;
  onToggleSound: () => void;
  onResetProgress: () => void;
  onOpenBriefing: () => void;
}

const statusLabels: Record<SessionStatus, string> = {
  idle: "待机",
  starting: "正在接通",
  running: "炸弹已激活",
  exploded: "已爆炸",
  completed: "全部拆除",
  stopped: "已停止",
  error: "系统异常",
};

export function TopBar({
  health,
  connected,
  status,
  soundEnabled,
  canRestart,
  onRestart,
  onToggleSound,
  onResetProgress,
  onOpenBriefing,
}: TopBarProps) {
  const runtimeReady = isHealthReady(health);

  return (
    <header className="top-bar">
      <div className="brand-lockup" aria-label="Bomb Lab 拆弹工作台">
        <div className="brand-mark"><ShieldCheck size={20} strokeWidth={1.8} /></div>
        <div>
          <strong>BOMB LAB</strong>
          <span>FIELD TERMINAL // X86-64</span>
        </div>
      </div>

      <div className="system-readouts" aria-label="系统状态">
        <div className={`readout ${runtimeReady ? "is-good" : "is-bad"}`}>
          <i />
          <span>DOCKER</span>
          <b>{runtimeReady ? "READY" : "CHECK"}</b>
        </div>
        <div className={`readout ${connected ? "is-good" : "is-bad"}`}>
          <i />
          <span>LINK</span>
          <b>{connected ? "LIVE" : "OFF"}</b>
        </div>
        <div className={`readout status-${status}`}>
          <i />
          <span>STATE</span>
          <b>{statusLabels[status]}</b>
        </div>
      </div>

      <div className="top-actions">
        <button
          className="icon-button"
          type="button"
          onClick={onOpenBriefing}
          aria-label="打开任务简报"
          title="打开任务简报"
        >
          <BookOpen size={18} />
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={onRestart}
          disabled={!canRestart}
          aria-label="重新启动炸弹"
          title="重新启动炸弹"
        >
          <RotateCcw size={18} />
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? "关闭声音" : "开启声音"}
          title={soundEnabled ? "关闭声音" : "开启声音"}
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <button
          className="icon-button danger-hover"
          type="button"
          onClick={onResetProgress}
          aria-label="清除学习进度"
          title="清除学习进度"
        >
          <Trash2 size={18} />
        </button>
      </div>
    </header>
  );
}
