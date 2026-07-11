import { Eye, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

interface ExplosionSequenceProps {
  open: boolean;
  reducedMotion: boolean;
  phase: number;
  onReconnect: () => void;
  onViewTerminal: () => void;
}

const frames = [
  { image: "/assets/comic/explosion-01.png", kicker: "INPUT LOCKED", title: "Phase 回路过载", body: "当前输入没有通过验证，进程即将终止。" },
  { image: "/assets/comic/explosion-02.png", kicker: "BOOM!!!", title: "INPUT REJECTED", body: "这是本地训练进程的结果，不会连接评分服务器。" },
  { image: "/assets/comic/explosion-03.png", kicker: "AFTER ACTION", title: "回到证据", body: "已通过阶段仍保存在浏览器中。检查终端，修正假设，再重新接通。" },
] as const;

export function ExplosionSequence({ open, reducedMotion, phase, onReconnect, onViewTerminal }: ExplosionSequenceProps) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!open) return;
    setFrame(reducedMotion ? 2 : 0);
    if (reducedMotion) return;
    const first = window.setTimeout(() => setFrame(1), 620);
    const second = window.setTimeout(() => setFrame(2), 1380);
    return () => { window.clearTimeout(first); window.clearTimeout(second); };
  }, [open, reducedMotion]);

  if (!open) return null;
  const current = frames[frame];

  return (
    <div className={`explosion-overlay frame-${frame} ${reducedMotion ? "reduce-motion" : ""}`} role="dialog" aria-modal="true" aria-labelledby="explosion-title">
      <section className="explosion-card">
        <img src={current.image} alt={`Phase ${phase} 输入失败后的漫画分镜：${current.title}`} />
        <div className="explosion-copy">
          <span>{current.kicker}</span>
          <h2 id="explosion-title">{current.title}</h2>
          <p>{current.body}</p>
          {frame === 2 && (
            <div className="explosion-actions">
              <button className="command-button" type="button" onClick={onReconnect}><RotateCcw size={16} /> 重新接通</button>
              <button className="back-command" type="button" onClick={onViewTerminal}><Eye size={16} /> 查看终端</button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
