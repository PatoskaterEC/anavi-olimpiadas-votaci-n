import { ArrowDown, ArrowRight, LockKeyhole, Mic, ShieldCheck } from "lucide-react";
import { JORNADAS, maxScore, type ContestId, type DayId, type DayState } from "@/lib/anavi/event";
import type { ResultGroup, ResultRow } from "@/lib/anavi/results";
import { Badge, ContestIcon, EntryFlags, stamp } from "./ui";

type WinningGroup = ResultGroup & { winner: ResultRow };

export function AdminWinners({ day, dayState, groups, expected, completed, openOverview, openResults }: {
  day: DayId;
  dayState: DayState;
  groups: ResultGroup[];
  expected: number;
  completed: number;
  openOverview: () => void;
  openResults: (contest?: ContestId) => void;
}) {
  const { closedAt, validatedAt } = dayState;
  const ready = groups.filter((group): group is WinningGroup => Boolean(group.winner));
  if (!closedAt || !validatedAt || !groups.length || ready.length !== groups.length) {
    const missing = expected - completed;
    const pendingTie = groups.find((group) => group.tied.length > 1 && !group.winner);
    const instruction = !expected ? "Asigna jurados en Coordinación para iniciar la jornada."
      : missing > 0 ? `Faltan ${missing} fichas completas. ${closedAt ? "Habilita la edición para que los jurados puedan terminarlas." : "Completa las calificaciones antes de anunciar."}`
      : !closedAt ? "Las fichas están completas. Bloquea la edición para revisar los resultados y validar la jornada."
      : pendingTie ? "Resuelve los empates pendientes en Resultados antes de validar."
      : "Revisa y valida los ganadores desde Edición y validación.";
    const reviewTie = closedAt && !missing && pendingTie;
    return (
      <section className="panel awards-lock" aria-labelledby="awards-lock-title">
        <span className="stat-icon stat-blue"><LockKeyhole size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="awards-lock-title">Resumen pendiente de validación</h2>
          <p>{instruction}</p>
          <button className="button button-secondary" type="button" onClick={reviewTie ? () => openResults(reviewTie.contest.id) : openOverview}>
            {reviewTie ? "Revisar empates" : "Ir a Vista general"} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const contests = [...new Set(ready.map(({ contest }) => contest))];
  const blocks = [
    { title: "Desfile", contests: contests.filter(({ id }) => id !== "show") },
    { title: "Show Artístico", contests: contests.filter(({ id }) => id === "show") },
  ];

  return (
    <div className="awards-board">
      <header className="awards-ready">
        <Mic size={23} aria-hidden="true" />
        <div><h2>Listo para anunciar · {JORNADAS[day].name}</h2><p>{ready.length} reconocimientos · Jornada validada el {stamp(validatedAt)}</p></div>
        <span className="awards-seal"><Badge tone="good"><ShieldCheck size={14} aria-hidden="true" /> Validada</Badge></span>
      </header>
      <nav className="awards-index" aria-label="Ir a un certamen">
        {contests.map(({ id, shortName }) => (
          <a key={id} href={`#ganadores-${id}`}>{shortName} <ArrowDown size={13} aria-hidden="true" /></a>
        ))}
      </nav>
      {blocks.filter(({ contests }) => contests.length).map(({ title, contests: blockContests }) => (
        <section className="awards-block" key={title}>
          <h2>{title}</h2>
          {blockContests.map((contest) => (
            <section className="panel awards-contest" key={contest.id} aria-labelledby={`ganadores-${contest.id}`}>
              <header><ContestIcon contest={contest} /><h3 id={`ganadores-${contest.id}`} tabIndex={-1}>{contest.name}</h3></header>
              <div className="awards-cues">
                {ready.filter((group) => group.contest === contest).map((group) => <WinnerCue key={group.id} group={group} />)}
              </div>
            </section>
          ))}
        </section>
      ))}
    </div>
  );
}

function WinnerCue({ group }: { group: WinningGroup }) {
  const { contest, winner, label, tieCriterion, resolution, rows } = group;
  const { entry, sum, sheets, criteria } = winner;
  const panelSize = sheets.length;
  const runnerUp = rows.find((row) => row !== winner);
  const tieIndex = contest.criteria.findIndex(({ name }) => name === tieCriterion);
  const margin = runnerUp ? sum - runnerUp.sum : 0;
  return (
    <article className="award-cue">
      <div className="award-winner">
        <div className="award-identity">
          <p className="eyebrow">{contest.scope === "jornada" ? `Por jornada · ${label}` : label}</p>
          <div className="award-name"><EntryFlags entry={entry} /><h4>{entry.country}</h4></div>
          <p>{entry.course}</p>
        </div>
        <div className="award-total"><strong>{sum}</strong><span>de {maxScore(contest) * panelSize} pts</span></div>
      </div>
      <div className="award-reason">
        {resolution ? (
          <><strong>Decisión de Coordinación</strong><p>El empate persistió tras aplicar los criterios. Motivo registrado: {resolution.reason}</p></>
        ) : tieIndex >= 0 && runnerUp ? (
          <><strong>Desempate por {tieCriterion}</strong><p>Igualó el total de {runnerUp.entry.country}, pero obtuvo {criteria[tieIndex]} pts en este criterio frente a {runnerUp.criteria[tieIndex]}.</p></>
        ) : runnerUp ? (
          <><strong>Mayor puntaje total</strong><p>Superó por {margin} {margin === 1 ? "punto" : "puntos"} a {runnerUp.entry.country}, que obtuvo {runnerUp.sum} pts.</p></>
        ) : (
          <><strong>Única participación</strong><p>Completó la evaluación de todos los jurados del grupo.</p></>
        )}
      </div>
      <dl className="award-criteria" aria-label="Puntajes por criterio">
        {contest.criteria.map(({ name, max }, index) => (
          <div key={index} className={index === tieIndex ? "award-criterion-decisive" : undefined}>
            <dt>{name}</dt><dd>{criteria[index]} / {max * panelSize} pts</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
