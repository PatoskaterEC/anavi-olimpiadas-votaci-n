import {
  JOINT_SHOW,
  contestEntries,
  contestsFor,
  dayCoverage,
  isDay,
  isJuror,
  jurorDays,
  sheetKey,
  total,
  type Actor,
  type DayId,
  type DemoState,
  type JurorId,
} from "./event";
import { resultGroups } from "./results";
import { fillMissingSample } from "./sample";

export class DemoError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function record(state: DemoState, actor: Actor, day: DayId, at: string, detail: string) {
  state.audit.unshift({ id: state.revision + 1, day, actor, at, detail });
  return true;
}

function saveSheet(state: DemoState, juror: JurorId, input: Record<string, unknown>, at: string) {
  const contest = contestsFor(state).find(({ id }) => id === input.contest);
  if (!contest) throw new DemoError("Selecciona un certamen válido.");
  const entry = contestEntries(contest.id, undefined, state).find(({ code }) => code === input.delegation);
  if (!entry && contest.id === "show" && JOINT_SHOW.members.some(({ code }) => code === input.delegation)) {
    throw new DemoError(`Recarga la demo y abre la ficha de Show Artístico de ${JOINT_SHOW.country}.`, 409);
  }
  if (!entry) throw new DemoError("Selecciona una participación válida para este certamen.");
  if (!jurorDays(juror, state).includes(entry.day)) throw new DemoError("Este jurado no está asignado a esa jornada.", 403);

  const day = state.days[entry.day];
  if (day.closedAt) throw new DemoError("Coordinación bloqueó la edición de esta jornada.", 409);
  const key = sheetKey(juror, entry.code, contest.id);
  const previousComplete = state.sheets[key];
  const previous = previousComplete ?? state.incompleteSheets?.[key];
  const { scores } = input;
  if (!Array.isArray(scores) || scores.length !== contest.criteria.length ||
    !contest.criteria.every(({ max }, index) => {
      const score = scores[index];
      return score === null || (typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= max);
    })) {
    throw new DemoError("Puntúa los criterios con números enteros dentro de su escala.");
  }
  const points = scores.filter((score): score is number => score !== null);
  const complete = points.length === scores.length;
  if (!complete && !previous) throw new DemoError("Puntúa todos los criterios para guardar la ficha por primera vez.");
  if (previous?.scores.every((score, index) => score === scores[index])) return false;
  if ((previous?.version ?? null) !== input.version) {
    throw new DemoError("La ficha cambió en otro dispositivo. Descarta el borrador y revisa los puntos guardados.", 409);
  }
  const sheet = {
    juror,
    delegation: entry.code,
    contest: contest.id,
    savedAt: at,
    version: state.revision + 1,
  };
  const target = `${contest.name} · ${entry.country}`;
  if (!complete) {
    (state.incompleteSheets ??= {})[key] = { ...sheet, scores };
    delete state.sheets[key];
    return record(state, juror, entry.day, at, previousComplete
      ? `Dejó incompleta la ficha de ${target}. Ya no cuenta en los resultados.`
      : `Actualizó la ficha incompleta de ${target}.`);
  }
  state.sheets[key] = { ...sheet, scores: points };
  if (state.incompleteSheets) delete state.incompleteSheets[key];
  const summary = previousComplete ? `${total(previousComplete.scores)} → ${total(points)} pts` : `${total(points)} pts`;
  return record(state, juror, entry.day, at, `${previousComplete ? "Editó" : "Guardó"} ${target} (${summary}).`);
}

function changeDay(state: DemoState, actor: Actor, input: Record<string, unknown>, id: DayId, at: string) {
  const day = state.days[id];
  const coverage = dayCoverage(state, id);
  if (actor !== "admin") throw new DemoError("Esta acción corresponde a Coordinación.", 403);

  switch (input.type) {
    case "fill-sample": {
      if (state.catalog) throw new DemoError("Los puntajes de ejemplo solo están disponibles en la demo.", 403);
      if (day.closedAt) throw new DemoError("Habilita la edición para completar fichas.", 409);
      const added = fillMissingSample(state, id, at);
      if (!added) return false;
      return record(state, actor, id, at, `Completó ${added} fichas pendientes con datos de ejemplo.`);
    }
    case "close-day": {
      if (day.closedAt) return false;
      day.closedAt = at;
      return record(state, actor, id, at, "Bloqueó la edición de las calificaciones.");
    }
    case "reopen-day": {
      if (!day.closedAt) return false;
      day.closedAt = null;
      day.validatedAt = null;
      day.resolutions = {};
      return record(state, actor, id, at, "Habilitó la edición. Se retiraron la validación y las decisiones de desempate vigentes.");
    }
    case "resolve-tie": {
      if (!day.closedAt || day.validatedAt) {
        throw new DemoError("Registra la decisión con la edición bloqueada y antes de validar ganadores.", 409);
      }
      const group = resultGroups(state, id).find((result) => result.id === input.group);
      const row = group?.tied.find(({ entry }) => entry.code === input.delegation);
      const reason = typeof input.reason === "string" ? input.reason.trim() : "";
      if (!group || !row || !reason || reason.length > 160) {
        throw new DemoError("Elige una participación empatada y registra el motivo de la decisión (hasta 160 caracteres).");
      }
      const previous = day.resolutions[group.id];
      if (previous?.delegation === row.entry.code && previous.reason === reason) return false;
      day.resolutions[group.id] = { delegation: row.entry.code, reason };
      return record(state, actor, id, at, `Resolución de empate · ${group.contest.name} · ${group.label}: ${row.entry.country}. Motivo: ${reason}`);
    }
    case "validate": {
      if (day.validatedAt) return false;
      if (!day.closedAt || !coverage.expected || coverage.sheets.length !== coverage.expected) {
        throw new DemoError("Todas las fichas deben estar guardadas y la edición bloqueada antes de validar.", 409);
      }
      if (resultGroups(state, id).some((group) => !group.winner)) {
        throw new DemoError("Resuelve los empates pendientes antes de validar ganadores.", 409);
      }
      day.validatedAt = at;
      return record(state, actor, id, at, `Validó los ${resultGroups(state, id).length} reconocimientos de la jornada.`);
    }
    default:
      throw new DemoError("Acción de demo desconocida.");
  }
}

export function applyDemoAction(state: DemoState, actor: Actor, input: Record<string, unknown>) {
  const now = new Date().toISOString();
  if (input.type === "save") {
    if (actor === "admin" || (!state.panels && !isJuror(actor))) throw new DemoError("Solo los jurados pueden calificar.", 403);
    return saveSheet(state, actor, input, now);
  }
  if (!isDay(input.day)) throw new DemoError("Selecciona una jornada válida.");
  return changeDay(state, actor, input, input.day, now);
}
