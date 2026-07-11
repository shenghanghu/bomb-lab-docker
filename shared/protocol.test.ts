import { describe, expect, it } from "vitest";
import { isClientMessage } from "./protocol.js";

describe("isClientMessage", () => {
  it.each([
    "session:start",
    "session:restart",
    "session:stop",
    "debugger:start",
    "debugger:stop",
  ])(
    "accepts the %s command",
    (type) => {
      expect(isClientMessage({ type })).toBe(true);
    },
  );

  it.each(["continue\r", "\x03", ""])(
    "accepts debugger input with raw terminal data %#",
    (data) => {
      expect(isClientMessage({ type: "debugger:input", data })).toBe(true);
    },
  );

  it.each(["", "phase input"])(
    "accepts a submit message with string text %#",
    (text) => {
      expect(isClientMessage({ type: "session:submit", text })).toBe(true);
    },
  );

  it.each([null, undefined, "session:start", 1, true, [], {}])(
    "rejects a non-message value %#",
    (value) => {
      expect(isClientMessage(value)).toBe(false);
    },
  );

  it.each(["session:unknown", "process:output", "", 0, null])(
    "rejects an unsupported type %#",
    (type) => {
      expect(isClientMessage({ type })).toBe(false);
    },
  );

  it.each([undefined, null, 0, false, {}, []])(
    "rejects submit text that is not a string %#",
    (text) => {
      expect(isClientMessage({ type: "session:submit", text })).toBe(false);
    },
  );

  it("rejects extra command properties", () => {
    expect(isClientMessage({ type: "session:start", text: "unexpected" })).toBe(false);
    expect(
      isClientMessage({ type: "session:submit", text: "one line", extra: true }),
    ).toBe(false);
    expect(isClientMessage({ type: "debugger:start", data: "run" })).toBe(false);
    expect(isClientMessage({ type: "debugger:input", data: "run", extra: true })).toBe(false);
  });

  it.each([undefined, null, 0, false, {}, []])(
    "rejects debugger data that is not a string %#",
    (data) => {
      expect(isClientMessage({ type: "debugger:input", data })).toBe(false);
    },
  );
});
