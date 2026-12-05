import { ArrowRight, Check, ClipboardCheck, LockKeyhole, Save, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  CONTESTS, JORNADAS, actorName, contestEntries, dayCoverage, getSheet, jurorDays, maxScore, sheetKey, total,
  type Contest, type ContestEntry, type ContestId, type DayId, type DemoState, type JurorId, type Sheet,
} from "@/lib/anavi/event";
import { Badge, ContestIcon, DayPicker, EntryFlags, PageIntro, ProgressBar, TrackBanner, stamp, type Actions } from "./ui";

type Draft = { scores: (number | null)[]; version: number | null };
const paradeContests = CONTESTS.filter((contest) => contest.id !== "show");

type JurorProps = Actions & {
  state: DemoState;
  juror: JurorId;
  day: DayId;
  setDay: (day: DayId) => void;
  section: "score" | "progress";
  navigate: (section: "score" | "progress") => void;
};

export function JurorView({ state, juror, day, setDay, section, navigate, busy, ask, perform }: JurorProps) {
  const coverage = dayCoverage(state, day);
  const [code, setCode] = useState(coverage.delegations[0].code);
  const [contestId, setContest] = useState<ContestId>("uniforme");
  const [drafts, setDrafts] = useState<Partial<Record<string, Draft>>>({});

  const contest = CONTESTS.find((item) => item.id === contestId)!;
  const dayState = state.days[day];
  const confirmedAt = dayState.confirmed[juror];
  const locked = Boolean(dayState.closedAt || confirmedAt);
  const show = contestId === "show";
  const paradeLineup = contestEntries("uniforme", day);
  const showLineup = contestEntries("show", day);
  const showEntry = showLineup.find((item) => item.members.some((member) => member.code === code))!;
  const entry = show ? showEntry : paradeLineup.find((item) => item.code === code)!;
  const key = sheetKey(juror, entry.code, contestId);
  const lineup = show ? showLineup : paradeLineup;
  const activeContests = show ? [contest] : paradeContests;
  const countSaved = (entryCode: string, contests: readonly Contest[]) =>
    contests.filter(({ id }) => getSheet(state, juror, entryCode, id)).length;
  const countOn = coverage.sheets.length;
  const showDone = Boolean(getSheet(state, juror, showEntry.code, "show"));

  function updateDraft(draft: Draft | null) {
    setDrafts((current) => {
      const next = { ...current };
      if (draft) next[key] = draft;
      else delete next[key];
      return next;
    });
  }

  return (
    <>
      {section === "score" ? (
        <TrackBanner title="Mesa del jurado" description={`${actorName(juror)} · Selecciona una delegación y califica cada criterio.`} />
      ) : (
        <PageIntro eyebrow={actorName(juror)} title="Mi avance" description="Revisa las fichas guardadas y confirma tu hoja digital cuando esté completa." />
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
          {dayState.closedAt ? "Coordinación cerró esta jornada. Tus fichas están disponibles para consulta." :
            `Confirmaste tu hoja el ${stamp(confirmedAt!)}. Coordinación puede reabrirla si necesitas corregirla.`}
        </div>
      )}
      {section === "score" ? (
        <div className="score-layout">
          <aside className="panel delegation-picker">
            <div className="panel-heading"><div><h2>{show ? "Presentaciones" : "Delegaciones"}</h2><p>Orden del programa</p></div></div>
            {JORNADAS[day].levels.map((level) => (
              <div className="delegation-level" key={level}>
                <h3 className="eyebrow">Nivel {level}</h3>
                {lineup.filter((item) => item.level === level).map((item) => (
                  <button type="button" key={item.code} aria-pressed={item.code === entry.code}
                    onClick={() => { if (item.code !== entry.code) setCode(item.members[0].code); }}>
                    <EntryFlags entry={item} />
                    <span><strong>{item.country}</strong><small>{item.course}</small></span>
                    <span className="delegation-count" title="Fichas guardadas">{countSaved(item.code, activeContests)}/{activeContests.length}</span>
                  </button>
                ))}
              </div>
            ))}
          </aside>
          <section className="panel score-card">
            <div className="score-delegation">
              <EntryFlags entry={entry} />
              <div><h2>{entry.country}</h2><p>{entry.course} · Nivel {entry.level}</p></div>
            </div>
            <div className="phase-picker" role="group" aria-label="Bloque de evaluación">
              <button type="button" aria-pressed={!show} onClick={() => { if (show) setContest("uniforme"); }}>
                Desfile <span>{countSaved(code, paradeContests)}/{paradeContests.length}</span>
              </button>
              <button type="button" aria-pressed={show} onClick={() => setContest("show")}>
                <Sparkles size={16} aria-hidden="true" />
                {showEntry.members.length > 1 ? "Show artístico conjunto" : "Show artístico"} <span>{Number(showDone)}/1</span>
              </button>
            </div>
            {!show && (
              <div className="rubric-tabs" role="group" aria-label="Certamen del desfile">
                {paradeContests.map((item) => (
                  <button type="button" key={item.id} aria-pressed={item.id === contestId} onClick={() => setContest(item.id)}>
                    {item.shortName}{getSheet(state, juror, code, item.id) && <Check size={15} aria-label="Guardado" />}
                  </button>
                ))}
              </div>
            )}
            <ScoreEditor entry={entry} contest={contest} sheet={getSheet(state, juror, entry.code, contestId)}
              draft={drafts[key]} setDraft={updateDraft} locked={locked} busy={busy} perform={perform} />
          </section>
        </div>
      ) : (
        <div className="panel-stack">
          <section className="panel juror-summary">
            <div className="summary-main">
              <span className="stat-icon stat-teal"><ClipboardCheck size={22} aria-hidden="true" /></span>
              <div>
                <h2>{countOn} de {coverage.perJuror} fichas guardadas</h2>
                <p>{confirmedAt ? "Confirmaste tu hoja digital." : countOn === coverage.perJuror
                  ? "Tu hoja está lista para confirmar." : `Quedan ${coverage.perJuror - countOn} fichas por calificar.`}</p>
              </div>
            </div>
            <ProgressBar value={countOn} max={coverage.perJuror} label="Fichas guardadas de mi hoja" />
            {Object.keys(drafts).length > 0 && !locked && <p className="draft-warning">Guarda o descarta los borradores antes de confirmar.</p>}
            <button type="button" className="button button-primary"
              disabled={busy || locked || countOn !== coverage.perJuror || Object.keys(drafts).length > 0}
              onClick={() => ask({
                title: `¿Confirmar tu hoja de ${JORNADAS[day].name}?`,
                description: `Se enviarán tus ${coverage.perJuror} fichas a Coordinación. Para editar después de confirmar, solicita que reabran tu hoja.`,
                label: "Confirmar hoja",
                action: { type: "confirm-sheet", day },
                success: "Hoja digital confirmada.",
              })}>
              <Check size={18} aria-hidden="true" /> {confirmedAt ? "Hoja confirmada" : "Confirmar hoja"}
            </button>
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
                      return (
                        <button type="button" key={rubric.id} className={saved ? "review-saved" : ""}
                          aria-label={`${item.country}, ${rubric.name}: ${draft ? "Borrador" : saved ? `Guardada el ${stamp(saved.savedAt)}` : "Pendiente"}`}
                          onClick={() => { setCode(item.members[0].code); setContest(rubric.id); navigate("score"); }}>
                          {saved ? <Check size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}
                          <span><strong>{rubric.shortName}</strong><small>{draft ? "Borrador sin guardar" : saved ? stamp(saved.savedAt) : "Pendiente"}</small></span>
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

function ScoreEditor({
  entry, contest, sheet, draft, setDraft, locked, busy, perform,
}: Pick<Actions, "busy" | "perform"> & {
  entry: ContestEntry;
  contest: Contest;
  sheet?: Sheet;
  draft?: Draft;
  setDraft: (draft: Draft | null) => void;
  locked: boolean;
}) {
  const scores = draft?.scores ?? sheet?.scores ?? contest.criteria.map(() => null);
  const points = scores.filter((score): score is number => score !== null);
  const stale = Boolean(draft && draft.version !== (sheet?.version ?? null));
  const max = maxScore(contest);
  const badge = draft ? "Sin guardar" : sheet ? "Guardada" : "Pendiente";

  function choose(index: number, score: number) {
    const next = [...scores];
    next[index] = score;
    if (sheet && next.every((value, index) => value === sheet.scores[index])) {
      setDraft(null);
      return;
    }
    setDraft({ scores: next, version: sheet?.version ?? null });
  }

  async function save() {
    if (!draft || points.length !== contest.criteria.length || stale) return;
    const saved = await perform({
      type: "save", delegation: entry.code, contest: contest.id, scores: points, version: draft.version,
    }, `Calificación guardada · ${entry.country}.`);
    if (saved) setDraft(null);
  }

  return (
    <div className="rubric">
      <div className="rubric-heading">
        <ContestIcon contest={contest} />
        <div><h3>{contest.name}</h3><p>{contest.criteria.length} criterios · Máximo {max} puntos</p></div>
        <Badge tone={draft || !sheet ? "waiting" : "good"}>{badge}</Badge>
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
                  aria-pressed={scores[index] === score} disabled={locked || busy || stale} onClick={() => choose(index, score)}>
                  {score}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {stale && <p className="draft-warning" role="alert">Esta ficha cambió en otro dispositivo. Descarta el borrador para ver los puntos guardados.</p>}
      <div className="rubric-footer">
        <div>
          <span className="eyebrow">Subtotal{points.length > 0 && points.length !== scores.length ? " parcial" : ""}</span>
          <div className="score-total" aria-live="polite">{points.length ? total(points) : "—"} <span>/ {max} pts</span></div>
          {sheet && <small>Último guardado: <time dateTime={sheet.savedAt}>{stamp(sheet.savedAt)}</time></small>}
        </div>
        <div className="rubric-actions">
          {draft && <button type="button" className="text-button" disabled={busy} onClick={() => setDraft(null)}>Descartar borrador</button>}
          <button type="button" className="button button-primary" onClick={save}
            disabled={busy || locked || stale || !draft || points.length !== contest.criteria.length}>
            <Save size={18} aria-hidden="true" /> {busy ? "Guardando…" : "Guardar calificación"}
          </button>
        </div>
      </div>
    </div>
  );
}
