import { Badge, ContestIcon, EntryFlags, PageIntro } from "./ui";
import { DAY_IDS, JORNADAS, contestEntries, contestsFor, delegationsFor, jurorsFor, maxScore, total, type DayId, type DemoState, type JurorId } from "@/lib/anavi/event";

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
      <PageIntro eyebrow="Guía para jurados y Coordinación" title="Reglas de calificación"
        description="Consulta qué evaluar, cómo se resuelven los empates y cuándo se validan los ganadores." />
      <section className="panel rules-highlight" aria-labelledby="rules-key">
        <h2 id="rules-key">Antes de calificar</h2>
        <ul>
          <li><strong>Mejor Pancarta y Embajador Cultural:</strong> cada certamen tiene un solo ganador en Primaria y uno en Secundaria. Cada jornada compara sus siete delegaciones, sin dividirlas por nivel.</li>
          {jointShows.map((entry) => <li key={entry.code}><strong>Show Artístico conjunto:</strong> {entry.members.map(({ country, course }) => `${course} (${country})`).join(" y ")}. Tienen una sola ficha por jurado y compiten por un reconocimiento del Nivel {entry.level}. En los cuatro certámenes del desfile se califican por separado.</li>)}
        </ul>
      </section>
      <section aria-labelledby="rules-contests">
        <h2 id="rules-contests">Certámenes y rúbricas</h2>
        <p>Hay {jornadas[0].awards} reconocimientos por jornada y {total(jornadas.map(({ awards }) => awards))} en total. Una delegación puede ganar varios certámenes. No hay campeón general por suma de categorías.</p>
        <div className="rules-rubrics">
          {contests.map((contest) => {
            const max = maxScore(contest);
            const scope = contest.scope === "jornada"
              ? "Un ganador en Primaria y uno en Secundaria"
              : contest.id === "pareja" ? "Una pareja ganadora por nivel (N1–N4)" : "Un ganador por nivel (N1–N4)";
            return (
              <article className="panel rules-card" key={contest.id}>
                <div className="rules-card-heading">
                  <ContestIcon contest={contest} />
                  <div>
                    <p className="eyebrow">{contest.id === "show" ? "Bloque artístico · Premio mayor" : "Desfile"}</p>
                    <h3>{contest.name}</h3>
                  </div>
                </div>
                <p><strong>{scope}</strong></p>
                <dl>
                  {contest.criteria.map((criterion) => (
                    <div key={criterion.name}><dt>{criterion.name}</dt><dd>0–{criterion.max} pts</dd></div>
                  ))}
                </dl>
                <Badge tone="info">{max} pts por jurado</Badge>
                <p><strong>Desempate, en orden:</strong> {contest.tieBreak.map((index) => contest.criteria[index].name).join(" → ")}.</p>
                {contest.note && <p>{contest.note}</p>}
                {contest.id === "embajador" && <p>Participa un padre, madre o representante cultural. El 40 % de matrícula anunciado no se asigna automáticamente; faltan definir el beneficiario y la vigencia.</p>}
                {contest.id === "pareja" && <p>Ambos integrantes de la pareja ganadora reciben la distinción.</p>}
                {contest.id === "show" && <p>Los ganadores se anuncian al final de cada jornada.</p>}
              </article>
            );
          })}
        </div>
      </section>
      <section className="panel rules-card" aria-labelledby="rules-results">
        <h2 id="rules-results">Cómo se calculan y validan los resultados</h2>
        <ol className="rules-steps">
          <li><strong>Puntuación.</strong> Cada jurado completa todos los criterios con puntos enteros. Su subtotal es la suma de los criterios y el resultado final es la suma de los subtotales de los jurados asignados.</li>
          <li><strong>Fichas pendientes.</strong> Si falta una ficha, el grupo queda incompleto. Los resultados parciales son internos y todavía no hay ganador.</li>
          <li><strong>Empates.</strong> Si el total coincide, compara la suma de los jurados en el primer criterio de desempate y continúa en el orden indicado. Si el empate persiste, Coordinación registra la decisión y el motivo con la edición bloqueada.</li>
          <li><strong>Guardado y validación.</strong> Al completar los criterios, la ficha se guarda automáticamente y cuenta en los resultados. Coordinación puede bloquear o habilitar la edición de la jornada. Para validar a los ganadores, deben estar guardadas todas las fichas y bloqueada la edición. Los ganadores validados se consultan en Resultados.</li>
        </ol>
      </section>
      <section aria-labelledby="rules-jurors">
        <h2 id="rules-jurors">Jurados por jornada</h2>
        <p>Cada resultado suma únicamente las calificaciones de los jurados asignados a esa jornada.</p>
        <div className="rules-rubrics">
          {jornadas.map(({ id: day, panel }) => (
            <article className="panel rules-card" key={day}>
              <h3>{JORNADAS[day].name}</h3>
              <ul className="rules-jurors">
                {panel.map((juror) => (
                  <li key={juror.id}>
                    <strong>{juror.name}</strong>
                    {jurorBios[day][juror.id] && <p>{jurorBios[day][juror.id]}</p>}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
      <section aria-labelledby="rules-days">
        <h2 id="rules-days">Jornadas y delegaciones</h2>
        <p>Los cursos unificados como una delegación se califican juntos. Las delegaciones se agrupan en estos niveles:</p>
        <div className="rules-rubrics">
          {jornadas.map(({ id, name, levels, delegations, sheets, panel }) => (
            <article className="panel rules-card" key={id}>
              <h3>{name}</h3>
              <Badge tone="info">{sheets} fichas por jurado · {sheets * panel.length} en total</Badge>
              {levels.map((level) => (
                <div key={level}>
                  <h4 className="eyebrow">Nivel {level}</h4>
                  <ul className="rules-delegations">
                    {delegations.filter((delegation) => delegation.level === level).map((delegation) => (
                      <li key={delegation.code}>
                        <EntryFlags entry={{ ...delegation, members: [delegation] }} />
                        <span><strong>{delegation.country}</strong> · {delegation.course}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
