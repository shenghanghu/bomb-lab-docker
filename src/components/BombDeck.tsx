import { LockKeyhole, Radar, ShieldAlert } from "lucide-react";
import type { SessionSnapshot } from "../../shared/protocol";

interface BombDeckProps {
  snapshot: SessionSnapshot;
  selectedPhase: number;
  reducedMotion: boolean;
  onSelectPhase: (phase: number) => void;
}

function phaseState(phase: number, snapshot: SessionSnapshot) {
  if (snapshot.defusedPhases.includes(phase)) return "defused";
  if (snapshot.status === "exploded" && snapshot.currentPhase === phase) return "exploded";
  if (snapshot.status === "running" && snapshot.currentPhase === phase) return "active";
  return "locked";
}

export function BombDeck({
  snapshot,
  selectedPhase,
  reducedMotion,
  onSelectPhase,
}: BombDeckProps) {
  return (
    <section
      className={`bomb-deck state-${snapshot.status} ${reducedMotion ? "reduce-motion" : ""}`}
      aria-label="六阶段炸弹状态"
    >
      <div className="deck-header">
        <div>
          <span>DEVICE 0 // OFFLINE TRAINING UNIT</span>
          <strong>六路逻辑保险阵列</strong>
        </div>
        <div className="armed-flag">
          <ShieldAlert size={16} />
          {snapshot.status === "running" ? "ARMED" : "SAFE LINK"}
        </div>
      </div>

      <div className="device-frame">
        <div className="device-rail rail-top" />
        <div className="device-rail rail-bottom" />
        <div className="cable cable-a" />
        <div className="cable cable-b" />
        <div className="cable cable-c" />

        <div className="phase-grid">
          {Array.from({ length: 6 }, (_, index) => {
            const phase = index + 1;
            const state = phaseState(phase, snapshot);
            return (
              <button
                type="button"
                key={phase}
                className={`phase-module is-${state} ${selectedPhase === phase ? "is-selected" : ""}`}
                onClick={() => onSelectPhase(phase)}
                aria-label={`Phase ${phase}，${state}`}
              >
                <span className="phase-index">0{phase}</span>
                <span className="phase-core">
                  <i className="phase-led" />
                  <Radar size={22} strokeWidth={1.3} />
                </span>
                <span className="phase-copy">
                  <strong>PHASE {phase}</strong>
                  <small>{state === "defused" ? "DEFUSED" : state.toUpperCase()}</small>
                </span>
                <span className="module-screw screw-a" />
                <span className="module-screw screw-b" />
              </button>
            );
          })}
        </div>

        <div className={`secret-slot ${snapshot.secretFound ? "is-found" : ""}`}>
          <LockKeyhole size={14} />
          <span>RESERVE CHANNEL</span>
          <i />
        </div>
      </div>

      <div className="deck-footer">
        <span>CORE TEMP <b>37.4 C</b></span>
        <span>SIGNAL <b>LOCAL</b></span>
        <span>DEFUSED <b>{snapshot.defusedPhases.length}/6</b></span>
      </div>
    </section>
  );
}
