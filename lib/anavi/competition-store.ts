import type { NextRequest } from "next/server";
import { lockEdition, requireAccount } from "./accounts";
import { db, edition, type Database } from "./db";
import {
  DAY_IDS, sheetKey,
  type Actor, type AuditEntry, type Contest, type ContestId, type DayId, type DayState, type Delegation,
  type DemoState, type IncompleteSheet, type Sheet,
} from "./event";
import { applyDemoAction } from "./mutations";

async function readState(sql: Database, actor: Actor): Promise<DemoState> {
  const admin = actor === "admin";
  const [editions, rounds, contests, criteria, delegations, participations, assignments, sheets, resolutions, audit] = await Promise.all([
    sql<{ revision: number }[]>`select revision from anavi.ediciones where id = ${edition}`,
    sql<({ id: DayId } & Pick<DayState, "closedAt" | "validatedAt">)[]>`
      select id, to_char(bloqueada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "closedAt",
        to_char(validada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "validatedAt"
      from anavi.jornadas where edicion = ${edition}`,
    sql<(Omit<Contest, "criteria" | "tieBreak" | "note"> & { note: string | null })[]>`
      select id, nombre as name, nombre_corto as "shortName", ambito as scope, premio as prize, nota as note
      from anavi.certamenes where edicion = ${edition} order by orden`,
    sql<{ contest: ContestId; name: string; max: number; tie: number | null }[]>`
      select certamen as contest, nombre as name, maximo as max, desempate as tie from anavi.criterios where edicion = ${edition} order by orden`,
    sql<Delegation[]>`select codigo as code, pais as country, bandera as flag, curso as course, jornada as day, nivel as level
      from anavi.delegaciones where edicion = ${edition} order by orden`,
    sql<{ contest: ContestId; code: string; day: DayId; level: Delegation["level"]; members: string[] }[]>`
      select p.certamen as contest, p.codigo as code, p.jornada as day, p.nivel as level,
        array_agg(m.delegacion order by m.orden) as members
      from anavi.participaciones p join anavi.participacion_delegaciones m
        on (p.edicion,p.certamen,p.codigo) = (m.edicion,m.certamen,m.participacion)
      where p.edicion = ${edition} group by p.edicion,p.certamen,p.codigo order by p.orden`,
    sql<{ id: string; day: DayId; name: string }[]>`
      select u.id, j.jornada as day, u.nombre as name from anavi.jurado_jornadas j join anavi.usuarios u on u.id = j.jurado
      where j.edicion = ${edition} order by j.orden`,
    sql<IncompleteSheet[]>`select f.jurado as juror, f.participacion as delegation, f.certamen as contest,
        to_char(f.guardada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "savedAt",
        f.version, array_agg(p.puntos order by p.criterio) as scores
      from anavi.fichas f join anavi.puntajes p using (edicion, certamen, participacion, jurado)
      where f.edicion = ${edition} and (${admin} or f.jurado = ${actor})
      group by f.edicion,f.certamen,f.participacion,f.jurado`,
    admin ? sql<{ day: DayId; group: string; delegation: string; reason: string }[]>`
      select jornada as day, grupo as "group", participacion as delegation, motivo as reason
      from anavi.resoluciones_desempate where edicion = ${edition}` : [],
    admin ? sql<AuditEntry[]>`select id, jornada as day, actor,
      to_char(fecha at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at, detalle as detail
      from anavi.auditoria where edicion = ${edition} order by id desc` : [],
  ]);
  if (!editions.length || rounds.length !== DAY_IDS.length) throw new Error("La edición todavía no está configurada.");
  const byCode = new Map(delegations.map((row) => [row.code, row]));
  const days = Object.fromEntries(rounds.map(({ id, closedAt, validatedAt }) => [id, {
    closedAt, validatedAt: admin ? validatedAt : null, resolutions: {},
  }])) as DemoState["days"];
  for (const { day, group, delegation, reason } of resolutions) days[day].resolutions[group] = { delegation, reason };

  const completeSheets: DemoState["sheets"] = {};
  const incompleteSheets: Record<string, IncompleteSheet> = {};
  for (const sheet of sheets) {
    const { juror, delegation, contest, scores } = sheet;
    const key = sheetKey(juror, delegation, contest);
    if (scores.every((score): score is number => score !== null)) {
      completeSheets[key] = { ...sheet, scores };
    } else if (!admin) {
      incompleteSheets[key] = sheet;
    }
  }
  return {
    revision: editions[0].revision,
    days,
    audit,
    sheets: completeSheets,
    incompleteSheets,
    panels: Object.fromEntries(DAY_IDS.map((day) => [day, assignments.filter((item) => item.day === day).map(({ id, name }) => ({
      id, name, initials: name.split(/\s+/).slice(0, 2).map((word) => word[0].toUpperCase()).join(""),
    }))])) as DemoState["panels"],
    catalog: {
      delegations,
      contests: contests.map((contest) => {
        const rubric = criteria.filter((item) => item.contest === contest.id);
        const tieBreak = rubric.map(({ tie }, index) => ({ tie, index }))
          .filter(({ tie }) => tie !== null).sort((a, b) => a.tie! - b.tie!).map(({ index }) => index);
        return { ...contest, note: contest.note ?? undefined, criteria: rubric.map(({ name, max }) => ({ name, max })), tieBreak };
      }),
      entries: Object.fromEntries(contests.map(({ id }) => [id, participations.filter(({ contest }) => contest === id)
        .map(({ code, day, level, members: codes }) => {
          const members = codes.map((code) => byCode.get(code)!);
          return { code, day, level, members, country: members.map(({ country }) => country).join(" y "),
            course: members.map(({ course }) => course).join(" + ") };
        })])) as NonNullable<DemoState["catalog"]>["entries"],
    },
  };
}

export function competitionState(request: NextRequest) {
  return db().begin("isolation level repeatable read read only", async (sql) => {
    const { id } = await requireAccount(request, sql);
    return readState(sql, id);
  });
}

export function changeCompetition(request: NextRequest, action: Record<string, unknown>) {
  return db().begin(async (sql) => {
    await lockEdition(sql);
    const { id } = await requireAccount(request, sql);
    const state = await readState(sql, id);
    if (!applyDemoAction(state, id, action)) return state;
    const revision = ++state.revision;
    const { day, at, detail } = state.audit[0];
    if (action.type === "save") {
      const contest = action.contest as ContestId;
      const code = action.delegation as string;
      const key = sheetKey(id, code, contest);
      const sheet: Sheet | IncompleteSheet = state.incompleteSheets?.[key] ?? state.sheets[key];
      await sql`insert into anavi.fichas values (${edition}, ${contest}, ${code}, ${id}, ${day}, ${at}, ${revision})
        on conflict (edicion, certamen, participacion, jurado)
        do update set guardada_en = excluded.guardada_en, version = excluded.version`;
      await sql`insert into anavi.puntajes ${sql(sheet.scores.map((puntos, criterio) => ({
        edicion: edition, certamen: contest, participacion: code, jurado: id, criterio, puntos,
      })))} on conflict (edicion, certamen, participacion, jurado, criterio)
        do update set puntos = excluded.puntos`;
    } else {
      const { closedAt, validatedAt, resolutions } = state.days[day];
      await sql`update anavi.jornadas set bloqueada_en = ${closedAt}, validada_en = ${validatedAt} where edicion = ${edition} and id = ${day}`;
      if (action.type === "reopen-day") {
        await sql`delete from anavi.resoluciones_desempate where edicion = ${edition} and jornada = ${day}`;
      }
      if (action.type === "resolve-tie") {
        const group = action.group as string;
        const contest = group.split(":")[0] as ContestId;
        const { delegation, reason } = resolutions[group];
        await sql`insert into anavi.resoluciones_desempate values (${edition}, ${day}, ${group}, ${contest}, ${delegation}, ${reason}, ${id}, ${at})
          on conflict (edicion, jornada, grupo) do update set participacion = excluded.participacion, motivo = excluded.motivo,
            decidida_por = excluded.decidida_por, decidida_en = excluded.decidida_en`;
      }
    }
    await sql`insert into anavi.auditoria values (${edition}, ${revision}, ${day}, ${id}, ${at}, ${detail})`;
    await sql`update anavi.ediciones set revision = ${revision} where id = ${edition}`;
    if (id !== "admin") state.audit = [];
    return state;
  });
}
