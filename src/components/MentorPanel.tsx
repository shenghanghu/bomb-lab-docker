import { Check, Clipboard, Lightbulb, LockKeyhole, TerminalSquare } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { getPhaseGuide, phaseGuides } from "../data/hints";

interface MentorPanelProps {
  selectedPhase: number;
  currentPhase: number;
  defusedPhases: number[];
  hintLevel: number;
  onSelectPhase: (phase: number) => void;
  onSetHintLevel: (level: number) => void;
}

export function MentorPanel({
  selectedPhase,
  currentPhase,
  defusedPhases,
  hintLevel,
  onSelectPhase,
  onSetHintLevel,
}: MentorPanelProps) {
  const guide = getPhaseGuide(selectedPhase);
  const [copied, setCopied] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const accessible = selectedPhase <= currentPhase || defusedPhases.includes(selectedPhase);

  async function copy(command: string) {
    await navigator.clipboard.writeText(command);
    setCopied(command);
    window.setTimeout(() => setCopied(null), 1200);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, phase: number) {
    let nextPhase = phase;
    if (event.key === "ArrowRight") nextPhase = phase === 6 ? 1 : phase + 1;
    else if (event.key === "ArrowLeft") nextPhase = phase === 1 ? 6 : phase - 1;
    else if (event.key === "Home") nextPhase = 1;
    else if (event.key === "End") nextPhase = 6;
    else return;
    event.preventDefault();
    onSelectPhase(nextPhase);
    tabRefs.current[nextPhase - 1]?.focus();
  }

  return (
    <aside className="mentor-panel" aria-label="逐级拆弹导师">
      <header className="panel-header mentor-header">
        <div>
          <span className="eyebrow">FIELD MANUAL</span>
          <strong>拆弹导师</strong>
        </div>
        <Lightbulb size={18} />
      </header>

      <div className="phase-tabs" role="tablist" aria-label="阶段指南">
        {phaseGuides.map((item) => (
          <button
            key={item.phase}
            ref={(element) => { tabRefs.current[item.phase - 1] = element; }}
            id={`phase-tab-${item.phase}`}
            type="button"
            role="tab"
            aria-selected={selectedPhase === item.phase}
            aria-controls="mentor-tabpanel"
            tabIndex={selectedPhase === item.phase ? 0 : -1}
            className={selectedPhase === item.phase ? "is-active" : ""}
            onClick={() => onSelectPhase(item.phase)}
            onKeyDown={(event) => handleTabKeyDown(event, item.phase)}
          >
            {defusedPhases.includes(item.phase) ? <Check size={13} /> : item.phase}
          </button>
        ))}
      </div>

      <div
        id="mentor-tabpanel"
        className="mentor-content"
        role="tabpanel"
        aria-labelledby={`phase-tab-${selectedPhase}`}
      >
        <div className="guide-title">
          <span>PHASE {guide.phase}</span>
          <strong>{guide.codename}</strong>
          <small>{guide.focus}</small>
        </div>

        {!accessible ? (
          <div className="locked-guide">
            <LockKeyhole size={24} />
            <strong>频道尚未开放</strong>
            <p>先完成当前阶段。你仍可以切换回来复盘已经开放的内容。</p>
          </div>
        ) : (
          <>
            <section className="objective-band">
              <span>本阶段目标</span>
              <p>{guide.objective}</p>
            </section>

            <section className="command-list">
              <div className="section-label"><TerminalSquare size={14} /> GDB 起手式</div>
              {guide.commands.map((command) => (
                <div className="command-row" key={command}>
                  <code>{command}</code>
                  <button type="button" onClick={() => void copy(command)} title="复制命令" aria-label={`复制 ${command}`}>
                    {copied === command ? <Check size={14} /> : <Clipboard size={14} />}
                  </button>
                </div>
              ))}
            </section>

            <section className="hint-stack">
              <div className="section-label"><Lightbulb size={14} /> 提示层级 {hintLevel}/4</div>
              {hintLevel === 0 ? (
                <p className="hint-intro">先自己查看反汇编。需要方向时，从方法提示开始。</p>
              ) : (
                guide.hints.slice(0, hintLevel).map((hint, index) => (
                  <div className="hint-line" key={hint}>
                    <span>L{index + 1}</span>
                    <p>{hint}</p>
                  </div>
                ))
              )}
              {hintLevel < 4 && (
                <button className="reveal-button" type="button" onClick={() => onSetHintLevel(hintLevel + 1)}>
                  <Lightbulb size={15} />
                  解锁 L{hintLevel + 1} 提示
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
