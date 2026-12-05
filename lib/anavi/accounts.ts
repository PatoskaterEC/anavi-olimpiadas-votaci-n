import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { db, edition, type Database } from "./db";
import { DAY_IDS, JORNADAS, isDay, type DayId } from "./event";
import { DemoError } from "./mutations";
import { hashPassword, matchesPassword, validPassword } from "./password";

export const sessionCookie = "anavi_session";
export const sessionSeconds = 12 * 60 * 60;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
type Account = { id: string; name: string; role: "admin" | "jurado" };
export type ManagedJuror = Omit<Account, "role"> & { active: boolean; ready: boolean; days: DayId[] };

export function sessionToken(request: NextRequest) {
  return request.cookies.get(sessionCookie)?.value ?? "";
}

export async function requireAccount(request: NextRequest, sql: Database = db(), admin = false) {
  const token = sessionToken(request);
  if (!token) throw new DemoError("Inicia sesión para continuar.", 401);
  const [account] = await sql<Account[]>`select u.id, u.nombre as name, u.rol as role
    from anavi.sesiones s join anavi.usuarios u on u.id = s.usuario
    where s.token_hash = ${digest(token)} and s.vence_en > now() and u.activo`;
  if (!account) throw new DemoError("Tu sesión terminó. Vuelve a ingresar.", 401);
  if (admin && account.role !== "admin") throw new DemoError("Esta acción corresponde a Coordinación.", 403);
  const expected = request.headers.get("x-anavi-account");
  if (expected && expected !== account.id) throw new DemoError("Cambió la cuenta en otra pestaña. Recarga este portal.", 409);
  return account;
}

export function loginOptions() {
  return db()<Pick<Account, "id" | "name">[]>`select u.id, u.nombre as name from anavi.usuarios u
    where u.activo and (u.rol = 'admin' or (u.clave_hash is not null and exists (
      select 1 from anavi.jurado_jornadas j where j.jurado = u.id and j.edicion = ${edition}
    ))) order by u.rol, u.nombre`;
}

export async function signIn(input: Record<string, unknown>, previousToken: string) {
  const { id, password } = input;
  if (typeof id !== "string" || id.length > 120 || !validPassword(password)) return null;
  return db().begin(async (sql) => {
    const [user] = await sql<{ hash: string | null; attempts: number; blocked: boolean }[]>`
      select clave_hash as hash, intentos as attempts, coalesce(bloqueado_hasta > now(), false) as blocked
      from anavi.usuarios u where id = ${id} and activo and (rol = 'admin' or exists (
        select 1 from anavi.jurado_jornadas j where j.jurado = u.id and j.edicion = ${edition}
      )) for update`;
    if (!user?.hash || user.blocked) return null;
    if (!await matchesPassword(password, user.hash)) {
      const block = user.attempts >= 7;
      await sql`update anavi.usuarios set intentos = ${block ? 0 : user.attempts + 1},
        bloqueado_hasta = case when ${block} then now() + interval '10 minutes' end where id = ${id}`;
      return null;
    }
    const token = randomBytes(32).toString("base64url");
    await sql`update anavi.usuarios set intentos = 0, bloqueado_hasta = null where id = ${id}`;
    await sql`delete from anavi.sesiones where vence_en <= now() or token_hash = ${digest(previousToken)}`;
    await sql`insert into anavi.sesiones values (${digest(token)}, ${id}, now() + ${sessionSeconds} * interval '1 second')`;
    return token;
  });
}

export async function signOut(request: NextRequest) {
  const token = sessionToken(request);
  if (token) await db()`delete from anavi.sesiones where token_hash = ${digest(token)}`;
}

export async function managedJurors(sql: Database) {
  return sql<ManagedJuror[]>`select u.id, u.nombre as name, u.activo as active, u.clave_hash is not null as ready,
    array(select j.jornada from anavi.jurado_jornadas j where j.jurado = u.id and j.edicion = ${edition} order by j.jornada) as days
    from anavi.usuarios u where u.rol = 'jurado' order by u.nombre, u.id`;
}

export async function lockEdition(sql: Database) {
  await sql`select id from anavi.ediciones where id = ${edition} for update`;
}

export async function saveJuror(request: NextRequest, input: Record<string, unknown>) {
  await requireAccount(request, db(), true);
  const { id, days, active, password } = input;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 120 || !Array.isArray(days) || (active && !days.length) || !days.every(isDay) ||
    typeof active !== "boolean" || (id !== null && (typeof id !== "string" || id.length > 120))) {
    throw new DemoError("Ingresa un nombre y elige al menos una jornada.");
  }
  if ((!id || password !== "") && !validPassword(password)) {
    throw new DemoError("La contraseña debe tener entre 10 y 128 caracteres.");
  }
  const hash = validPassword(password) ? await hashPassword(password) : null;
  return db().begin(async (sql) => {
    await lockEdition(sql);
    await requireAccount(request, sql, true);
    const jurors = await managedJurors(sql);
    const current = jurors.find((juror) => juror.id === id);
    if (id && !current) throw new DemoError("No se encontró este jurado.", 404);
    if (jurors.some((juror) => juror.id !== id && juror.name.toLowerCase() === name.toLowerCase()) ||
      name.toLowerCase() === "administrador") throw new DemoError("Ya existe una cuenta con ese nombre.", 409);

    const changed = DAY_IDS.filter((day) => Boolean(current?.days.includes(day)) !== days.includes(day));
    if (changed.length) {
      const locked = await sql<{ id: DayId }[]>`select j.id from anavi.jornadas j where j.edicion = ${edition}
        and j.id in ${sql(changed)} and (j.bloqueada_en is not null or exists (
          select 1 from anavi.fichas f where f.edicion = j.edicion and f.jornada = j.id
        ))`;
      if (locked.length) throw new DemoError(`El panel de ${JORNADAS[locked[0].id].name} ya está fijado. Puedes cambiar el acceso o la contraseña.`, 409);
    }
    const juror = current?.id ?? randomUUID();
    if (current) {
      await sql`update anavi.usuarios set nombre = ${name}, activo = ${active}, clave_hash = coalesce(${hash}, clave_hash)
        where id = ${juror}`;
      if (hash || !active) {
        await sql`delete from anavi.sesiones where usuario = ${juror}`;
        await sql`update anavi.usuarios set intentos = 0, bloqueado_hasta = null where id = ${juror}`;
      }
    } else {
      await sql`insert into anavi.usuarios (id, nombre, rol, activo, clave_hash) values (${juror}, ${name}, 'jurado', ${active}, ${hash})`;
    }
    for (const day of changed) {
      if (days.includes(day)) {
        await sql`insert into anavi.jurado_jornadas select ${edition}, ${day}, ${juror}, coalesce(max(orden) + 1, 0)
          from anavi.jurado_jornadas where edicion = ${edition} and jornada = ${day}`;
      } else {
        await sql`delete from anavi.jurado_jornadas where edicion = ${edition} and jornada = ${day} and jurado = ${juror}`;
      }
    }
    await sql`update anavi.ediciones set revision = revision + 1 where id = ${edition}`;
    return managedJurors(sql);
  });
}
