export type BombEvent =
  | { type: "phase-defused"; phase: number }
  | { type: "exploded" }
  | { type: "completed" }
  | { type: "secret-found" }
  | { type: "secret-defused" };

const PHASE_MARKERS: ReadonlyArray<readonly [string, number]> = [
  ["Phase 1 defused", 1],
  ["That's number 2", 2],
  ["Halfway there", 3],
  ["So you got that one", 4],
  ["Good work!  On to the next", 5],
  ["Congratulations! You've defused the bomb!", 6],
];

export class BombOutputParser {
  private remainder = "";
  private emitted = new Set<string>();

  push(chunk: string): BombEvent[] {
    this.remainder += chunk.replace(/\r/g, "");
    const lines = this.remainder.split("\n");
    this.remainder = lines.pop() ?? "";
    return lines.flatMap((line) => this.parseLine(line));
  }

  flush(): BombEvent[] {
    if (!this.remainder) return [];
    const line = this.remainder;
    this.remainder = "";
    return this.parseLine(line);
  }

  private parseLine(line: string): BombEvent[] {
    const events: BombEvent[] = [];

    for (const [marker, phase] of PHASE_MARKERS) {
      const key = `phase-${phase}`;
      if (line.includes(marker) && !this.emitted.has(key)) {
        this.emitted.add(key);
        events.push({ type: "phase-defused", phase });
      }
    }

    if (line.includes("BOOM!!!") && !this.emitted.has("exploded")) {
      this.emitted.add("exploded");
      events.push({ type: "exploded" });
    }
    if (
      line.includes("Congratulations! You've defused the bomb!") &&
      !this.emitted.has("completed")
    ) {
      this.emitted.add("completed");
      events.push({ type: "completed" });
    }
    if (
      line.includes("Curses, you've found the secret phase!") &&
      !this.emitted.has("secret-found")
    ) {
      this.emitted.add("secret-found");
      events.push({ type: "secret-found" });
    }
    if (
      line.includes("Wow! You've defused the secret stage!") &&
      !this.emitted.has("secret-defused")
    ) {
      this.emitted.add("secret-defused");
      events.push({ type: "secret-defused" });
    }

    return events;
  }
}
