import { AlertTriangle, ChevronDown, Medal, Trophy } from "lucide-react";
import { contestsFor, jurorsFor, maxScore, total, type ContestId, type DayId, type DayState, type DemoState } from "@/lib/anavi/event";
import { compareResults, type ResultGroup } from "@/lib/anavi/results";
import { Badge, ContestIcon, EntryFlags, type Actions } from "./ui";

export function AdminResults({
  state, day, dayState, groups, contest, setContest, busy, perform,
}: Actions & {
  state: DemoState;
  day: DayId;
  dayState: DayState;
  groups: ResultGroup[];
  contest: ContestId;
  setContest: (contest: ContestId) => void;
}) {
  return (
    <div className="panel-stack">
      <div className="contest-picker" role="group" aria-label="Certamen de resultados">
        {contestsFor(state).map((item) => (
          <button type="button" key={item.id} aria-pressed={contest === item.id} onClick={() => setContest(item.id)}>
            <ContestIcon contest={item} /> {item.shortName}
          </button>
        ))}
      </div>
      {groups.filter((group) => group.contest.id === contest).map((group) => (
        <ResultCard key={group.id} day={day} dayState={dayState} panel={jurorsFor(day, state)} group={group} busy={busy} perform={perform} />
      ))}
    </div>
  );
}

function ResultCard({ day, dayState, panel, group, busy, perform }: Pick<Actions, "busy" | "perform"> & {
  day: DayId; dayState: DayState; panel: ReturnType<typeof jurorsFor>; group: ResultGroup;
}) {
  const { contest, rows, winner, tieCriterion, resolution } = group;
  const max = maxScore(contest);
  const tied = group.tied.length > 1;
  const validated = Boolean(dayState.validatedAt);
  const title = !group.complete ? "Incompleto" : !winner ? "Empate pendiente" : validated ? "Validado" : "Provisional";
  const criterionIndex = contest.criteria.findIndex((criterion) => criterion.name === tieCriterion);
  const rowLabel = contest.id === "show" ? "Presentación" : "Delegación";
  return (
    <section className="panel result-card">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Por {contest.scope} · {group.label}</p>
          <h2>{contest.name}</h2>
          {contest.scope === "jornada" && <p>Un solo ganador entre las {rows.length} delegaciones de {group.label}.</p>}
        </div>
        <Badge tone={!group.complete || !winner ? "waiting" : validated ? "good" : "info"}>{title}</Badge>
      </div>
      {!group.complete ? (
        <div className="result-callout callout-waiting">
          <AlertTriangle size={19} aria-hidden="true" />
          <p>Quedan <strong>{group.missing} fichas por guardar</strong>. Los puntajes son parciales.</p>
        </div>
      ) : winner ? (
        <div className={`result-callout ${validated ? "callout-good" : "callout-info"}`}>
          <Trophy size={20} aria-hidden="true" />
          <div>
            <p>{validated ? "Ganador: " : "Líder provisional: "}<strong>{winner.entry.country}</strong> · {winner.entry.course} · {winner.sum} pts</p>
            {tieCriterion && (
              <small>Desempate por {tieCriterion}: {winner.criteria[criterionIndex]} puntos frente a {rows[1].criteria[criterionIndex]} de {rows[1].entry.country}.</small>
            )}
            {resolution && <small>Decisión de Coordinación: {resolution.reason}</small>}
          </div>
        </div>
      ) : (
        <div className="result-callout callout-waiting">
          <AlertTriangle size={19} aria-hidden="true" />
          <div>
            <strong>Empate pendiente de resolución</strong>
            <p>{group.tied.map(({ entry }) => entry.country).join(", ")} igualan en puntos y criterios de desempate.</p>
            {!dayState.closedAt && <small>Bloquea la edición para registrar una decisión.</small>}
          </div>
        </div>
      )}
      <div className="table-scroll">
        <table className="data-table result-table">
          <thead>
            <tr><th>Pos.</th><th>{rowLabel}</th>
              {panel.map((juror) => <th key={juror.id} scope="col" className="numeric juror-column">{juror.name}</th>)}
              <th className="numeric">Total / {max * panel.length}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const rank = group.complete ? rows.findIndex((candidate) => compareResults(contest, candidate, row) === 0) + 1 : null;
              return (
                <tr key={row.entry.code} className={winner === row ? "winner-row" : ""}>
                  <td>{rank ?? "—"}</td>
                  <th scope="row">
                    <span className="table-country"><EntryFlags entry={row.entry} /> {row.entry.country}
                      {contest.scope === "jornada" && <small>N{row.entry.level}</small>}
                      {row.entry.members.length > 1 && <small>Show conjunto</small>}
                      {validated && winner === row && <Medal size={17} aria-label="Ganador" />}
                    </span>
                    <span className="result-course">{row.entry.course}</span>
                  </th>
                  {row.sheets.map((sheet, index) => <td className="numeric" key={panel[index].id}>{sheet ? total(sheet.scores) : "—"}</td>)}
                  <td className="numeric"><strong>{row.sheets.some(Boolean) ? row.sum : "—"}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details className="tie-details">
        <summary><ChevronDown size={16} aria-hidden="true" /> Criterios de desempate y sumas</summary>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>{rowLabel}</th>{contest.tieBreak.map((index, order) => (
              <th key={index} className="numeric">{order + 1}. {contest.criteria[index].name}</th>
            ))}</tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.entry.code}><th scope="row">{row.entry.country}<span className="result-course">{row.entry.course}</span></th>
                {contest.tieBreak.map((index) => <td className="numeric" key={index}>{row.sheets.some(Boolean) ? row.criteria[index] : "—"}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </details>
      {tied && dayState.closedAt && !validated && <TieForm day={day} group={group} busy={busy} perform={perform} />}
    </section>
  );
}

function TieForm({ day, group, busy, perform }: Pick<Actions, "busy" | "perform"> & { day: DayId; group: ResultGroup }) {
  return (
    <form className="tie-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void perform({
        type: "resolve-tie", day, group: group.id,
        delegation: String(form.get("delegation")), reason: String(form.get("reason")),
      }, "Decisión de Coordinación guardada.");
    }}>
      <h3>Decisión de Coordinación</h3>
      <p>Elige una de las participaciones empatadas y deja constancia del motivo en la bitácora.</p>
      <div className="tie-form-fields">
        <label>{group.contest.id === "show" ? "Presentación" : "Delegación"}
          <select name="delegation" defaultValue={group.resolution?.delegation ?? ""} required>
            <option value="" disabled>Seleccionar</option>
            {group.tied.map(({ entry }) => <option key={entry.code} value={entry.code}>{entry.country}</option>)}
          </select>
        </label>
        <label>Motivo
          <input name="reason" placeholder="Acuerdo de Coordinación" defaultValue={group.resolution?.reason} maxLength={160} required />
        </label>
        <button type="submit" className="button button-primary" disabled={busy}>Guardar decisión</button>
      </div>
    </form>
  );
}
