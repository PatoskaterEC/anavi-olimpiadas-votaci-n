import {
  CONTESTS,
  DAY_IDS,
  DEMO_SCHEMA_VERSION,
  JUROR_COUNT,
  contestEntries,
  delegationsFor,
  jurorsFor,
  maxScore,
  sheetKey,
  type Contest,
  type DayId,
  type DayState,
  type DemoState,
  type Sheet,
} from "./event";

const sampleLimits = {
  primaria: [[6, 5, 3, 5, 0], [7, 7, 5, 5, 2], [7, 7, 7, 7, 7]],
  secundaria: [[5, 3, 2, 4, 0], [6, 5, 3, 3, 1], [7, 6, 5, 6, 4]],
};

// Reproduce el desempate de Show de la especificación (48 puntos, 13 vs. 12 en Representación).
const showExample: Record<string, number[][]> = {
  MAR: [[4, 4, 4, 4], [4, 4, 4, 4], [4, 5, 4, 3]],
  ING: [[4, 4, 4, 4], [4, 4, 4, 4], [4, 4, 4, 4]],
  JAP: [[4, 4, 3, 4], [4, 3, 4, 4], [3, 4, 4, 4]],
};

function sampleScores(contest: Contest, contestIndex: number, delegationIndex: number, code: string, jurorIndex: number) {
  if (contest.id === "show" && showExample[code]) return showExample[code][jurorIndex];
  const max = maxScore(contest);
  const order = (delegationIndex * 3 + contestIndex * 2) % 7;
  const combined = contest.id === "show" ? 58 - order * 3 : 29 - order * 2;
  const target = Math.floor(combined / JUROR_COUNT) + Number(jurorIndex < combined % JUROR_COUNT);
  const scores = contest.criteria.map((criterion) => criterion.max);
  for (let point = 0; point < max - target; point++) {
    const index = (point + delegationIndex + jurorIndex) % scores.length;
    scores[index]--;
  }
  return scores;
}

function sampleSheets(day: DayId, at: string, version: number, partial: boolean) {
  const sheets: Record<string, Sheet> = {};
  const delegations = delegationsFor(day);
  const panel = jurorsFor(day);
  CONTESTS.forEach((contest, contestIndex) => {
    contestEntries(contest.id, day).forEach(({ code, members }, entryIndex, entries) => {
      const delegationIndex = delegations.findIndex((delegation) => delegation === members[0]);
      const position = (entryIndex + entries.length - 1) % entries.length;
      panel.forEach(({ id }, jurorIndex) => {
        if (partial && position >= sampleLimits[day][jurorIndex][contestIndex]) return;
        const savedAt = partial
          ? new Date(Date.parse(at) - (35 - delegationIndex * 4 + jurorIndex * 3 - contestIndex) * 60_000).toISOString()
          : at;
        sheets[sheetKey(id, code, contest.id)] = {
          juror: id,
          delegation: code,
          contest: contest.id,
          scores: sampleScores(contest, contestIndex, delegationIndex, code, jurorIndex),
          savedAt,
          version,
        };
      });
    });
  });
  return sheets;
}

function emptyDay(): DayState {
  return { closedAt: null, validatedAt: null, resolutions: {} };
}

export function initialDemo(): DemoState {
  const now = new Date();
  const at = now.toISOString();
  return {
    schemaVersion: DEMO_SCHEMA_VERSION,
    revision: 0,
    sheets: Object.assign({}, ...DAY_IDS.map((day) => sampleSheets(day, at, 0, true))),
    days: {
      primaria: emptyDay(),
      secundaria: emptyDay(),
    },
    audit: [{ id: 0, day: "primaria", actor: "admin", at, detail: "Se cargaron fichas de ejemplo para ambas jornadas." }],
  };
}

export function fillMissingSample(state: DemoState, day: DayId, at: string) {
  const missing = Object.entries(sampleSheets(day, at, state.revision + 1, false))
    .filter(([key]) => !state.sheets[key]);
  for (const [key, sheet] of missing) {
    const incomplete = state.incompleteSheets?.[key];
    state.sheets[key] = incomplete
      ? { ...sheet, scores: incomplete.scores.map((score, index) => score ?? sheet.scores[index]) }
      : sheet;
    if (incomplete && state.incompleteSheets) delete state.incompleteSheets[key];
  }
  return missing.length;
}
