import { ArrowDown, BookOpen, ChevronDown, ClipboardCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Badge, ContestIcon, EntryFlags } from "./ui";
import {
  DAY_IDS, JORNADAS, contestEntries, contestsFor, delegationsFor, jurorsFor, maxScore, total,
  type Contest, type ContestId, type DayId, type DemoState, type JurorId,
} from "@/lib/anavi/event";

const jurorBios: Record<DayId, Partial<Record<JurorId, string>>> = {
  primaria: {
    "rafa-jackson": "Bailarín e imitador profesional de Michael Jackson, con una amplia trayectoria artística y presentaciones nacionales e internacionales. Ha compartido escenarios con reconocidos artistas y participado en importantes espectáculos de danza.",
    "daniel-quinonez": "Licenciado en Danza, máster en Educación, artista y educador con 20 años de trayectoria. Director de la Escuela de Arte Danza y Sabor y docente del Conservatorio de Danza Raymond Maugé Thoniel.",
    "hector-garzon": "Actor y director teatral ecuatoriano con una destacada trayectoria en televisión y teatro. Interpretó a Rosendo Vera en la serie Mis adorables entenados.",
  },
  secundaria: {
    "rafa-jackson": "Bailarín e imitador profesional de Michael Jackson con experiencia en espectáculos y escenarios nacionales e internacionales.",
    "hector-garzon": "Actor y director teatral ecuatoriano, recordado por su participación en Mis adorables entenados y numerosas producciones de la televisión nacional.",
    "fabian-tapia": "Actor, cantante, bailarín y coreógrafo ecuatoriano. Ha participado en El Cholito, La pareja feliz y Los García. Su trayectoria combina la actuación, la música y la danza.",
  },
};

export function ScoringRules({ state }: { state?: DemoState }) {
  const contests = contestsFor(state);
  const [selected, setSelected] = useState<ContestId>("uniforme");
  const contest = contests.find(({ id }) => id === selected) ?? contests[0];
  const jointShows = contestEntries("show", undefined, state).filter((entry) => entry.members.length > 1);
  const jornadas = DAY_IDS.map((id) => ({
    ...JORNADAS[id],
    id,
    delegations: delegationsFor(id, state),
    panel: jurorsFor(id, state),
    sheets: total(contests.map((contest) => contestEntries(contest.id, id, state).length)),
    awards: total(contests.map((contest) => contest.scope === "jornada" ? 1 : JORNADAS[id].levels.length)),
  }));

  return (
    <div className="rules-guide">
      <header className="panel rules-cover">
        <div className="rules-cover-title">
          <span className="rules-cover-icon"><BookOpen size={26} aria-hidden="true" /></span>
          <div>
            <p className="eyebrow">Guía para jurados y Coordinación</p>
            <h1>Reglas de calificación</h1>
            <p>Consulta qué puntuar, cómo se decide cada reconocimiento y quién participa en cada jornada.</p>
          </div>
        </div>
        <nav className="rules-index" aria-label="En esta guía">
          <a href="#rubricas">Rúbricas <ArrowDown size={14} aria-hidden="true" /></a>
          <a href="#como-se-decide">Resultados y empates <ArrowDown size={14} aria-hidden="true" /></a>
          <a href="#jornadas">Jornadas y jurados <ArrowDown size={14} aria-hidden="true" /></a>
        </nav>
      </header>

      <div className="rules-quick">
        <section className="rules-note rules-note-score">
          <ClipboardCheck size={20} aria-hidden="true" />
          <div><h2>Cada puntaje se guarda al marcarlo</h2><p>Puedes retomar una ficha después. Solo las fichas con todos los criterios calificados cuentan en los resultados.</p></div>
        </section>
        {jointShows.map((entry) => (
          <section className="rules-note rules-note-show" key={entry.code}>
            <Sparkles size={20} aria-hidden="true" />
            <div>
              <h2>{entry.country}: un solo show</h2>
              <p>En Show Artístico, {entry.course} comparten una ficha del nivel {entry.level}. En Desfile se califican por separado.</p>
            </div>
          </section>
        ))}
      </div>

      <section className="rules-section" aria-labelledby="rubricas">
        <div className="rules-heading">
          <h2 id="rubricas" tabIndex={-1}>Rúbricas por certamen</h2>
          <p>Elige un certamen para ver sus criterios, el puntaje máximo y el orden de desempate.</p>
        </div>
        {contest ? <div className="panel rules-workbench">
          <div className="rules-picker">
            {[
              { name: "Desfile", items: contests.filter(({ id }) => id !== "show") },
              { name: "Bloque artístico", items: contests.filter(({ id }) => id === "show") },
            ].map(({ name, items }) => (
              <div key={name} className="rules-picker-group" role="group" aria-label={name}>
                <p className="eyebrow">{name}</p>
                <div className="rules-options">
                  {items.map((item) => (
                    <button key={item.id} type="button" aria-pressed={contest.id === item.id} aria-controls="rubrica-seleccionada"
                      onClick={() => setSelected(item.id)}>
                      <ContestIcon contest={item} />
                      <span>{item.id === "embajador" ? "Embajador Cultural" : item.shortName}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Rubric contest={contest} />
        </div> : <p>Aún no hay certámenes configurados.</p>}
      </section>

      <section className="rules-section" aria-labelledby="como-se-decide">
        <div className="rules-heading">
          <h2 id="como-se-decide" tabIndex={-1}>De la ficha al ganador</h2>
          <p>Una delegación puede ganar varios certámenes. No hay campeón general por suma de categorías.</p>
        </div>
        <ol className="panel rules-flow">
          <li><h3>Suma los puntajes</h3><p>Suma los criterios para obtener el subtotal de cada jurado. El resultado suma los subtotales del panel. Si falta alguna ficha del grupo, el resultado es parcial y todavía no hay ganador.</p></li>
          <li><h3>Aplica el desempate</h3><p>Si hay empate en el total, compara la suma de los jurados en cada criterio de desempate, en el orden que indica la rúbrica. Si persiste, Coordinación registra su decisión y el motivo con la edición bloqueada.</p></li>
          <li><h3>Valida los ganadores</h3><p>Coordinación valida cuando todas las fichas de la jornada están guardadas, la edición está bloqueada y no quedan empates. Los ganadores validados se consultan en Resultados.</p></li>
        </ol>
      </section>

      <section className="rules-section" aria-labelledby="jornadas">
        <div className="rules-heading">
          <h2 id="jornadas" tabIndex={-1}>Jornadas y jurados</h2>
          <p>Cada jornada tiene su propio panel. Los cursos que forman una sola delegación se califican juntos.</p>
        </div>
        <div className="rules-days">
          {jornadas.map(({ id, name, levels, delegations, sheets, panel, awards }) => (
            <article className="panel rules-day" key={id}>
              <header className="rules-day-head">
                <h3>{name}</h3>
                <p>{sheets} fichas por jurado · {sheets * panel.length} fichas para el panel</p>
                <Badge tone="info">{awards} reconocimientos</Badge>
              </header>
              <div className="rules-day-body">
                {levels.map((level) => (
                  <div key={level}>
                    <h4 className="eyebrow">Nivel {level}</h4>
                    <ul className="rules-delegations">
                      {delegations.filter((delegation) => delegation.level === level).map((delegation) => (
                        <li key={delegation.code}>
                          <EntryFlags entry={{ ...delegation, members: [delegation] }} />
                          <div><strong>{delegation.country}</strong><p>{delegation.course}</p></div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <div>
                  <h4 className="eyebrow">Panel de jurados</h4>
                  {panel.length ? (
                    <ul className="rules-jurors">
                      {panel.map(({ id: jurorId, name }) => {
                        const bio = jurorBios[id][jurorId];
                        return <li key={jurorId}>
                          {bio ? <details>
                            <summary>{name}<ChevronDown size={16} aria-hidden="true" /></summary>
                            <p>{bio}</p>
                          </details> : <span>{name}</span>}
                        </li>;
                      })}
                    </ul>
                  ) : <p>Aún no hay jurados asignados.</p>}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function Rubric({ contest }: { contest: Contest }) {
  const { id, name, scope, criteria, tieBreak, note } = contest;
  const recognition = {
    jornada: "Un ganador por jornada, sin dividir por niveles.",
    nivel: id === "pareja" ? "Una pareja ganadora por nivel." : "Un ganador por cada nivel.",
  }[scope];
  return (
    <section className="rules-sheet" id="rubrica-seleccionada" aria-labelledby="rubric-title">
      <div className="rules-sheet-head">
        <div>
          <p className="eyebrow">{id === "show" ? "Ficha de show artístico" : "Ficha de desfile"}</p>
          <h3 id="rubric-title" aria-live="polite">{name}</h3>
          <p>{recognition}</p>
        </div>
        <div className="rules-max"><strong>{maxScore(contest)} pts</strong><span>Máximo por jurado</span></div>
      </div>
      <div className="rules-sheet-body">
        <div>
          <h4>Criterios</h4>
          <dl className="rules-criteria">
            {criteria.map(({ name, max }, index) => (
              <div key={index}><dt>{name}</dt><dd>0–{max} pts</dd></div>
            ))}
          </dl>
        </div>
        {tieBreak.length > 0 && (
          <div className="rules-tiebreak">
            <h4>Orden de desempate</h4>
            <ol>{tieBreak.map((index) => <li key={index}>{criteria[index].name}</li>)}</ol>
          </div>
        )}
        {(note || id === "embajador" || id === "pareja" || id === "show") && (
          <div className="rules-sheet-notes">
            {note && <p>{note}</p>}
            {id === "embajador" && <p>Participa un padre, madre o representante cultural. El beneficio de matrícula del 40 % no se asigna automáticamente; aún faltan definir el beneficiario y la vigencia.</p>}
            {id === "pareja" && <p>Ambos integrantes de la pareja ganadora reciben la distinción.</p>}
            {id === "show" && <p>Los ganadores se anuncian al final de cada jornada.</p>}
          </div>
        )}
      </div>
    </section>
  );
}
