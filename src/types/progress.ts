export interface SolvedInput {
  phase: number;
  text: string;
}

export interface ProgressV1 {
  version: 1;
  bombSha256: string;
  solvedInputs: SolvedInput[];
  hintLevels: Record<number, number>;
  soundEnabled: boolean;
  reducedMotion: boolean;
  briefingSeen: boolean;
  storyVersion: number;
}

export function createProgress(bombSha256 = "unknown"): ProgressV1 {
  return {
    version: 1,
    bombSha256,
    solvedInputs: [],
    hintLevels: {},
    soundEnabled: false,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    briefingSeen: false,
    storyVersion: 0,
  };
}

export function loadProgress(bombSha256: string): ProgressV1 {
  try {
    const raw = localStorage.getItem(`bomb-lab-progress:${bombSha256}`);
    if (!raw) return createProgress(bombSha256);
    const parsed = JSON.parse(raw) as Partial<ProgressV1>;
    if (parsed.version !== 1 || parsed.bombSha256 !== bombSha256) {
      return createProgress(bombSha256);
    }
    return {
      ...createProgress(bombSha256),
      ...parsed,
      solvedInputs: Array.isArray(parsed.solvedInputs) ? parsed.solvedInputs : [],
      hintLevels: parsed.hintLevels ?? {},
    };
  } catch {
    return createProgress(bombSha256);
  }
}

export function saveProgress(progress: ProgressV1): void {
  localStorage.setItem(
    `bomb-lab-progress:${progress.bombSha256}`,
    JSON.stringify(progress),
  );
}
