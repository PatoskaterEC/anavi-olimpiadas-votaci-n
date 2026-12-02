import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Actor, DemoState, JurorId } from "./event";
import { initialDemo } from "./sample";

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
    if (change?.(state)) {
      state.revision++;
      await writeState(state);
    }
    return state;
  });
  pending = next.then(() => {}, () => {});
  return next;
}

function jurorDay(day: DemoState["days"]["primaria"], juror: JurorId) {
  return { confirmed: { [juror]: day.confirmed[juror] }, closedAt: day.closedAt, validatedAt: null, resolutions: {} };
}

export function viewFor(state: DemoState, actor: Actor): DemoState {
  if (actor === "admin") return state;
  return {
    revision: state.revision,
    sheets: Object.fromEntries(Object.entries(state.sheets).filter(([, sheet]) => sheet.juror === actor)),
    days: {
      primaria: jurorDay(state.days.primaria, actor),
      secundaria: jurorDay(state.days.secundaria, actor),
    },
    audit: [],
  };
}
