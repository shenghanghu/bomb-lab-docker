import {
  BookOpen,
  Check,
  Clipboard,
  Cpu,
  FileSearch,
  ListChecks,
  Search,
  TerminalSquare,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { labManual, type ManualToolId } from "../data/manual";

const toolIcons = {
  linux: Cpu,
  gdb: TerminalSquare,
  objdump: FileSearch,
  strings: Search,
} satisfies Record<ManualToolId, typeof Cpu>;

export function LabManualPanel() {
  const [selectedPhase, setSelectedPhase] = useState(1);
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedObjective = labManual.phaseObjectives[selectedPhase - 1];

  async function copyCommand(command: string) {
    await navigator.clipboard.writeText(command);
    setCopiedCommand(command);
    window.setTimeout(() => setCopiedCommand(null), 1200);
  }

  function handlePhaseKeyDown(event: KeyboardEvent<HTMLButtonElement>, phase: number) {
    let nextPhase = phase;
    if (event.key === "ArrowRight") nextPhase = phase === 6 ? 1 : phase + 1;
    else if (event.key === "ArrowLeft") nextPhase = phase === 1 ? 6 : phase - 1;
    else if (event.key === "Home") nextPhase = 1;
    else if (event.key === "End") nextPhase = 6;
    else return;

    event.preventDefault();
    setSelectedPhase(nextPhase);
    tabRefs.current[nextPhase - 1]?.focus();
  }

  return (
    <aside className="mentor-panel" aria-label="Bomb Lab 学生手册">
      <header className="panel-header mentor-header">
        <div>
          <span className="eyebrow">LAB MANUAL / ANSWER-FREE</span>
          <strong>Bomb Lab 学生手册</strong>
        </div>
        <BookOpen size={18} />
      </header>

      <div className="phase-tabs" role="tablist" aria-label="六个阶段的学习目标">
        {labManual.phaseObjectives.map((objective) => (
          <button
            key={objective.phase}
            ref={(element) => { tabRefs.current[objective.phase - 1] = element; }}
            id={`manual-phase-tab-${objective.phase}`}
            type="button"
            role="tab"
            aria-selected={selectedPhase === objective.phase}
            aria-controls="manual-phase-objective"
            tabIndex={selectedPhase === objective.phase ? 0 : -1}
            className={selectedPhase === objective.phase ? "is-active" : ""}
            title={`阶段 ${objective.phase}：${objective.focus}`}
            onClick={() => setSelectedPhase(objective.phase)}
            onKeyDown={(event) => handlePhaseKeyDown(event, objective.phase)}
          >
            {objective.phase}
          </button>
        ))}
      </div>

      <div className="mentor-content">
        <div className="guide-title">
          <span>ORIGINAL CS:APP WORKFLOW</span>
          <strong>{labManual.title}</strong>
          <small>{labManual.subtitle}</small>
        </div>

        <section className="objective-band">
          <span>实验目的</span>
          <p>{labManual.purpose}</p>
          <p>{labManual.safetyNote}</p>
        </section>

        <section className="hint-stack">
          <div className="section-label"><ListChecks size={14} /> 原版实验流程</div>
          <ol className="brief-steps">
            {labManual.originalWorkflow.map((step, index) => (
              <li key={step.title}>
                <b>{String(index + 1).padStart(2, "0")}</b>
                <span><strong>{step.title}</strong>：{step.description}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="hint-stack">
          <div className="section-label"><Wrench size={14} /> 工具分工</div>
          {labManual.tools.map((tool) => {
            const ToolIcon = toolIcons[tool.id];
            return (
              <div className="hint-line" key={tool.id}>
                <span><ToolIcon size={13} /></span>
                <p><strong>{tool.name}</strong>：{tool.role} {tool.bestFor}</p>
              </div>
            );
          })}
        </section>

        <section
          id="manual-phase-objective"
          className="objective-band"
          role="tabpanel"
          aria-labelledby={`manual-phase-tab-${selectedPhase}`}
        >
          <span>Phase {selectedObjective.phase} 学习目标</span>
          <p><strong>{selectedObjective.focus}</strong>：{selectedObjective.objective}</p>
        </section>

        <section className="hint-stack">
          <div className="section-label"><TerminalSquare size={14} /> GDB 工作流</div>
          <ol className="brief-steps">
            {labManual.gdbWorkflow.map((step, index) => (
              <li key={step.title}>
                <b>{String(index + 1).padStart(2, "0")}</b>
                <span><strong>{step.title}</strong>：{step.description}</span>
              </li>
            ))}
          </ol>
        </section>

        {labManual.commandCategories.map((category) => (
          <section className="command-list" key={category.title}>
            <div className="section-label"><TerminalSquare size={14} /> {category.title}</div>
            <p className="hint-intro">{category.purpose}</p>
            {category.commands.map((item) => (
              <div key={item.command}>
                <div className="command-row">
                  <code title={item.command}>{item.command}</code>
                  <button
                    type="button"
                    title="复制命令"
                    aria-label={`复制命令：${item.command}`}
                    onClick={() => void copyCommand(item.command)}
                  >
                    {copiedCommand === item.command ? <Check size={14} /> : <Clipboard size={14} />}
                  </button>
                </div>
                <p className="hint-intro">{item.description}</p>
              </div>
            ))}
          </section>
        ))}

        <section className="hint-stack">
          <div className="section-label"><TriangleAlert size={14} /> 常见错误</div>
          {labManual.commonMistakes.map((item) => (
            <div className="hint-line" key={item.mistake}>
              <span>!</span>
              <p><strong>{item.mistake}</strong>：{item.correction}</p>
            </div>
          ))}
        </section>

        <section className="hint-stack">
          <div className="section-label"><ListChecks size={14} /> 第一次实验检查单</div>
          <ol className="brief-steps">
            {labManual.firstSessionChecklist.map((item, index) => (
              <li key={item}>
                <b>{String(index + 1).padStart(2, "0")}</b>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </aside>
  );
}
