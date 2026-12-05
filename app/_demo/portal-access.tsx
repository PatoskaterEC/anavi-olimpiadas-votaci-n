"use client";

import { KeyRound, LoaderCircle } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { EventDemo } from "./event-demo";
import { portalRequest } from "./portal-request";

type Account = { id: string; name: string };
type Access = { account: Account; options?: never } | { options: Account[]; account?: never };

export function PortalAccess() {
  const [access, setAccess] = useState<Access>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    portalRequest<Access>("/api/session", { signal: controller.signal }).then(setAccess, (error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [retry]);

  async function enter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await portalRequest("/api/session", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: form.get("id"), password: form.get("password") }),
      });
      setAccess(await portalRequest<Access>("/api/session"));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (access?.account) return <EventDemo browserStorage={false} account={access.account} onSignOut={async () => {
    await portalRequest("/api/session", { method: "DELETE" });
    setAccess(undefined);
    setRetry((value) => value + 1);
  }} />;

  return (
    <main className="portal-access">
      <section className="panel portal-card" aria-labelledby="login-title">
        <header className="portal-masthead">
          <span className="brand-mark"><Image src="/anavi-emblema.png" alt="" width={24} height={38} unoptimized /></span>
          <div><p className="eyebrow">Edición 2026–2027</p><h1 id="login-title">Olimpiadas ANAVI</h1></div>
        </header>
        {access ? (
          <form className="portal-form" onSubmit={enter}>
            <p>Elige tu nombre e ingresa la contraseña asignada por Coordinación.</p>
            <label>Usuario
              <select name="id" defaultValue="" required>
                <option value="" disabled>Selecciona tu nombre</option>
                {access.options.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </label>
            <label>Contraseña
              <input name="password" type="password" required maxLength={128} autoComplete="current-password" />
            </label>
            {error && <p className="form-feedback" role="alert">{error}</p>}
            <button className="button button-primary" type="submit" disabled={busy}>
              <KeyRound size={17} aria-hidden="true" /> {busy ? "Entrando…" : "Entrar"}
            </button>
          </form>
        ) : (
          <div className="portal-form">
            {error ? <>
              <p className="form-feedback" role="alert">{error}</p>
              <button type="button" className="button button-secondary" onClick={() => { setError(""); setRetry(retry + 1); }}>Reintentar</button>
            </> : <p className="loading-status"><LoaderCircle size={18} aria-hidden="true" /> Cargando acceso…</p>}
          </div>
        )}
      </section>
    </main>
  );
}
