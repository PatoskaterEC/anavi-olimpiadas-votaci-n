import {
  CONTESTS,
  JOINT_SHOW,
  actorName,
  contestEntries,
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
  const contest = CONTESTS.find(({ id }) => id === input.contest);
  if (!contest) throw new DemoError("Selecciona un certamen válido.");
  const entry = contestEntries(contest.id).find(({ code }) => code === input.delegation);
  if (contest.id === "show" && JOINT_SHOW.members.some(({ code }) => code === input.delegation)) {
    throw new DemoError(`Recarga la demo y abre la ficha de Show Artístico de ${JOINT_SHOW.country}.`, 409);
  }
  if (!entry) throw new DemoError("Selecciona una participación válida para este certamen.");
  if (!jurorDays(juror).includes(entry.day)) throw new DemoError("Este jurado no está asignado a esa jornada.", 403);

  const { scores } = input;
  if (!Array.isArray(scores) || scores.length !== contest.criteria.length ||
    !contest.criteria.every(({ max }, index) => Number.isInteger(scores[index]) && scores[index] >= 0 && scores[index] <= max)) {
    throw new DemoError("Puntúa todos los criterios con números enteros dentro de su escala.");
  }

  const day = state.days[entry.day];
  if (day.closedAt || day.confirmed[juror]) throw new DemoError("La hoja está bloqueada. Coordinación puede reabrirla.", 409);
  const key = sheetKey(juror, entry.code, contest.id);
  const previous = state.sheets[key];
  if (previous?.scores.every((score, index) => score === scores[index])) return false;
  if ((previous?.version ?? null) !== input.version) {
    throw new DemoError("La ficha cambió en otro dispositivo. Descarta el borrador y revisa los puntos guardados.", 409);
  }
  state.sheets[key] = {
    juror,
    delegation: entry.code,
    contest: contest.id,
    scores,
    savedAt: at,
    version: state.revision + 1,
  };
  const summary = previous ? `${total(previous.scores)} → ${total(scores)} pts` : `${total(scores)} pts`;
  return record(state, juror, entry.day, at, `${previous ? "Editó" : "Guardó"} ${contest.name} · ${entry.country} (${summary}).`);
}

function changeDay(state: DemoState, actor: Actor, input: Record<string, unknown>, id: DayId, at: string) {
  const day = state.days[id];
  const coverage = dayCoverage(state, id);
  if (input.type === "confirm-sheet" && isJuror(actor)) {
    if (!jurorDays(actor).includes(id)) throw new DemoError("Este jurado no está asignado a esa jornada.", 403);
    if (day.confirmed[actor]) return false;
    if (day.closedAt) throw new DemoError("Coordinación cerró las calificaciones de esta jornada.", 409);
    if (coverage.jurors.find((juror) => juror.id === actor)?.count !== coverage.perJuror) {
      throw new DemoError("Guarda todas tus fichas antes de confirmar la hoja.", 409);
    }
    day.confirmed[actor] = at;
    return record(state, actor, id, at, "Confirmó su hoja digital.");
  }
  if (actor !== "admin") throw new DemoError("Esta acción corresponde a Coordinación.", 403);

  switch (input.type) {
    case "fill-sample": {
      if (day.closedAt) throw new DemoError("Reabre la jornada para completar fichas.", 409);
      const added = fillMissingSample(state, id, at);
      if (!added) return false;
      return record(state, actor, id, at, `Completó ${added} fichas pendientes con datos de ejemplo.`);
    }
    case "reopen-sheet": {
      if (!isJuror(input.juror)) throw new DemoError("Selecciona un jurado válido.");
      if (!jurorDays(input.juror).includes(id)) throw new DemoError("Este jurado no está asignado a esa jornada.", 403);
      if (day.closedAt) throw new DemoError("Reabre la jornada antes de habilitar una hoja individual.", 409);
      if (!day.confirmed[input.juror]) return false;
      delete day.confirmed[input.juror];
      return record(state, actor, id, at, `Reabrió la hoja de ${actorName(input.juror)}.`);
    }
    case "close-day": {
      if (day.closedAt) return false;
      if (coverage.sheets.length !== coverage.expected || coverage.confirmed !== coverage.jurors.length) {
        throw new DemoError("Para cerrar la jornada, los tres jurados deben completar y confirmar sus hojas.", 409);
      }
      day.closedAt = at;
      return record(state, actor, id, at, "Cerró la jornada y bloqueó las calificaciones.");
    }
    case "reopen-day": {
      if (!day.closedAt) return false;
      day.closedAt = null;
      day.validatedAt = null;
      day.confirmed = {};
      day.resolutions = {};
      return record(state, actor, id, at, "Reabrió la jornada. Se retiraron la validación, las decisiones de desempate y las confirmaciones vigentes.");
    }
    case "resolve-tie": {
      if (!day.closedAt || day.validatedAt) {
        throw new DemoError("Registra la decisión después del cierre y antes de validar ganadores.", 409);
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
      if (!day.closedAt || coverage.sheets.length !== coverage.expected) {
        throw new DemoError("Completa las fichas y cierra la jornada antes de validar.", 409);
      }
      if (resultGroups(state, id).some((group) => !group.winner)) {
        throw new DemoError("Resuelve los empates pendientes antes de validar ganadores.", 409);
      }
      day.validatedAt = at;
      return record(state, actor, id, at, "Validó los 8 reconocimientos y habilitó el guion de premiación.");
    }
    default:
      throw new DemoError("Acción de demo desconocida.");
  }
}

export function applyDemoAction(state: DemoState, actor: Actor, input: Record<string, unknown>) {
  const now = new Date().toISOString();
  if (input.type === "save") {
    if (!isJuror(actor)) throw new DemoError("Elige un jurado en el selector para calificar.", 403);
    return saveSheet(state, actor, input, now);
  }
  if (!isDay(input.day)) throw new DemoError("Selecciona una jornada válida.");
  return changeDay(state, actor, input, input.day, now);
}
