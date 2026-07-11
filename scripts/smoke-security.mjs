import { WebSocket } from "ws";

const bridgeUrl = process.env.BOMB_BRIDGE_URL ?? "ws://127.0.0.1:8080/ws";
const validOrigin = process.env.BOMB_BRIDGE_ORIGIN ?? "http://127.0.0.1:8080";

function withTimeout(label, executor, milliseconds = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out.`)), milliseconds);
    executor(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function openSocket(origin = validOrigin) {
  return withTimeout("WebSocket open", (resolve, reject) => {
    const socket = new WebSocket(bridgeUrl, { origin });
    socket.once("open", () => resolve(socket));
    socket.once("error", reject);
  });
}

async function expectInvalidOriginRejected() {
  await withTimeout("invalid origin rejection", (resolve, reject) => {
    const socket = new WebSocket(bridgeUrl, { origin: "https://invalid.example" });
    socket.once("open", () => {
      socket.close();
      reject(new Error("Invalid WebSocket origin was accepted."));
    });
    socket.once("error", () => resolve());
    socket.once("close", () => resolve());
  });
}

async function expectSecondControllerRejected(primary) {
  await withTimeout("second controller rejection", (resolve, reject) => {
    const secondary = new WebSocket(bridgeUrl, { origin: validOrigin });
    secondary.once("error", reject);
    secondary.once("close", (code) => {
      if (code === 1013) resolve();
      else reject(new Error(`Second controller closed with ${code}, expected 1013.`));
    });
  });
  if (primary.readyState !== WebSocket.OPEN) {
    throw new Error("Primary controller was disconnected while rejecting the second controller.");
  }
}

async function expectBinaryRejected() {
  const socket = await openSocket();
  await withTimeout("binary message rejection", (resolve, reject) => {
    socket.once("close", (code) => {
      if (code === 1003) resolve();
      else reject(new Error(`Binary message closed with ${code}, expected 1003.`));
    });
    socket.once("error", reject);
    socket.send(Buffer.from([1, 2, 3]));
  });
}

try {
  await expectInvalidOriginRejected();
  const primary = await openSocket();
  await expectSecondControllerRejected(primary);
  primary.close();
  await new Promise((resolve) => primary.once("close", resolve));
  await expectBinaryRejected();
  console.log("Security smoke passed: origin -> single controller -> binary rejection.");
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
