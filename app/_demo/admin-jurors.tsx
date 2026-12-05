import { UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { ManagedJuror } from "@/lib/anavi/accounts";
import { DAY_IDS, JORNADAS, type DayId } from "@/lib/anavi/event";
import { portalRequest } from "./portal-request";
import { Badge, PageIntro } from "./ui";

export function AdminJurors() {
  const [jurors, setJurors] = useState<ManagedJuror[]>();
  const [editing, setEditing] = useState<ManagedJuror | "new" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    portalRequest<ManagedJuror[]>("/api/jurados", { signal: controller.signal }).then(setJurors, (error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [retry]);

  function open(juror: typeof editing) {
    setEditing(juror);
    setError("");
    setMessage("");
  }

  const selected = editing === "new" ? null : editing;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const days = form.getAll("days") as DayId[];
    setError("");
    if (!days.length && form.has("active")) {
      setError("Elige Primaria, Secundaria o ambas.");
      return;
    }
    setBusy(true);
    try {
      const saved = await portalRequest<ManagedJuror[]>("/api/jurados", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected?.id ?? null, name: form.get("name"), password: form.get("password"),
          days, active: form.has("active"),
        }),
      });
      setJurors(saved);
      setEditing(null);
      setMessage(selected ? "Cambios guardados." : "Jurado registrado.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageIntro eyebrow="Coordinación" title="Jurados" description="Registra jurados, asigna sus jornadas y administra sus contraseñas." />
      <div className="section-toolbar">
        <button className="button button-primary" type="button" disabled={busy || !jurors} onClick={() => open("new")}>
          <UserPlus size={17} aria-hidden="true" /> Registrar jurado
        </button>
        {message && <p role="status">{message}</p>}
      </div>
      <div className="panel-stack">
        {editing && (
          <section className="panel">
            <div className="panel-heading"><h2>{selected ? `Editar: ${selected.name}` : "Nuevo jurado"}</h2></div>
            <form className="portal-form" key={selected?.id ?? "new"} onSubmit={save}>
              <label>Nombre en el selector
                <input name="name" defaultValue={selected?.name} maxLength={120} required />
              </label>
              <fieldset>
                <legend>Jornadas asignadas</legend>
                {DAY_IDS.map((day) => <label className="form-check" key={day}>
                  <input type="checkbox" name="days" value={day} defaultChecked={selected?.days.includes(day)} /> {JORNADAS[day].name}
                </label>)}
              </fieldset>
              <label>{selected ? "Nueva contraseña (opcional)" : "Contraseña"}
                <input name="password" type="password" minLength={10} maxLength={128} required={!selected} autoComplete="new-password" />
              </label>
              <p>Usa al menos 10 caracteres. Si cambias la contraseña, se cerrarán las sesiones de este jurado.</p>
              <label className="form-check"><input type="checkbox" name="active" defaultChecked={selected?.active ?? true} /> Acceso habilitado</label>
              {error && <p className="form-feedback" role="alert">{error}</p>}
              <div className="form-actions">
                <button className="button button-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar jurado"}</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={() => open(null)}>Cancelar</button>
              </div>
            </form>
          </section>
        )}
        <section className="panel juror-coverage">
          <div className="panel-heading"><div><h2>Jurados registrados</h2><p>Las jornadas se pueden reasignar hasta que se guarde el primer puntaje de la jornada o se bloquee la edición.</p></div></div>
          {jurors ? (
            <ul className="juror-list">
              {jurors.map((juror) => (
                <li className="managed-juror-row" key={juror.id}>
                  <span className="juror-coverage-name">
                    <strong>{juror.name}</strong><small>{juror.days.map((day) => JORNADAS[day].name).join(" y ") || "Sin jornadas"}</small>
                  </span>
                  <Badge tone={juror.active && juror.ready ? "good" : "waiting"}>
                    {!juror.active ? "Desactivado" : juror.ready ? "Acceso habilitado" : "Sin contraseña"}
                  </Badge>
                  <button className="button button-secondary" type="button" disabled={busy} onClick={() => open(juror)}>Editar</button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="portal-form">
              {error ? <>
                <p className="form-feedback" role="alert">{error}</p>
                <button type="button" className="button button-secondary" onClick={() => { setError(""); setRetry(retry + 1); }}>Reintentar</button>
              </> : <p>Cargando jurados…</p>}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
