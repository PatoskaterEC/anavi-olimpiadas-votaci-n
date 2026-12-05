import { readFile } from "node:fs/promises";
import { connect, edition } from "../lib/anavi/db";
import { CONTESTS, DAY_IDS, DELEGATIONS, JORNADAS, JURORS, contestEntries, jurorsFor } from "../lib/anavi/event";
import { hashPassword, validPassword } from "../lib/anavi/password";

async function setup() {
  const url = process.env.DATABASE_MIGRATION_URL;
  if (!url) throw new Error("Falta configurar DATABASE_MIGRATION_URL.");
  const sql = connect(url);
  try {
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD;
    if (adminPassword && !validPassword(adminPassword)) throw new Error("La contraseña inicial debe tener entre 10 y 128 caracteres.");
    const adminHash = adminPassword ? await hashPassword(adminPassword) : null;
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(197027, 1)`;
      const [schema] = await tx`select to_regclass('anavi.ediciones') as editions`;
      if (!schema.editions) {
        await tx.unsafe(await readFile("supabase/migrations/001_anavi.sql", "utf8")).simple();
      }
      const [points] = await tx`select is_nullable from information_schema.columns
        where table_schema = 'anavi' and table_name = 'puntajes' and column_name = 'puntos'`;
      if (points.is_nullable === "NO") {
        await tx.unsafe(await readFile("supabase/migrations/002_incomplete_scores.sql", "utf8")).simple();
      }
      const seeded = await tx`insert into anavi.ediciones (id) values (${edition}) on conflict do nothing returning id`;
      if (seeded.length) {
        for (const day of DAY_IDS) {
          await tx`insert into anavi.jornadas (edicion, id, nombre) values (${edition}, ${day}, ${JORNADAS[day].name})`;
          for (const level of JORNADAS[day].levels) {
            await tx`insert into anavi.niveles values (${edition}, ${day}, ${level})`;
          }
        }
        for (const [order, entry] of DELEGATIONS.entries()) {
          await tx`insert into anavi.delegaciones values
            (${edition}, ${entry.code}, ${entry.day}, ${entry.level}, ${entry.country}, ${entry.flag}, ${entry.course}, ${order})`;
        }
        for (const [order, contest] of CONTESTS.entries()) {
          await tx`insert into anavi.certamenes values (${edition}, ${contest.id}, ${contest.name}, ${contest.shortName},
            ${contest.id === "show" ? "show" : "desfile"}, ${contest.scope}, ${contest.prize}, ${contest.note ?? null}, ${order})`;
          for (const [position, criterion] of contest.criteria.entries()) {
            const priority = contest.tieBreak.indexOf(position);
            await tx`insert into anavi.criterios values (${edition}, ${contest.id}, ${position},
              ${criterion.name}, ${criterion.max}, ${priority < 0 ? null : priority})`;
          }
          for (const [position, entry] of contestEntries(contest.id).entries()) {
            await tx`insert into anavi.participaciones values (${edition}, ${contest.id}, ${entry.code}, ${entry.day}, ${entry.level}, ${position})`;
            for (const [memberOrder, member] of entry.members.entries()) {
              await tx`insert into anavi.participacion_delegaciones values
                (${edition}, ${contest.id}, ${entry.code}, ${member.code}, ${entry.day}, ${entry.level}, ${memberOrder})`;
            }
          }
        }
        for (const juror of JURORS) {
          await tx`insert into anavi.usuarios (id, nombre, rol) values (${juror.id}, ${juror.name}, 'jurado') on conflict do nothing`;
        }
        for (const day of DAY_IDS) {
          for (const [order, juror] of jurorsFor(day).entries()) {
            await tx`insert into anavi.jurado_jornadas values (${edition}, ${day}, ${juror.id}, ${order})`;
          }
        }
      }
      await tx`insert into anavi.usuarios (id, nombre, rol, clave_hash) values ('admin', 'Administrador', 'admin', ${adminHash})
        on conflict (id) do update set clave_hash = excluded.clave_hash where anavi.usuarios.clave_hash is null`;
      // The deployment role can use the event without owning its schema or accessing unrelated data.
      const runtime = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
      const migration = new URL(url);
      if (runtime?.username.startsWith("anavi_app.") && runtime.hostname === migration.hostname &&
        runtime.username.slice("anavi_app".length) === migration.username.slice("postgres".length) && runtime.password) {
        const [{ command }] = await tx<{ command: string }[]>`
          select format('create role anavi_app login password %L', ${decodeURIComponent(runtime.password)}::text) as command`;
        const [existing] = await tx`select 1 from pg_roles where rolname = 'anavi_app'`;
        if (!existing) await tx.unsafe(command);
        await tx.unsafe(await readFile("supabase/runtime-grants.sql", "utf8")).simple();
      }
    });
    console.log("Configuración de Olimpiadas ANAVI cargada.");
  } finally {
    await sql.end();
  }
}

setup().catch((error) => {
  console.error("No se pudo preparar la base:", error.code ?? error.message);
  process.exitCode = 1;
});
