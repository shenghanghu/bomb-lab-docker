import { describe, expect, it } from "vitest";
import { BombOutputParser } from "./bombParser.js";

describe("BombOutputParser", () => {
  it("recognizes markers split across stdout chunks", () => {
    const parser = new BombOutputParser();
    expect(parser.push("Phase 1 def")).toEqual([]);
    expect(parser.push("used. How about the next one?\n")).toEqual([
      { type: "phase-defused", phase: 1 },
    ]);
  });

  it("recognizes several complete events without duplicating phases", () => {
    const parser = new BombOutputParser();
    expect(
      parser.push(
        "That's number 2.  Keep going!\nHalfway there!\nHalfway there!\n",
      ),
    ).toEqual([
      { type: "phase-defused", phase: 2 },
      { type: "phase-defused", phase: 3 },
    ]);
  });

  it("emits phase six and completion from the final line", () => {
    const parser = new BombOutputParser();
    expect(parser.push("Congratulations! You've defused the bomb!\n")).toEqual([
      { type: "phase-defused", phase: 6 },
      { type: "completed" },
    ]);
  });

  it("recognizes explosions and the secret phase", () => {
    const parser = new BombOutputParser();
    expect(
      parser.push(
        "BOOM!!!\nCurses, you've found the secret phase!\nWow! You've defused the secret stage!\n",
      ),
    ).toEqual([
      { type: "exploded" },
      { type: "secret-found" },
      { type: "secret-defused" },
    ]);
  });

  it("flushes a final unterminated line", () => {
    const parser = new BombOutputParser();
    parser.push("Good work!  On to the next...");
    expect(parser.flush()).toEqual([{ type: "phase-defused", phase: 5 }]);
  });
});
