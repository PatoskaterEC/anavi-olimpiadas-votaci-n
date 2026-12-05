"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BookOpen, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, ClipboardList,
  Database, FileText, Flag, LayoutDashboard, LoaderCircle, LogOut, Mic, PanelLeftClose, PanelLeftOpen, Trophy, UserRound, UsersRound, X,
} from "lucide-react";
import { accessBrowserDemo, BROWSER_DEMO_KEY } from "@/lib/anavi/browser-storage";
import { actorName, DAY_IDS, isJuror, JORNADAS, JURORS, jurorDays, type Actor, type ContestId, type DayId, type DemoAction, type DemoState, type JurorId, type SaveAction } from "@/lib/anavi/event";
import { AdminView, type AdminSection } from "./admin-view";
import { AdminJurors } from "./admin-jurors";
import { useAutosave } from "./autosave";
import { JurorView, type ScoringSelection } from "./juror-view";
import { ScoringRules } from "./scoring-rules";
import { ConfirmDialog, TrackBanner, type Confirmation } from "./ui";

const adminLinks = [
  { id: "overview", name: "Vista general", icon: LayoutDashboard },
  { id: "delegations", name: "Delegaciones", icon: Flag },
  { id: "results", name: "Resultados", icon: Trophy },
  { id: "winners", name: "Ganadores", icon: Mic },
  { id: "reports", name: "Reportes", icon: FileText },
] as const;

const jurorLinks = [
  { id: "score", name: "Calificar", icon: ClipboardList },
] as const;

const jurorsLink = { id: "jurors", name: "Jurados", icon: UsersRound } as const;
const rulesLink = { id: "rules", name: "Reglas de calificación", icon: BookOpen } as const;
type Section = AdminSection | "score" | "jurors";
type Notice = { tone: "good" | "error"; text: string };

const viewChanged = "anavi-view-changed";
const defaultActor = () => "admin" as const;
const defaultScoring: ScoringSelection = { contestId: "uniforme", paradeContestId: "uniforme" };

function browserActor() {
  const value = new URLSearchParams(window.location.search).get("vista");
  return isJuror(value) ? value : "admin";
}

function subscribeToView(listener: () => void) {
  window.addEventListener(viewChanged, listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener(viewChanged, listener);
    window.removeEventListener("popstate", listener);
  };
}

async function requestState(actor: Actor, portal: boolean, options: RequestInit = {}): Promise<DemoState> {
  const headers = new Headers(options.headers);
  if (portal) headers.set("x-anavi-account", actor);
  const response = await fetch(portal ? "/api/demo" : `/api/demo?vista=${actor}`, { cache: "no-store", ...options, headers }).catch(() => {
    throw new Error("No hay conexión con el servidor. Vuelve a intentar.");
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "No se pudieron cargar las fichas. Intenta nuevamente.");
  return data;
}

function sendAction(actor: Actor, action: DemoAction, browserStorage: boolean, portal: boolean) {
  return browserStorage ? accessBrowserDemo(actor, action) : requestState(actor, portal, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action),
  });
}

export function EventDemo({ browserStorage, account, onSignOut }: {
  browserStorage: boolean; account?: { id: string; name: string }; onSignOut?: () => Promise<void>;
}) {
  const demoActor = useSyncExternalStore(subscribeToView, browserActor, defaultActor);
  const actor = account?.id ?? demoActor;
  const portal = Boolean(account);
  const [preferredDay, setDay] = useState<DayId>("primaria");
  const [selection, setSelection] = useState<{ actor: Actor; section: Section }>();
  const [showRules, setShowRules] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [contest, setContest] = useState<ContestId>("uniforme");
  const [scoring, setScoring] = useState<Partial<Record<JurorId, ScoringSelection>>>({});
  const [snapshots, setSnapshots] = useState<Partial<Record<Actor, DemoState>>>({});
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState<{ actor: Actor; message: string } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const isAdmin = actor === "admin";
  const state = snapshots[actor];
  const availableDays = isAdmin ? DAY_IDS : jurorDays(actor, state);
  const day = availableDays.includes(preferredDay) ? preferredDay : availableDays[0] ?? preferredDay;
  const links = isAdmin ? (portal ? [...adminLinks, jurorsLink] : adminLinks) : jurorLinks;
  const section = selection?.actor === actor ? selection.section : links[0].id;
  const activeSection = showRules ? rulesLink.id : section;
  const activeName = showRules ? rulesLink.name : links.find((link) => link.id === section)?.name;
  const loadMessage = loadError?.actor === actor ? loadError.message : null;

  const storeSnapshot = useCallback((role: Actor, next: DemoState) => {
    setSnapshots((previous) => {
      if (!browserStorage && (previous[role]?.revision ?? -1) >= next.revision) return previous;
      return { ...previous, [role]: next };
    });
  }, [browserStorage]);

  const autosave = useAutosave(async (juror: JurorId, action: SaveAction) => {
    const next = await sendAction(juror, action, browserStorage, portal);
    storeSnapshot(juror, next);
    if (juror === actor) setLoadError(null);
  });
  const drafts = Object.values(autosave.drafts);
  const saving = drafts.some((draft) => draft?.status === "queued" || draft?.status === "saving");

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const next = browserStorage
          ? await accessBrowserDemo(actor)
          : await requestState(actor, portal, { signal: controller.signal });
        if (controller.signal.aborted) return;
        storeSnapshot(actor, next);
        setLoadError(null);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError({ actor, message: error instanceof Error ? error.message : "No se pudieron cargar las fichas." });
        }
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === BROWSER_DEMO_KEY || event.key === null) void refresh();
    }

    void refresh();
    const timer = browserStorage ? undefined : window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 6000);
    if (browserStorage) window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
    };
  }, [actor, browserStorage, portal, retry, storeSnapshot]);

  useEffect(() => {
    if (notice?.tone !== "good") return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function navigate(next: Section | typeof rulesLink.id) {
    setShowRules(next === rulesLink.id);
    if (next !== rulesLink.id) setSelection({ actor, section: next });
    window.scrollTo({ top: 0 });
  }

  function changeView(next: Actor) {
    const url = new URL(window.location.href);
    url.searchParams.set("vista", next);
    window.history.replaceState(null, "", url);
    setDay(day);
    setSelection(undefined);
    setNotice(null);
    window.dispatchEvent(new Event(viewChanged));
    window.scrollTo({ top: 0 });
  }

  async function perform(action: DemoAction, success: string) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    try {
      const next = await sendAction(actor, action, browserStorage, portal);
      storeSnapshot(actor, next);
      setLoadError(null);
      setNotice({ tone: "good", text: success });
      return true;
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "No se pudo guardar el cambio." });
      setRetry((value) => value + 1);
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function endSession() {
    if (!onSignOut || saving || (drafts.length && !window.confirm("Hay cambios sin guardar. ¿Quieres cerrar sesión?"))) return;
    setBusy(true);
    try {
      await onSignOut();
    } catch (error) {
      setNotice({ tone: "error", text: (error as Error).message });
      setBusy(false);
    }
  }

  return (
    <div className="workspace" data-sidebar-hidden={!sidebarOpen || undefined}>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <aside className="sidebar" id="menu-lateral" hidden={!sidebarOpen}>
        <button className="brand" type="button" onClick={() => navigate(links[0].id)} aria-label="Inicio de Olimpiadas ANAVI">
          <span className="brand-mark"><Image src="/anavi-emblema.png" alt="" width={24} height={38} unoptimized /></span>
          <span>
            <strong>Olimpiadas ANAVI</strong>
            <small>Edición 2026–2027</small>
          </span>
        </button>
        <nav className="navigation" aria-label={isAdmin ? "Coordinación" : "Jurado"}>
          <p className="eyebrow">{isAdmin ? "Coordinación" : "Jurado"}</p>
          {[...links, rulesLink].map(({ id, name, icon: Icon }) => (
            <button key={id} type="button" aria-current={activeSection === id ? "page" : undefined} onClick={() => navigate(id)}>
              <Icon size={19} aria-hidden="true" />
              <span>{name}</span>
            </button>
          ))}
        </nav>
        {!portal && <div className="sidebar-note">
          <span className="note-icon"><Database size={16} aria-hidden="true" /></span>
          <div>
            <strong>Entorno de demo</strong>
            <p>{browserStorage ? "Las fichas se guardan en este navegador." : "Datos de ejemplo guardados en el servidor."}</p>
          </div>
        </div>}
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-context">
            <button className="icon-button sidebar-toggle" type="button" aria-controls="menu-lateral" aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? "Ocultar menú" : "Mostrar menú"} title={sidebarOpen ? "Ocultar menú" : "Mostrar menú"}
              onClick={() => setSidebarOpen(!sidebarOpen)}>
              {sidebarOpen ? <PanelLeftClose size={19} aria-hidden="true" /> : <PanelLeftOpen size={19} aria-hidden="true" />}
            </button>
            <div className="breadcrumbs" aria-label="Ubicación">
              <span>{isAdmin ? "Coordinación" : state ? actorName(actor, state) : account?.name ?? actorName(actor)}</span>
              <ChevronRight size={15} aria-hidden="true" />
              <strong>{activeName}</strong>
            </div>
          </div>
          <div className="topbar-controls">
            {portal ? <button type="button" className="button button-secondary" disabled={busy || saving} onClick={endSession}>
              <LogOut size={16} aria-hidden="true" /> Cerrar sesión
            </button> : <>
            <span className="demo-label"><i aria-hidden="true" /> Modo demo</span>
            <div className="role-picker">
              <UserRound size={17} aria-hidden="true" />
              <select aria-label="Cambiar vista de demo" value={actor}
                onChange={(event) => changeView(event.target.value as Actor)} disabled={busy}>
                <option value="admin">Administrador</option>
                {JURORS.map((juror) => {
                  const days = jurorDays(juror.id);
                  return (
                    <option key={juror.id} value={juror.id}>
                      {juror.name}{days.length === 1 && ` · ${JORNADAS[days[0]].name}`}
                    </option>
                  );
                })}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </div>
            </>}
          </div>
        </header>
        <main id="contenido" className="content" aria-busy={!showRules && !state && !loadMessage}>
          {showRules && <ScoringRules state={state} />}
          {!showRules && loadMessage && (
            <div className="connection-status" role="alert">
              <CircleAlert size={19} aria-hidden="true" />
              <span>{loadMessage}</span>
              <button type="button" className="text-button" onClick={() => setRetry((value) => value + 1)}>Reintentar</button>
            </div>
          )}
          {state && !isAdmin && availableDays.length > 0 && (
            <div hidden={showRules}>
              <JurorView key={`${actor}:${day}`} state={state} juror={actor} day={day} setDay={setDay}
                autosave={autosave}
                scoring={scoring[actor] ?? defaultScoring}
                selectContest={(contestId) => setScoring((previous) => ({
                  ...previous,
                  [actor]: {
                    contestId,
                    paradeContestId: contestId === "show" ? (previous[actor] ?? defaultScoring).paradeContestId : contestId,
                  },
                }))}
              />
            </div>
          )}
          {!showRules && state && !isAdmin && !availableDays.length && (
            <p className="empty-note">Ya no tienes jornadas asignadas. Consulta con Coordinación.</p>
          )}
          {!showRules && isAdmin && section === "jurors" && <AdminJurors />}
          {!showRules && state && isAdmin && section !== "jurors" && (
            <AdminView
              state={state} day={day} setDay={setDay} section={section as AdminSection}
              contest={contest} setContest={setContest}
              openResults={(id) => { if (id) setContest(id); navigate("results"); }}
              openOverview={() => navigate("overview")} openWinners={() => navigate("winners")}
              busy={busy} ask={setConfirmation} perform={perform}
            />
          )}
          {!showRules && !state && section !== "jurors" && (
            <>
              <TrackBanner title={isAdmin ? "Panel de coordinación" : "Mesa del jurado"}
                description="Olimpiadas ANAVI · Sistema de calificación" />
              {!loadMessage && <p className="loading-status"><LoaderCircle size={18} aria-hidden="true" /> Cargando fichas…</p>}
            </>
          )}
        </main>
      </div>
      {notice && (
        <div className={`notice notice-${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"}>
          {notice.tone === "error" ? <CircleAlert size={20} aria-hidden="true" /> : <CheckCircle2 size={20} aria-hidden="true" />}
          <span>{notice.text}</span>
          <button type="button" className="icon-button" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><X size={17} aria-hidden="true" /></button>
        </div>
      )}
      {confirmation && (
        <ConfirmDialog confirmation={confirmation} busy={busy}
          onCancel={() => setConfirmation(null)}
          onConfirm={async () => { await perform(confirmation.action, confirmation.success); setConfirmation(null); }}
        />
      )}
    </div>
  );
}
