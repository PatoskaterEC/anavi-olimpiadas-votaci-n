import { DEMO_SCHEMA_VERSION, JOINT_SHOW, type DemoState } from "./event";

export function migrateDemoState(state: DemoState) {
  if ((state.schemaVersion ?? 1) >= DEMO_SCHEMA_VERSION) return false;

  state.schemaVersion = DEMO_SCHEMA_VERSION;
  const individualShows = Object.entries(state.sheets).filter(([, sheet]) =>
    sheet.contest === "show" && JOINT_SHOW.members.some(({ code }) => sheet.delegation === code),
  );
  if (!individualShows.length) return true;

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
  return true;
}
