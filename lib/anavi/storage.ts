import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { DemoState } from "./event";
import { migrateDemoState } from "./migration";
import { initialDemo } from "./sample";

export const usesBrowserStorage = process.env.VERCEL === "1";

const directory = process.env.ANAVI_DEMO_DATA_DIR ?? path.join(process.cwd(), ".demo-data");
const filename = path.join(directory, "olimpiadas.json");

async function writeState(state: DemoState) {
  await mkdir(directory, { recursive: true });
  const temporary = `${filename}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await rename(temporary, filename);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
}

async function readState(): Promise<DemoState> {
  try {
    return JSON.parse(await readFile(filename, "utf8"));
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") throw error;
    const state = initialDemo();
    await writeState(state);
    return state;
  }
}

// Una cola para el proceso de Next.js: cada actualización lee y escribe el último estado.
let pending = Promise.resolve();

export function accessDemoState(change?: (state: DemoState) => boolean) {
  const next = pending.then(async () => {
    const state = await readState();
    const migrated = migrateDemoState(state);
    const changed = change?.(state);
    if (changed) state.revision++;
    if (migrated || changed) await writeState(state);
    return state;
  });
  pending = next.then(() => {}, () => {});
  return next;
}
