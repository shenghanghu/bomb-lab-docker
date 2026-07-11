import { useEffect, useRef, useState } from "react";
import { BombDeck } from "./components/BombDeck";
import { DebuggerPanel } from "./components/DebuggerPanel";
import { ExplosionSequence } from "./components/ExplosionSequence";
import { LabBriefPanel } from "./components/LabBriefPanel";
import { OnboardingConsole } from "./components/OnboardingConsole";
import { TerminalPanel } from "./components/TerminalPanel";
import { TopBar } from "./components/TopBar";
import { useBombSession } from "./hooks/useBombSession";
import { isHealthReady } from "./utils/health";

export default function App() {
  const session = useBombSession();
  const [selectedPhase, setSelectedPhase] = useState(1);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [explosionOpen, setExplosionOpen] = useState(false);
  const previousStatusRef = useRef(session.snapshot.status);
  const previousDefusedRef = useRef(session.snapshot.defusedPhases.length);
  const onboardingRequired = session.progress.storyVersion < 2;
  const onboardingOpen = onboardingRequired || briefingOpen;

  useEffect(() => {
    if (session.snapshot.status === "running") {
      setSelectedPhase(session.snapshot.currentPhase);
    }
  }, [session.snapshot.currentPhase, session.snapshot.status]);

  useEffect(() => {
    if (session.snapshot.status === "exploded" && previousStatusRef.current !== "exploded") {
      setExplosionOpen(true);
    }
    const statusChanged = previousStatusRef.current !== session.snapshot.status;
    const phaseAdvanced = previousDefusedRef.current < session.snapshot.defusedPhases.length;
    previousStatusRef.current = session.snapshot.status;
    previousDefusedRef.current = session.snapshot.defusedPhases.length;
    if (!session.progress.soundEnabled || (!statusChanged && !phaseAdvanced)) return;

    const AudioContextClass = window.AudioContext;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const exploded = session.snapshot.status === "exploded";
    oscillator.type = exploded ? "sawtooth" : "sine";
    oscillator.frequency.setValueAtTime(exploded ? 105 : phaseAdvanced ? 620 : 360, context.currentTime);
    if (exploded) oscillator.frequency.exponentialRampToValueAtTime(48, context.currentTime + 0.38);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + (exploded ? 0.42 : 0.16));
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + (exploded ? 0.44 : 0.18));
    oscillator.addEventListener("ended", () => void context.close());
  }, [session.progress.soundEnabled, session.snapshot.defusedPhases.length, session.snapshot.status]);

  function resetProgress() {
    if (window.confirm("清除所有已通过输入和提示进度？原版 Bomb 文件不会受影响。")) {
      session.resetProgress();
    }
  }

  function reconnectBomb() {
    setExplosionOpen(false);
    session.start(true);
  }

  function viewTerminal() {
    setExplosionOpen(false);
  }

  const runtimeReady = isHealthReady(session.health);
  const canRestart = session.connected && runtimeReady;
  const modalOpen = onboardingOpen || explosionOpen;

  return (
    <div className={`app-shell ${session.snapshot.status === "exploded" ? "has-exploded" : ""}`}>
      <div className="console-texture" aria-hidden="true" />
      <div className="app-content" inert={modalOpen ? true : undefined} aria-hidden={modalOpen}>
        <TopBar
          health={session.health}
          connected={session.connected}
          status={session.snapshot.status}
          soundEnabled={session.progress.soundEnabled}
          canRestart={canRestart}
          onRestart={() => session.start(true)}
          onToggleSound={() => session.setPreference("soundEnabled", !session.progress.soundEnabled)}
          onResetProgress={resetProgress}
          onOpenBriefing={() => setBriefingOpen(true)}
        />

        <main className="workspace workbench-layout">
          <div className="workbench-main">
            <div className="device-pane">
              <BombDeck
                snapshot={session.snapshot}
                selectedPhase={selectedPhase}
                reducedMotion={session.progress.reducedMotion}
                onSelectPhase={setSelectedPhase}
              />
            </div>

            <div className="analysis-grid">
              <div className="debugger-pane">
                <DebuggerPanel
                  status={session.debuggerStatus}
                  connected={session.connected}
                  ready={runtimeReady}
                  onStart={session.startDebugger}
                  onStop={session.stopDebugger}
                  onRestart={session.restartDebugger}
                  onInput={session.sendDebuggerInput}
                  subscribeOutput={session.subscribeDebuggerOutput}
                />
              </div>
              <div className="submission-pane">
                <TerminalPanel
                  snapshot={session.snapshot}
                  outputs={session.outputs}
                  connected={session.connected}
                  ready={runtimeReady}
                  replaying={session.replaying}
                  onStart={() => session.start(true)}
                  onStop={session.stop}
                  onRestart={() => session.start(true)}
                  onSubmit={session.submit}
                />
              </div>
            </div>
          </div>

          <LabBriefPanel
            health={session.health}
            connected={session.connected}
            debuggerStatus={session.debuggerStatus}
            onCommand={(command) => session.sendDebuggerInput(`${command}\r`)}
          />
        </main>
      </div>

      <OnboardingConsole
        open={onboardingOpen}
        required={onboardingRequired}
        health={session.health}
        loading={session.healthLoading}
        connected={session.connected}
        onRefresh={session.refreshHealth}
        onComplete={() => { session.completeOnboarding(); setBriefingOpen(false); }}
        onClose={() => setBriefingOpen(false)}
      />
      <ExplosionSequence
        open={explosionOpen && !onboardingOpen}
        reducedMotion={session.progress.reducedMotion}
        phase={session.snapshot.currentPhase}
        onReconnect={reconnectBomb}
        onViewTerminal={viewTerminal}
      />
    </div>
  );
}
