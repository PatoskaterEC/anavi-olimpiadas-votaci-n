import {
  JORNADAS,
  contestEntries,
  contestsFor,
  getSheet,
  jurorsFor,
  total,
  type Contest,
  type ContestEntry,
  type DayId,
  type DemoState,
  type Sheet,
  type TieResolution,
} from "./event";

export type ResultRow = {
  entry: ContestEntry;
  sheets: (Sheet | undefined)[];
  sum: number;
  criteria: number[];
};

export type ResultGroup = {
  id: string;
  label: string;
  contest: Contest;
  rows: ResultRow[];
  complete: boolean;
  missing: number;
  tied: ResultRow[];
  winner?: ResultRow;
  tieCriterion?: string;
  resolution?: TieResolution;
};

export function compareResults(contest: Contest, first: ResultRow, second: ResultRow) {
  if (first.sum !== second.sum) return second.sum - first.sum;
  for (const index of contest.tieBreak) {
    const difference = second.criteria[index] - first.criteria[index];
    if (difference) return difference;
  }
  return 0;
}

export function resultGroups(state: DemoState, day: DayId): ResultGroup[] {
  const panel = jurorsFor(day, state);
  return contestsFor(state).flatMap((contest) => {
    const entries = contestEntries(contest.id, day, state);
    const scopes = contest.scope === "nivel" ? JORNADAS[day].levels : [null];
    return scopes.map((level) => {
      const id = `${contest.id}:${level ?? day}`;
      const rows = entries
        .filter((entry) => level === null || entry.level === level)
        .map((entry) => {
          const sheets = panel.map(({ id }) => getSheet(state, id, entry.code, contest.id));
          const criteria = contest.criteria.map((_, index) => total(sheets.map((sheet) => sheet?.scores[index] ?? 0)));
          return { entry, sheets, criteria, sum: total(criteria) };
        });
      const missing = total(rows.map(({ sheets }) => sheets.filter((sheet) => !sheet).length));
      const group: ResultGroup = {
        id,
        label: level === null ? JORNADAS[day].name : `Nivel ${level}`,
        contest,
        rows,
        complete: panel.length > 0 && rows.length > 0 && missing === 0,
        missing,
        tied: [],
      };
      if (!group.complete) return group;

      rows.sort((first, second) => compareResults(contest, first, second));
      const [first, second] = rows;
      const leaders = rows.filter((row) => compareResults(contest, first, row) === 0);
      if (leaders.length > 1) {
        group.tied = leaders;
        const resolution = state.days[day].resolutions[id];
        group.winner = leaders.find((row) => row.entry.code === resolution?.delegation);
        if (group.winner) group.resolution = resolution;
        return group;
      }

      group.winner = first;
      if (second && first.sum === second.sum) {
        const criterion = contest.tieBreak.find((index) => first.criteria[index] !== second.criteria[index]);
        if (criterion !== undefined) group.tieCriterion = contest.criteria[criterion].name;
      }
      return group;
    });
  });
}
