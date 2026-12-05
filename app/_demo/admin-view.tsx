import {
  ArrowDownToLine, ArrowRight, CheckCheck, ChevronRight, ClipboardList, Flag as FlagIcon, LockKeyhole,
  RotateCcw, ShieldCheck, Sparkles, Trophy, UsersRound, type LucideIcon,
} from "lucide-react";
import {
  CONTESTS, JORNADAS, JUROR_COUNT, contestEntries, dayCoverage, total,
  type ContestId, type DayId, type DemoState,
} from "@/lib/anavi/event";
import { resultGroups, type ResultGroup } from "@/lib/anavi/results";
import { AdminResults } from "./admin-results";
import { AdminReports, downloadGrades } from "./admin-reports";
import { Badge, ContestIcon, DayPicker, EntryFlags, PageIntro, ProgressBar, TrackBanner, stamp, type Actions } from "./ui";

export type AdminSection = "overview" | "delegations" | "results" | "reports";
type Coverage = ReturnType<typeof dayCoverage>;

type AdminProps = Actions & {
  state: DemoState;
  day: DayId;
  setDay: (day: DayId) => void;
  section: AdminSection;
  contest: ContestId;
  setContest: (contest: ContestId) => void;
  openResults: (contest?: ContestId) => void;
  openReports: () => void;
};

const sectionCopy = {
  delegations: { title: "Delegaciones", description: "Consulta los cursos, niveles y el avance de cada delegación en el orden del programa." },
  results: { title: "Resultados por certamen", description: "Revisa las sumas de los tres jurados y cómo se decide cada reconocimiento." },
  reports: { title: "Reportes de la jornada", description: "Descarga las calificaciones y consulta los cambios registrados por Coordinación y los jurados." },
};

export function AdminView({
  state, day, setDay, section, contest, setContest, openResults, openReports, busy, ask, perform,
}: AdminProps) {
  const coverage = dayCoverage(state, day);
  const groups = resultGroups(state, day);
  const dayState = state.days[day];
  const actions = { busy, ask, perform };
  return (
    <>
      {section === "overview" ? (
        <TrackBanner title="Panel de coordinación" description="Revisa el avance de las calificaciones y prepara la premiación de cada jornada." />
      ) : <PageIntro eyebrow="Coordinación" {...sectionCopy[section]} />}
      <div className="section-toolbar">
        <DayPicker day={day} onChange={setDay} />
        {section !== "reports" && (
          <button type="button" className="button button-secondary" onClick={() => downloadGrades(state, day, groups)}>
            <ArrowDownToLine size={17} aria-hidden="true" /> Exportar CSV
          </button>
        )}
      </div>
      {section === "overview" && (
        <>
          <div className="stats-grid">
            <Stat icon={ClipboardList} tone="blue" label="Fichas registradas" value={coverage.sheets.length}
              max={coverage.expected} detail={`${Math.round(coverage.sheets.length / coverage.expected * 100)} % de la jornada`} progress />
            <Stat icon={UsersRound} tone="teal" label="Hojas confirmadas" value={coverage.confirmed}
              max={coverage.jurors.length} detail="Jurados que enviaron su hoja" />
            <Stat icon={FlagIcon} tone="violet" label="Delegaciones" value={coverage.delegations.length}
              detail={`Niveles ${JORNADAS[day].levels.join(" y ")}`} />
            <Stat icon={Trophy} tone="gold" label="Reconocimientos" value={groups.length}
              detail={dayState.validatedAt ? "Ganadores validados" : "En esta jornada"} />
          </div>
          <div className="overview-grid">
            <ContestCoverage coverage={coverage} eventCount={Object.keys(state.sheets).length} onSelect={openResults} />
            <div className="panel-stack">
              <JurorCoverage day={day} coverage={coverage} closed={Boolean(dayState.closedAt)} {...actions} />
              <Workflow state={state} day={day} coverage={coverage} groups={groups}
                openResults={openResults} openReports={openReports} {...actions} />
            </div>
          </div>
        </>
      )}
      {section === "delegations" && <DelegationList day={day} coverage={coverage} />}
      {section === "results" && (
        <AdminResults key={day} day={day} dayState={dayState} groups={groups} contest={contest} setContest={setContest} {...actions} />
      )}
      {section === "reports" && <AdminReports state={state} day={day} groups={groups} />}
    </>
  );
}

function Stat({ icon: Icon, tone, label, value, max, detail, progress }: {
  icon: LucideIcon; tone: string; label: string; value: number; max?: number; detail: string; progress?: boolean;
}) {
  return (
    <section className="panel stat-card" aria-label={label}>
      <div className="stat-heading">
        <span className={`stat-icon stat-${tone}`}><Icon size={20} aria-hidden="true" /></span>
        <h2>{label}</h2>
      </div>
      <div className="stat-value">{value}{max && <span> / {max}</span>}</div>
      {progress && max && <ProgressBar value={value} max={max} label={label} />}
      <p>{detail}</p>
    </section>
  );
}

function ContestCoverage({ coverage, eventCount, onSelect }: {
  coverage: Coverage; eventCount: number; onSelect: (contest: ContestId) => void;
}) {
  const eventExpected = total(CONTESTS.map(({ id }) => contestEntries(id).length)) * JUROR_COUNT;
  return (
    <section className="panel contest-coverage">
      <div className="panel-heading">
        <div><h2>Avance por certamen</h2><p>Fichas guardadas por los tres jurados.</p></div>
        <span className="panel-kicker">{CONTESTS.length} certámenes</span>
      </div>
      <div className="coverage-table">
        <div className="coverage-header"><span>Certamen</span><span>Fichas guardadas</span></div>
        {CONTESTS.map((contest) => {
          const count = coverage.sheets.filter((sheet) => sheet.contest === contest.id).length;
          const expected = coverage.cards.filter(({ contests }) => contests.includes(contest)).length * coverage.jurors.length;
          return (
            <button type="button" className="coverage-row" key={contest.id}
              aria-label={`Ver resultados de ${contest.name}`} onClick={() => onSelect(contest.id)}>
              <span className="contest-name">
                <ContestIcon contest={contest} />
                <span><strong>{contest.name}</strong><small>{contest.id === "show" ? "Bloque artístico" : "Desfile"} · Por {contest.scope}</small></span>
              </span>
              <span className="coverage-meter">
                <ProgressBar value={count} max={expected} label={`Fichas de ${contest.name}`} />
                <span><strong>{count}</strong> / {expected}</span>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <div className="coverage-footer">
        <span>Avance de todo el evento</span>
        <span><strong>{eventCount}</strong> / {eventExpected} fichas</span>
      </div>
    </section>
  );
}

function JurorCoverage({ day, coverage, closed, busy, ask }: Actions & { day: DayId; coverage: Coverage; closed: boolean }) {
  return (
    <section className="panel juror-coverage">
      <div className="panel-heading"><div><h2>Hojas de jurados</h2><p>Una hoja digital por jurado.</p></div></div>
      <ul className="juror-list">
        {coverage.jurors.map((juror) => (
          <li key={juror.id} className="juror-coverage-row">
            <span className="juror-avatar" aria-hidden="true">{juror.initials}</span>
            <span className="juror-coverage-name">
              <strong>{juror.name}</strong>
              <small>{juror.count} / {coverage.perJuror} fichas{juror.confirmedAt && ` · ${stamp(juror.confirmedAt)}`}</small>
            </span>
            <Badge tone={juror.confirmedAt ? "good" : "waiting"}>
              {juror.confirmedAt ? "Confirmada" : juror.count === coverage.perJuror ? "Por confirmar" : "En curso"}
            </Badge>
            {juror.confirmedAt && !closed && (
              <button className="icon-button" type="button" disabled={busy} title={`Reabrir hoja de ${juror.name}`}
                aria-label={`Reabrir hoja de ${juror.name}`}
                onClick={() => ask({
                  title: `¿Reabrir la hoja de ${juror.name}?`,
                  description: "Se conservan sus fichas. El jurado podrá editar sus puntos y confirmar la hoja de nuevo.",
                  action: { type: "reopen-sheet", day, juror: juror.id },
                  label: "Reabrir hoja",
                  success: `Hoja de ${juror.name} reabierta.`,
                })}>
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Workflow({ state, day, coverage, groups, openResults, openReports, busy, ask }: Actions & {
  state: DemoState; day: DayId; coverage: Coverage; groups: ResultGroup[]; openResults: (contest?: ContestId) => void; openReports: () => void;
}) {
  const { closedAt, validatedAt } = state.days[day];
  const missing = coverage.expected - coverage.sheets.length;
  const pendingTie = groups.find((group) => group.tied.length > 1 && !group.winner);
  return (
    <section className="panel workflow">
      <div className="panel-heading">
        <div><h2>Cierre y validación</h2></div>
        <Badge tone={validatedAt ? "good" : "info"}>{validatedAt ? "Validada" : closedAt ? "Cerrada" : "En calificación"}</Badge>
      </div>
      <div className="workflow-body">
        {!closedAt ? (
          <>
            <p>{coverage.confirmed === coverage.jurors.length
              ? "Las tres hojas están confirmadas. Ya puedes cerrar la jornada."
              : "Las tres hojas deben estar completas y confirmadas para cerrar la jornada."}</p>
            <button className="button button-primary" type="button" disabled={busy || coverage.confirmed !== coverage.jurors.length}
              onClick={() => ask({
                title: `¿Cerrar la jornada de ${JORNADAS[day].name}?`,
                description: "Se bloqueará la edición de las calificaciones. Después podrás revisar y validar los ganadores.",
                action: { type: "close-day", day },
                label: "Cerrar jornada",
                success: "Jornada cerrada. Ya puedes revisar la validación.",
              })}>
              <LockKeyhole size={16} aria-hidden="true" /> Cerrar jornada
            </button>
          </>
        ) : (
          <>
            <p>{validatedAt
              ? `Ganadores validados el ${stamp(validatedAt)}. El guion de premiación está disponible.`
              : pendingTie
                ? "Hay empates pendientes. Registra una decisión de Coordinación en Resultados antes de validar."
                : "Las notas están bloqueadas. Valida los ganadores para habilitar el guion de premiación."}</p>
            {validatedAt ? (
              <button className="button button-primary" type="button" onClick={openReports}>
                <ArrowRight size={17} aria-hidden="true" /> Ver guion de premiación
              </button>
            ) : (
              <button className="button button-primary" type="button" disabled={busy}
                onClick={() => pendingTie ? openResults(pendingTie.contest.id) : ask({
                  title: `¿Validar los ${groups.length} ganadores de ${JORNADAS[day].name}?`,
                  description: "Se habilitará el guion para que Coordinación pueda compartirlo con el animador.",
                  action: { type: "validate", day },
                  label: "Validar ganadores",
                  success: "Ganadores validados. El guion está disponible en Reportes.",
                })}>
                <ShieldCheck size={17} aria-hidden="true" /> {pendingTie ? "Revisar empates" : "Validar ganadores"}
              </button>
            )}
            <button type="button" className="text-button" disabled={busy} onClick={() => ask({
              title: `¿Reabrir la jornada de ${JORNADAS[day].name}?`,
              description: "Se conservarán las fichas. Los jurados deberán confirmar sus hojas de nuevo y se retirarán los desempates manuales y el guion validado.",
              action: { type: "reopen-day", day },
              label: "Reabrir jornada",
              success: "Jornada reabierta. Los jurados pueden editar sus fichas.",
            })}><RotateCcw size={15} aria-hidden="true" /> Reabrir jornada</button>
          </>
        )}
      </div>
      {!closedAt && missing > 0 && (
        <div className="workflow-sample">
          <span className="eyebrow">Atajo de la demo</span>
          <button type="button" className="text-button" disabled={busy} onClick={() => ask({
            title: `¿Completar ${missing} fichas de ${JORNADAS[day].name}?`,
            description: "Se llenarán solo las fichas pendientes con puntos de ejemplo. Luego cambia a cada jurado para confirmar su hoja.",
            action: { type: "fill-sample", day },
            label: "Completar fichas",
            success: "Fichas de ejemplo guardadas. Confirma las hojas desde cada vista de jurado.",
          })}><Sparkles size={16} aria-hidden="true" /> Completar fichas de ejemplo</button>
        </div>
      )}
    </section>
  );
}

function DelegationList({ day, coverage }: { day: DayId; coverage: Coverage }) {
  return (
    <div className="panel-stack">
      {JORNADAS[day].levels.map((level) => {
        const delegations = coverage.delegations.filter((delegation) => delegation.level === level);
        return (
          <section className="panel" key={level}>
            <div className="panel-heading">
              <div><h2>Nivel {level}</h2><p>{JORNADAS[day].name} · {delegations.length} delegaciones</p></div>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Participante</th><th>Código</th><th>Curso</th><th>Fichas registradas</th></tr></thead>
                <tbody>
                  {coverage.cards.filter(({ entry }) => entry.level === level).map(({ entry, contests }) => {
                    const count = coverage.sheets.filter((sheet) => sheet.delegation === entry.code).length;
                    const max = contests.length * coverage.jurors.length;
                    return (
                      <tr key={entry.code}>
                        <th scope="row"><span className="table-country"><EntryFlags entry={entry} /> {entry.country}
                          {entry.members.length > 1 && <small>Show conjunto</small>}
                        </span></th>
                        <td className="table-code">{entry.code}</td>
                        <td>{entry.course}</td>
                        <td><span className="inline-coverage">
                          {count === max && <CheckCheck size={16} aria-label="Completa" />}
                          <span><strong>{count}</strong> / {max}</span>
                          <ProgressBar value={count} max={max} label={`Fichas de ${entry.country}`} />
                        </span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
