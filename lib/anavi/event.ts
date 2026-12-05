export const JORNADAS = {
  primaria: { name: "Primaria", levels: [1, 2] },
  secundaria: { name: "Secundaria", levels: [3, 4] },
} as const;

export type DayId = keyof typeof JORNADAS;
export const DAY_IDS: DayId[] = ["primaria", "secundaria"];

export const JURORS = [
  { id: "rafa-jackson", name: "Rafa Jackson", initials: "RJ" },
  { id: "daniel-quinonez", name: "Mgtr. Daniel Michaell Quiñónez Rodríguez", initials: "DQ" },
  { id: "hector-garzon", name: "Maestro Héctor Garzón", initials: "HG" },
  { id: "fabian-tapia", name: "Fabián Tapia («The Lion»)", initials: "FT" },
] as const;

export type JurorId = (typeof JURORS)[number]["id"];
export type Actor = "admin" | JurorId;

export const JUROR_COUNT = 3;
const jurorIdsByDay: Record<DayId, readonly [JurorId, JurorId, JurorId]> = {
  primaria: ["rafa-jackson", "daniel-quinonez", "hector-garzon"],
  secundaria: ["rafa-jackson", "hector-garzon", "fabian-tapia"],
};

export function jurorsFor(day: DayId) {
  return jurorIdsByDay[day].map((id) => JURORS.find((juror) => juror.id === id)!);
}

export function jurorDays(juror: JurorId) {
  return DAY_IDS.filter((day) => jurorIdsByDay[day].includes(juror));
}

export type Level = 1 | 2 | 3 | 4;
export type Delegation = {
  code: string;
  country: string;
  flag: string;
  course: string;
  day: DayId;
  level: Level;
};

export const DELEGATIONS: readonly Delegation[] = [
  { code: "ALE", country: "Alemania", flag: "DE", course: "Inicial + 1.º EGB", day: "primaria", level: 1 },
  { code: "EGI", country: "Egipto", flag: "EG", course: "2.º EGB", day: "primaria", level: 1 },
  { code: "NOR", country: "Noruega", flag: "NO", course: "3.º EGB", day: "primaria", level: 1 },
  { code: "ARG", country: "Argentina", flag: "AR", course: "4.º EGB", day: "primaria", level: 1 },
  { code: "MAR", country: "Marruecos", flag: "MA", course: "5.º EGB", day: "primaria", level: 2 },
  { code: "ING", country: "Inglaterra", flag: "GB-ENG", course: "6.º EGB", day: "primaria", level: 2 },
  { code: "JAP", country: "Japón", flag: "JP", course: "7.º EGB", day: "primaria", level: 2 },
  { code: "POR", country: "Portugal", flag: "PT", course: "8.º EGB", day: "secundaria", level: 3 },
  { code: "ECU", country: "Ecuador", flag: "EC", course: "9.º EGB", day: "secundaria", level: 3 },
  { code: "USA", country: "Estados Unidos", flag: "US", course: "10.º EGB", day: "secundaria", level: 3 },
  { code: "ESP", country: "España", flag: "ES", course: "1.º Bach. Ciencias + Técnico", day: "secundaria", level: 4 },
  { code: "BRA", country: "Brasil", flag: "BR", course: "2.º Bach. Ciencias + Técnico", day: "secundaria", level: 4 },
  { code: "MEX", country: "México", flag: "MX", course: "3.º Bach. Ciencias", day: "secundaria", level: 4 },
  { code: "FRA", country: "Francia", flag: "FR", course: "3.º Bach. Técnico", day: "secundaria", level: 4 },
];

export type ContestId = "uniforme" | "embajador" | "pareja" | "pancarta" | "show";
export type Contest = {
  id: ContestId;
  name: string;
  shortName: string;
  scope: "nivel" | "jornada";
  criteria: readonly { name: string; max: number }[];
  tieBreak: readonly number[];
  prize: string;
  note?: string;
};

export const CONTESTS: readonly Contest[] = [
  {
    id: "uniforme",
    name: "Mejor Uniforme",
    shortName: "Uniforme",
    scope: "nivel",
    criteria: [
      { name: "Unidad", max: 4 },
      { name: "Presentación", max: 3 },
      { name: "Identidad del país", max: 3 },
    ],
    tieBreak: [0, 1],
    prize: "Trofeo, diploma gigante y obsequio individual por integrante.",
  },
  {
    id: "embajador",
    name: "Embajador/a Cultural del País",
    shortName: "Embajador/a",
    scope: "jornada",
    criteria: [
      { name: "Coherencia", max: 4 },
      { name: "Creatividad", max: 3 },
      { name: "Actitud y presencia", max: 3 },
    ],
    tieBreak: [0, 1],
    prize: "Medalla y diploma gigante. El beneficio anunciado del 40 % en matrícula queda pendiente de definición por Rectorado y Finanzas.",
    note: "Evalúa la representación cultural, no el costo del vestuario.",
  },
  {
    id: "pareja",
    name: "Señorita Deporte y Capitán",
    shortName: "Pareja deportiva",
    scope: "nivel",
    criteria: [
      { name: "Presentación deportiva", max: 4 },
      { name: "Identidad y coherencia", max: 3 },
      { name: "Actitud y presencia", max: 3 },
    ],
    tieBreak: [0, 2],
    prize: "Dos bandas por pareja, ramo de accesorios para Señorita y balón para Capitán.",
    note: "Califica a la pareja en conjunto. No se evalúa apariencia física ni popularidad.",
  },
  {
    id: "pancarta",
    name: "Mejor Pancarta",
    shortName: "Pancarta",
    scope: "jornada",
    criteria: [
      { name: "Coherencia", max: 4 },
      { name: "Creatividad", max: 3 },
      { name: "Legibilidad y acabado", max: 3 },
    ],
    tieBreak: [0, 1],
    prize: "Trofeo y diploma gigante para el Comité de Padres.",
  },
  {
    id: "show",
    name: "Mejor Show Artístico",
    shortName: "Show artístico",
    scope: "nivel",
    criteria: [
      { name: "Creatividad", max: 5 },
      { name: "Representación", max: 5 },
      { name: "Coordinación", max: 5 },
      { name: "Impacto", max: 5 },
    ],
    tieBreak: [1, 2, 0],
    prize: "Trofeo especial grande y experiencia grupal según la jornada. Se anuncia al final.",
  },
];

export type ContestEntry = Omit<Delegation, "flag"> & { members: readonly Delegation[] };

const jointShowMembers = DELEGATIONS.filter(({ code }) => code === "EGI" || code === "NOR");
export const JOINT_SHOW: ContestEntry = {
  code: "EGI-NOR",
  country: jointShowMembers.map(({ country }) => country).join(" y "),
  course: jointShowMembers.map(({ course }) => course).join(" + "),
  day: "primaria",
  level: 1,
  members: jointShowMembers,
};

const delegationEntries: ContestEntry[] = DELEGATIONS.map((delegation) => ({ ...delegation, members: [delegation] }));
const showEntries = [...new Set(delegationEntries.map((entry) =>
  jointShowMembers.some(({ code }) => code === entry.code) ? JOINT_SHOW : entry,
))];

export function contestEntries(contest: ContestId, day?: DayId) {
  const entries = contest === "show" ? showEntries : delegationEntries;
  return day ? entries.filter((entry) => entry.day === day) : entries;
}

export type Sheet = {
  juror: JurorId;
  delegation: string;
  contest: ContestId;
  scores: number[];
  savedAt: string;
  version: number;
};

export type TieResolution = { delegation: string; reason: string };

export type DayState = {
  confirmed: Partial<Record<JurorId, string>>;
  closedAt: string | null;
  validatedAt: string | null;
  resolutions: Record<string, TieResolution>;
};

export type AuditEntry = { id: number; day: DayId; actor: Actor; at: string; detail: string };

export const DEMO_SCHEMA_VERSION = 3;

export type DemoState = {
  schemaVersion?: number;
  revision: number;
  sheets: Record<string, Sheet>;
  archivedSheets?: Record<string, Sheet>;
  days: Record<DayId, DayState>;
  audit: AuditEntry[];
};

export type DemoAction =
  | { type: "save"; delegation: string; contest: ContestId; scores: number[]; version: number | null }
  | { type: "confirm-sheet" | "close-day" | "reopen-day" | "validate" | "fill-sample"; day: DayId }
  | { type: "reopen-sheet"; day: DayId; juror: JurorId }
  | { type: "resolve-tie"; day: DayId; group: string; delegation: string; reason: string };

function jurorDay(day: DayState, juror: JurorId): DayState {
  return { confirmed: { [juror]: day.confirmed[juror] }, closedAt: day.closedAt, validatedAt: null, resolutions: {} };
}

export function viewFor(state: DemoState, actor: Actor): DemoState {
  if (actor === "admin") return state;
  const days = jurorDays(actor);
  const codes = new Set(DELEGATIONS.filter(({ day }) => days.includes(day)).map(({ code }) => code));
  if (days.includes(JOINT_SHOW.day)) codes.add(JOINT_SHOW.code);
  return {
    revision: state.revision,
    sheets: Object.fromEntries(Object.entries(state.sheets).filter(([, sheet]) => sheet.juror === actor && codes.has(sheet.delegation))),
    days: {
      primaria: jurorDay(state.days.primaria, actor),
      secundaria: jurorDay(state.days.secundaria, actor),
    },
    audit: [],
  };
}

export function isJuror(value: unknown): value is JurorId {
  return JURORS.some(({ id }) => id === value);
}

export function isDay(value: unknown): value is DayId {
  return DAY_IDS.some((day) => day === value);
}

export function actorName(actor: Actor) {
  return actor === "admin" ? "Administrador" : JURORS.find(({ id }) => id === actor)!.name;
}

export function delegationsFor(day: DayId) {
  return DELEGATIONS.filter((delegation) => delegation.day === day);
}

export function sheetKey(juror: JurorId, delegation: string, contest: ContestId) {
  return `${juror}:${delegation}:${contest}`;
}

export function getSheet(state: DemoState, juror: JurorId, delegation: string, contest: ContestId) {
  return state.sheets[sheetKey(juror, delegation, contest)] as Sheet | undefined;
}

export function total(scores: readonly number[]) {
  return scores.reduce((sum, score) => sum + score, 0);
}

export function maxScore(contest: Contest) {
  return total(contest.criteria.map(({ max }) => max));
}

export function dayCoverage(state: DemoState, day: DayId) {
  const panel = jurorsFor(day);
  const cards = new Map<string, { entry: ContestEntry; contests: Contest[] }>();
  const sheets: Sheet[] = [];
  let perJuror = 0;

  for (const contest of CONTESTS) {
    for (const entry of contestEntries(contest.id, day)) {
      const card = cards.get(entry.code) ?? { entry, contests: [] };
      card.contests.push(contest);
      cards.set(entry.code, card);
      perJuror++;
      for (const { id } of panel) {
        const sheet = getSheet(state, id, entry.code, contest.id);
        if (sheet) sheets.push(sheet);
      }
    }
  }

  const jurors = panel.map((juror) => ({
    ...juror,
    count: sheets.filter((sheet) => sheet.juror === juror.id).length,
    confirmedAt: state.days[day].confirmed[juror.id],
  }));
  return {
    delegations: delegationsFor(day),
    cards: [...cards.values()],
    sheets,
    jurors,
    perJuror,
    expected: perJuror * panel.length,
    confirmed: jurors.filter((juror) => juror.confirmedAt).length,
  };
}
