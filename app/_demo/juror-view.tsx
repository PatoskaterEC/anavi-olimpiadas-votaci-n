import { ArrowLeft, ArrowRight, Check, Flag, LockKeyhole, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type Ref } from "react";
import {
  JORNADAS, actorName, contestEntries, contestsFor, dayCoverage, getSheet, jurorDays, maxScore, sheetKey, total,
  type Contest, type ContestEntry, type ContestId, type DayId, type DemoState, type IncompleteSheet, type JurorId, type Sheet,
} from "@/lib/anavi/event";
import type { Draft, useAutosave } from "./autosave";
import { criterionGuidance } from "./criterion-guidance";
import { Badge, ContestIcon, DayPicker, EntryFlags, PageIntro, ProgressBar, stamp } from "./ui";

const draftStatus = { queued: "Guardando…", saving: "Guardando…", failed: "Sin guardar" } as const;
const contestLabel = (contest: Contest) => contest.id === "embajador" ? "Embajador Cultural" : contest.shortName;

export type ScoringSelection = {
  contestId: ContestId;
  paradeContestId: Exclude<ContestId, "show">;
};

type JurorProps = {
  state: DemoState;
  juror: JurorId;
  day: DayId;
  setDay: (day: DayId) => void;
  autosave: ReturnType<typeof useAutosave>;
  scoring: ScoringSelection;
  selectContest: (contest: ContestId) => void;
};

export function JurorView({ state, juror, day, setDay, autosave, scoring, selectContest }: JurorProps) {
  const coverage = dayCoverage(state, day);
  const [code, setCode] = useState(coverage.delegations[0].code);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusSheet = useRef(false);
  const { drafts, update } = autosave;

  const { contestId, paradeContestId } = scoring;
  const contests = contestsFor(state);
  const paradeContests = contests.filter((contest) => contest.id !== "show");
  const contest = contests.find((item) => item.id === contestId)!;
  const dayState = state.days[day];
  const locked = Boolean(dayState.closedAt);
  const show = contestId === "show";
  const showLineup = contestEntries("show", day, state);
  const lineup = contestEntries(contestId, day, state);
  const entry = lineup.find((item) => item.members.some((member) => member.code === code)) ?? lineup[0];
  const paradeLineups = paradeContests.map((item) => ({ contest: item, entries: contestEntries(item.id, day, state) }));
  const orderedDelegations = JORNADAS[day].levels.flatMap((level) =>
    coverage.delegations.filter((delegation) => delegation.level === level),
  );
  const paradeSheets = orderedDelegations.flatMap((delegation) =>
    paradeLineups.filter(({ entries }) => entries.some(({ code }) => code === delegation.code))
      .map(({ contest }) => ({ delegation, contest })),
  );
  const sheetIndex = paradeSheets.findIndex((item) => item.delegation.code === entry.code && item.contest.id === contestId);
  const previous = paradeSheets[sheetIndex - 1];
  const previousContest = previous?.delegation.code === entry.code ? previous.contest : undefined;
  const next = sheetIndex >= 0 ? paradeSheets[sheetIndex + 1] : undefined;
  const nextDelegation = next && next.delegation.code !== entry.code;
  const key = sheetKey(juror, entry.code, contestId);
  const countOn = coverage.sheets.length;
  const showSaved = coverage.sheets.filter((sheet) => sheet.contest === "show").length;

  useEffect(() => {
    if (!focusSheet.current) return;
    focusSheet.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [contestId, entry.code]);

  function selectEntry(item: ContestEntry) {
    if (item.code === entry.code) return;
    setCode(item.members[0].code);
    const first = paradeSheets.find(({ delegation }) => delegation.code === item.code);
    if (!show && first) selectContest(first.contest.id);
  }

  function updateDraft(draft: Omit<Draft, "status"> | null, delay = 0) {
    update(juror, key, { delegation: entry.code, contest: contestId }, draft, delay);
  }

  return (
    <>
      <PageIntro eyebrow={actorName(juror, state)} title="Mesa del jurado" description="Elige qué quieres calificar y luego selecciona a quién vas a evaluar." />
      <div className="section-toolbar">
        <DayPicker day={day} onChange={(nextDay) => {
          if (nextDay === day) return;
          if (!show && paradeContests[0]) selectContest(paradeContests[0].id);
          setDay(nextDay);
        }} days={jurorDays(juror, state)} />
      </div>
      {locked && (
        <div className="lock-notice"><LockKeyhole size={18} aria-hidden="true" />
          Coordinación bloqueó la edición de esta jornada. Puedes consultar tus fichas guardadas.
        </div>
      )}
      <div className="panel-stack">
        <section className="panel scoring-picker" aria-labelledby="scoring-picker-title">
          <div className="panel-heading">
            <h2 id="scoring-picker-title">¿Qué quieres calificar?</h2>
            <p>Fichas completas en esta jornada</p>
          </div>
          <div className="phase-picker" role="group" aria-labelledby="scoring-picker-title">
            <button type="button" aria-pressed={!show} onClick={() => selectContest(paradeContestId)}>
              <span className="stat-icon stat-blue"><Flag size={19} aria-hidden="true" /></span>
              <span className="phase-picker-copy">
                <strong>Desfile</strong>
                <small>Uniforme, Embajador Cultural, Pareja Deportiva y Pancarta</small>
                <ScoringProgress saved={countOn - showSaved} expected={coverage.perJuror - showLineup.length} />
              </span>
            </button>
            <button type="button" aria-pressed={show} onClick={() => selectContest("show")}>
              <span className="stat-icon stat-gold"><Sparkles size={19} aria-hidden="true" /></span>
              <span className="phase-picker-copy">
                <strong>Show Artístico</strong>
                <small>Una ficha por presentación</small>
                <ScoringProgress saved={showSaved} expected={showLineup.length} />
              </span>
            </button>
          </div>
          {!show && (
            <div className="rubric-tabs" role="group" aria-label="Certamen del desfile">
              {paradeLineups.map(({ contest: item, entries }) => (
                <button type="button" key={item.id} aria-pressed={item.id === contestId} onClick={() => selectContest(item.id)}>
                  <span>{contestLabel(item)}</span>
                  <ScoringProgress
                    saved={coverage.sheets.filter((sheet) => sheet.contest === item.id).length}
                    expected={entries.length}
                  />
                </button>
              ))}
            </div>
          )}
        </section>
        <div className="score-layout">
          <aside className="panel delegation-picker">
            <div className="panel-heading"><div><h2>{show ? "Presentaciones" : "Delegaciones"}</h2><p>Avance en {contest.name}</p></div></div>
            {JORNADAS[day].levels.map((level) => (
              <div className="delegation-level" key={level}>
                <h3 className="eyebrow">Nivel {level}</h3>
                {lineup.filter((item) => item.level === level).map((item) => {
                  const itemKey = sheetKey(juror, item.code, contestId);
                  const draft = drafts[itemKey];
                  const saved = !draft && getSheet(state, juror, item.code, contestId);
                  const incomplete = state.incompleteSheets?.[itemKey];
                  const status = draft ? draftStatus[draft.status] : saved ? "Completado" : incomplete ? "Faltan criterios" : "Pendiente";
                  return (
                    <button type="button" key={item.code} aria-pressed={item.code === entry.code}
                      onClick={() => selectEntry(item)}>
                      <EntryFlags entry={item} />
                      <span><strong>{item.country}</strong><small>{item.course}</small></span>
                      <span className={saved ? "delegation-status delegation-saved" : "delegation-status"}>
                        {saved && <Check size={14} aria-hidden="true" />}{status}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </aside>
          <section className="panel score-card">
            <div className="score-delegation">
              <EntryFlags entry={entry} />
              <div><h2>{entry.country}</h2><p>{entry.course} · Nivel {entry.level}</p></div>
            </div>
            <ScoreEditor entry={entry} contest={contest} sheet={getSheet(state, juror, entry.code, contestId)}
              incomplete={state.incompleteSheets?.[key]} draft={drafts[key]} setDraft={updateDraft} locked={locked} headingRef={heading} />
            {(previousContest || next) && (
              <nav className="score-navigation" aria-label="Navegar entre fichas">
                {previousContest && (
                  <button className="button button-secondary" type="button"
                    onClick={() => { focusSheet.current = true; selectContest(previousContest.id); }}>
                    <ArrowLeft size={16} aria-hidden="true" /> Anterior: {contestLabel(previousContest)}
                  </button>
                )}
                {next && (
                  <button className="button button-secondary score-forward" type="button" onClick={() => {
                    focusSheet.current = true;
                    if (nextDelegation) setCode(next.delegation.code);
                    selectContest(next.contest.id);
                  }}>
                    {nextDelegation ? `Siguiente delegación: ${next.delegation.country}` : `Siguiente: ${contestLabel(next.contest)}`}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}
              </nav>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function ScoringProgress({ saved, expected }: { saved: number; expected: number }) {
  const complete = saved === expected;
  return (
    <span className="scoring-progress" data-complete={complete || undefined}>
      <span className="sr-only">{saved} de {expected} fichas completas{complete ? ". Completo." : "."}</span>
      <span className="scoring-progress-meter" aria-hidden="true">
        <ProgressBar value={saved} max={expected} label="Fichas completas" />
        <span className="scoring-progress-count">
          {complete && <Check size={13} />}
          {saved}/{expected}
        </span>
      </span>
    </span>
  );
}

function ScoreEditor({
  entry, contest, sheet, incomplete, draft, setDraft, locked, headingRef,
}: {
  entry: ContestEntry;
  contest: Contest;
  sheet?: Sheet;
  incomplete?: IncompleteSheet;
  draft?: Draft;
  setDraft: (draft: Omit<Draft, "status"> | null, delay?: number) => void;
  locked: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const stored = sheet ?? incomplete;
  const scores = draft?.scores ?? stored?.scores ?? contest.criteria.map(() => null);
  const points = scores.filter((score): score is number => score !== null);
  const saving = draft?.status === "saving";
  const stale = Boolean(draft && !saving && draft.version !== (stored?.version ?? null));
  const max = maxScore(contest);
  const badge = draft ? draftStatus[draft.status] : sheet ? "Guardada" : incomplete ? "Faltan criterios" : "Pendiente";

  function choose(index: number, score: number) {
    const removing = scores[index] === score;
    if (removing && sheet && !window.confirm(
      `¿Quitar el puntaje de «${contest.criteria[index].name}»?\n\nLa ficha quedará incompleta y dejará de contar en los resultados hasta que vuelvas a completarla.`,
    )) return;
    const next = [...scores];
    next[index] = removing ? null : score;
    if (stored && next.every((value, index) => value === stored.scores[index])) {
      setDraft(null);
      return;
    }
    setDraft({ scores: next, version: stored?.version ?? null }, removing ? 0 : 300);
  }

  return (
    <div className="rubric">
      <div className="rubric-heading">
        <ContestIcon contest={contest} />
        <div><h3 ref={headingRef} tabIndex={-1}>{contest.name}</h3><p>{contest.criteria.length} criterios · Máximo {max} puntos</p></div>
        <span role="status"><Badge tone={draft || !sheet ? "waiting" : "good"}>{badge}</Badge></span>
      </div>
      {contest.note && <p className="rubric-note">{contest.note}</p>}
      {entry.members.length > 1 && <p className="rubric-note">Califica la presentación en conjunto. Esta ficha cuenta una sola vez para ambos cursos.</p>}
      {!locked && <p className="score-hint">Los puntajes se guardan al marcarlos. Toca de nuevo un número marcado para quitarlo.</p>}
      <div className="criteria">
        {contest.criteria.map((criterion, index) => {
          const description = criterionGuidance[contest.id]?.[criterion.name];
          return (
            <div className="criterion-row" key={`${contest.id}:${criterion.name}`} role="group" aria-labelledby={`criterion-${index}`}
              aria-describedby={description ? `criterion-description-${index}` : undefined}>
              <div>
                <strong id={`criterion-${index}`}>{criterion.name}</strong>
                {description && <p id={`criterion-description-${index}`}>{description}</p>}
              </div>
              <div className="score-values">
                {Array.from({ length: criterion.max + 1 }, (_, score) => (
                  <button type="button" key={score} aria-label={`${criterion.name}: ${score} de ${criterion.max}`}
                    aria-pressed={scores[index] === score} disabled={locked || saving || stale} onClick={() => choose(index, score)}>
                    {score}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {stale && <p className="draft-warning" role="alert">Esta ficha cambió en otra sesión. Descarta el borrador para ver los puntos guardados.</p>}
      {!stale && draft?.status === "failed" && <p className="draft-warning" role="alert">No se guardaron los cambios. {draft.error}</p>}
      <div className="rubric-footer">
        <div>
          <span className="eyebrow">Subtotal{points.length > 0 && points.length !== scores.length ? " parcial" : ""}</span>
          <div className="score-total" aria-live="polite">{points.length ? total(points) : "—"} <span>/ {max} pts</span></div>
          {stored && <small>Último guardado: <time dateTime={stored.savedAt}>{stamp(stored.savedAt)}</time></small>}
        </div>
        <div className="rubric-actions">
          {!locked && !stale && draft?.status === "failed" && (
            <button type="button" className="button button-secondary"
              onClick={() => setDraft({ scores: draft.scores, version: draft.version })}>Reintentar guardado</button>
          )}
          {(stale || (locked && draft && !saving)) && (
            <button type="button" className="text-button" onClick={() => setDraft(null)}>Descartar borrador</button>
          )}
        </div>
      </div>
    </div>
  );
}
