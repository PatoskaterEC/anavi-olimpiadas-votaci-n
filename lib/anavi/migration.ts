import { DAY_IDS, DELEGATIONS, DEMO_SCHEMA_VERSION, JOINT_SHOW, jurorsFor, sheetKey, type DayId, type DemoState } from "./event";

export function migrateDemoState(state: DemoState) {
  const version = state.schemaVersion ?? 1;
  if (version >= DEMO_SCHEMA_VERSION) return false;
  if (version < 2) archiveIndividualShows(state);
  assignNamedJurors(state);
  state.schemaVersion = DEMO_SCHEMA_VERSION;
  return true;
}

function archiveIndividualShows(state: DemoState) {
  const individualShows = Object.entries(state.sheets).filter(([, sheet]) =>
    sheet.contest === "show" && JOINT_SHOW.members.some(({ code }) => sheet.delegation === code),
  );
  if (!individualShows.length) return;

  // Las notas de dos presentaciones individuales no equivalen a una nota del show conjunto.
  const archived = state.archivedSheets ??= {};
  for (const [key, sheet] of individualShows) {
    archived[key] = sheet;
    delete state.sheets[key];
  }

  state.days[JOINT_SHOW.day] = { confirmed: {}, closedAt: null, validatedAt: null, resolutions: {} };
  state.revision++;
  state.audit.unshift({
    id: state.revision,
    day: JOINT_SHOW.day,
    actor: "admin",
    at: new Date().toISOString(),
    detail: `Se archivaron ${individualShows.length} fichas individuales de Show Artístico de ${JOINT_SHOW.country}. Califica la presentación conjunta y vuelve a confirmar las hojas de Primaria.`,
  });
}

const legacySlots: readonly string[] = ["jurado-1", "jurado-2", "jurado-3"];

function namedJuror(day: DayId, legacyId: string) {
  return jurorsFor(day)[legacySlots.indexOf(legacyId)]?.id;
}

function assignNamedJurors(state: DemoState) {
  const changedDays = new Set<DayId>();
  for (const [key, sheet] of Object.entries(state.sheets)) {
    const day = [JOINT_SHOW, ...DELEGATIONS].find(({ code }) => code === sheet.delegation)?.day;
    if (!day) continue;
    const juror = namedJuror(day, sheet.juror);
    if (!juror) continue;
    state.sheets[sheetKey(juror, sheet.delegation, sheet.contest)] ??= { ...sheet, juror };
    delete state.sheets[key];
    changedDays.add(day);
  }

  for (const day of DAY_IDS) {
    const confirmed = state.days[day].confirmed;
    for (const [id, at] of Object.entries(confirmed)) {
      const juror = namedJuror(day, id);
      if (!juror) continue;
      confirmed[juror] ??= at;
      delete (confirmed as Record<string, string | undefined>)[id];
      changedDays.add(day);
    }
  }

  for (const entry of state.audit) {
    const juror = namedJuror(entry.day, entry.actor);
    if (juror) entry.actor = juror;
  }

  for (const day of changedDays) {
    state.audit.unshift({
      id: ++state.revision,
      day,
      actor: "admin",
      at: new Date().toISOString(),
      detail: "Las fichas y confirmaciones previas de la demo se conservaron según el orden del panel de esta jornada.",
    });
  }
}
