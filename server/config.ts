import path from "node:path";

export interface BombConfig {
  runtime: string;
  bombPath: string;
  bombDirectory: string;
  bombExecutable: string;
  port: number;
  host: string;
  allowedOrigins: string[];
  clientDist: string;
}

const bombPath = process.env.BOMB_PATH ?? "/opt/bomb/bomb";
const port = Number(process.env.PORT ?? 3101);
const defaultOrigins = [
  "http://127.0.0.1:5173",
  `http://127.0.0.1:${port}`,
  `http://localhost:${port}`,
];

export const config: BombConfig = {
  runtime: process.env.RUNTIME_NAME ?? "Docker / Debian Linux",
  bombPath,
  bombDirectory: path.posix.dirname(bombPath),
  bombExecutable: `./${path.posix.basename(bombPath)}`,
  port,
  host: process.env.HOST ?? "0.0.0.0",
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? defaultOrigins.join(","))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  clientDist: path.resolve(process.cwd(), "dist"),
};
