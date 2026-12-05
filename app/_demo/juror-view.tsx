import { ArrowRight, Check, ClipboardCheck, Flag, LockKeyhole, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  CONTESTS, JORNADAS, actorName, contestEntries, dayCoverage, getSheet, jurorDays, maxScore, sheetKey, total,
  type Contest, type ContestEntry, type ContestId, type DayId, type DemoState, type JurorId, type Sheet,
} from "@/lib/anavi/event";
import type { Draft, useAutosave } from "./autosave";
import { Badge, ContestIcon, DayPicker, EntryFlags, PageIntro, ProgressBar, stamp } from "./ui";

const paradeContests = CONTESTS.filter((contest) => contest.id !== "show");
const draftStatus = { incomplete: "Faltan criterios", queued: "Guardando…", saving: "Guardando…", failed: "Sin guardar" } as const;

export type ScoringSelection = {
  contestId: ContestId;
  paradeContestId: Exclude<ContestId, "show">;
};

type JurorProps = {
  state: DemoState;
  juror: JurorId;
  day: DayId;
  setDay: (day: DayId) => void;
  section: "score" | "progress";
  navigate: (section: "score" | "progress") => void;
  autosave: ReturnType<typeof useAutosave>;
  scoring: ScoringSelection;
  selectContest: (contest: ContestId) => void;
};

export function JurorView({ state, juror, day, setDay, section, navigate, autosave, scoring, selectContest }: JurorProps) {
  const coverage = dayCoverage(state, day);
  const [code, setCode] = useState(coverage.delegations[0].code);
  const { drafts, update } = autosave;

  const { contestId, paradeContestId } = scoring;
  const contest = CONTESTS.find((item) => item.id === contestId)!;
  const dayState = state.days[day];
  const locked = Boolean(dayState.closedAt);
  const show = contestId === "show";
  const paradeLineup = contestEntries("uniforme", day);
  const showLineup = contestEntries("show", day);
  const showEntry = showLineup.find((item) => item.members.some((member) => member.code === code))!;
  const entry = show ? showEntry : paradeLineup.find((item) => item.code === code)!;
  const key = sheetKey(juror, entry.code, contestId);
  const lineup = show ? showLineup : paradeLineup;
  const countOn = coverage.sheets.length;
  const showSaved = coverage.sheets.filter((sheet) => sheet.contest === "show").length;

  function updateDraft(draft: Omit<Draft, "status"> | null, delay = 0) {
    update(juror, key, { delegation: entry.code, contest: contestId }, draft, delay);
  }

  return (
    <>
      {section === "score" ? (
        <PageIntro eyebrow={actorName(juror)} title="Mesa del jurado" description="Elige qué quieres calificar y luego selecciona a quién vas a evaluar." />
      ) : (
        <PageIntro eyebrow={actorName(juror)} title="Mi avance" description="Revisa qué fichas ya se guardaron y cuáles te faltan." />
      )}
      <div className="section-toolbar">
        <DayPicker day={day} onChange={setDay} days={jurorDays(juror)} />
        {section === "score" && (
          <button type="button" className="button button-secondary" onClick={() => navigate("progress")}>
            <ClipboardCheck size={18} aria-hidden="true" /> Mi avance <span className="button-count">{countOn}/{coverage.perJuror}</span>
          </button>
        )}
      </div>
      {locked && (
        <div className="lock-notice"><LockKeyhole size={18} aria-hidden="true" />
          Coordinación bloqueó la edición de esta jornada. Puedes consultar tus fichas guardadas.
        </div>
      )}
      {section === "score" ? (
        <div className="panel-stack">
          <section className="panel scoring-picker" aria-labelledby="scoring-picker-title">
            <div className="panel-heading">
              <h2 id="scoring-picker-title">¿Qué quieres calificar?</h2>
              <p>Fichas guardadas en esta jornada</p>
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
                {paradeContests.map((item) => (
                  <button type="button" key={item.id} aria-pressed={item.id === contestId} onClick={() => selectContest(item.id)}>
                    <span>{item.id === "embajador" ? "Embajador Cultural" : item.shortName}</span>
                    <ScoringProgress
                      saved={coverage.sheets.filter((sheet) => sheet.contest === item.id).length}
                      expected={contestEntries(item.id, day).length}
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
                    const draft = drafts[sheetKey(juror, item.code, contestId)];
                    const saved = !draft && getSheet(state, juror, item.code, contestId);
                    const status = draft ? draftStatus[draft.status] : saved ? "Guardada" : "Pendiente";
                    return (
                      <button type="button" key={item.code} aria-pressed={item.code === entry.code}
                        onClick={() => { if (item.code !== entry.code) setCode(item.members[0].code); }}>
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
                draft={drafts[key]} setDraft={updateDraft} locked={locked} />
            </section>
          </div>
        </div>
      ) : (
        <div className="panel-stack">
          <section className="panel juror-summary">
            <div className="summary-main">
              <span className="stat-icon stat-teal"><ClipboardCheck size={22} aria-hidden="true" /></span>
              <div>
                <h2>{countOn} de {coverage.perJuror} fichas guardadas</h2>
                <p>{countOn === coverage.perJuror
                  ? "Todas tus fichas están guardadas." : `Quedan ${coverage.perJuror - countOn} fichas por completar y guardar.`}</p>
              </div>
            </div>
            <ProgressBar value={countOn} max={coverage.perJuror} label="Fichas guardadas de mi hoja" />
          </section>
          <section className="panel">
            <div className="panel-heading"><div><h2>Mis fichas</h2><p>Abre un certamen para consultar o editar su calificación.</p></div></div>
            <div className="sheet-review">
              {coverage.cards.map(({ entry: item, contests }) => (
                <div className="review-row" key={item.code}>
                  <div className="review-delegation"><EntryFlags entry={item} /><div><h3>{item.country}</h3><p>Nivel {item.level} · {item.course}</p></div></div>
                  <div className="review-sheets">
                    {contests.map((rubric) => {
                      const saved = getSheet(state, juror, item.code, rubric.id);
                      const draft = drafts[sheetKey(juror, item.code, rubric.id)];
                      const status = draft ? draftStatus[draft.status] : saved ? stamp(saved.savedAt) : "Pendiente";
                      return (
                        <button type="button" key={rubric.id} className={saved && !draft ? "review-saved" : ""}
                          aria-label={`${item.country}, ${rubric.name}: ${status}`}
                          onClick={() => { setCode(item.members[0].code); selectContest(rubric.id); navigate("score"); }}>
                          {saved && !draft ? <Check size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}
                          <span><strong>{rubric.shortName}</strong><small>{status}</small></span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function ScoringProgress({ saved, expected }: { saved: number; expected: number }) {
  const complete = saved === expected;
  return (
    <span className="scoring-progress" data-complete={complete || undefined}>
      <span className="sr-only">{saved} de {expected} fichas guardadas{complete ? ". Completo." : "."}</span>
      <span className="scoring-progress-meter" aria-hidden="true">
        <ProgressBar value={saved} max={expected} label="Fichas guardadas" />
        <span className="scoring-progress-count">
          {complete && <Check size={13} />}
          {saved}/{expected}
        </span>
      </span>
    </span>
  );
}

function ScoreEditor({
  entry, contest, sheet, draft, setDraft, locked,
}: {
  entry: ContestEntry;
  contest: Contest;
  sheet?: Sheet;
  draft?: Draft;
  setDraft: (draft: Omit<Draft, "status"> | null, delay?: number) => void;
  locked: boolean;
}) {
  const scores = draft?.scores ?? sheet?.scores ?? contest.criteria.map(() => null);
  const points = scores.filter((score): score is number => score !== null);
  const saving = draft?.status === "saving";
  const stale = Boolean(draft && !saving && draft.version !== (sheet?.version ?? null));
  const max = maxScore(contest);
  const badge = draft ? draftStatus[draft.status] : sheet ? "Guardada" : "Pendiente";

  function choose(index: number, score: number) {
    const next = [...scores];
    next[index] = score;
    if (sheet && next.every((value, index) => value === sheet.scores[index])) {
      setDraft(null);
      return;
    }
    setDraft({ scores: next, version: sheet?.version ?? null }, sheet ? 450 : 0);
  }

  return (
    <div className="rubric">
      <div className="rubric-heading">
        <ContestIcon contest={contest} />
        <div><h3>{contest.name}</h3><p>{contest.criteria.length} criterios · Máximo {max} puntos</p></div>
        <span role="status"><Badge tone={draft || !sheet ? "waiting" : "good"}>{badge}</Badge></span>
      </div>
      {contest.note && <p className="rubric-note">{contest.note}</p>}
      {entry.members.length > 1 && <p className="rubric-note">Califica la presentación en conjunto. Esta ficha cuenta una sola vez para ambos cursos.</p>}
      <div className="criteria">
        {contest.criteria.map((criterion, index) => (
          <div className="criterion-row" key={`${contest.id}:${criterion.name}`} role="group" aria-labelledby={`criterion-${index}`}>
            <div id={`criterion-${index}`}><strong>{criterion.name}</strong><small>De 0 a {criterion.max} puntos</small></div>
            <div className="score-values">
              {Array.from({ length: criterion.max + 1 }, (_, score) => (
                <button type="button" key={score} aria-label={`${criterion.name}: ${score} de ${criterion.max}`}
                  aria-pressed={scores[index] === score} disabled={locked || saving || stale} onClick={() => choose(index, score)}>
                  {score}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {stale && <p className="draft-warning" role="alert">Esta ficha cambió en otra sesión. Descarta el borrador para ver los puntos guardados.</p>}
      {!stale && draft?.status === "failed" && <p className="draft-warning" role="alert">No se guardaron los cambios. {draft.error}</p>}
      <div className="rubric-footer">
        <div>
          <span className="eyebrow">Subtotal{points.length > 0 && points.length !== scores.length ? " parcial" : ""}</span>
          <div className="score-total" aria-live="polite">{points.length ? total(points) : "—"} <span>/ {max} pts</span></div>
          {sheet && <small>Último guardado: <time dateTime={sheet.savedAt}>{stamp(sheet.savedAt)}</time></small>}
        </div>
        <div className="rubric-actions">
          {!locked && !draft && !sheet && <small>Se guarda al completar todos los criterios.</small>}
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
