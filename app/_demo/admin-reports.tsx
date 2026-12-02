import { ArrowDownToLine, Clock3, FileSpreadsheet, LockKeyhole, Printer, ShieldCheck, Trophy } from "lucide-react";
import { JORNADAS, JURORS, actorName, maxScore, total, type DayId, type DemoState } from "@/lib/anavi/event";
import type { ResultGroup } from "@/lib/anavi/results";
import { Badge, Flag, stamp } from "./ui";

export function downloadGrades(state: DemoState, day: DayId, groups: ResultGroup[]) {
  const headers = [
    "Jornada", "Nivel", "Delegación", "Código", "Curso", "Certamen", "Ámbito", "Jurado",
    "Criterio 1", "Puntos 1", "Criterio 2", "Puntos 2", "Criterio 3", "Puntos 3", "Criterio 4", "Puntos 4",
    "Subtotal jurado", "Máximo jurado", "Suma de jurados", "Máximo de la suma",
    "Estado de ficha", "Estado del grupo", "Último guardado (UTC)",
  ];
  const rows = groups.flatMap((group) => group.rows.map((row) => ({ group, row }))
    .flatMap(({ group, row }) => row.sheets.map((sheet, index) => {
      const { delegation } = row;
      const max = maxScore(group.contest);
      const criteria = Array.from({ length: 4 }, (_, criterion) => [
        group.contest.criteria[criterion]?.name ?? "", sheet?.scores[criterion] ?? "",
      ]).flat();
      const status = !group.complete ? "Incompleto" : !group.winner ? "Empate pendiente" : state.days[day].validatedAt ? "Validado" : "Provisional";
      return [
        JORNADAS[day].name, delegation.level, delegation.country, delegation.code, delegation.course,
        group.contest.name, group.label, JURORS[index].name, ...criteria,
        sheet ? total(sheet.scores) : "", max, row.sheets.some(Boolean) ? row.sum : "", max * JURORS.length,
        sheet ? "Guardada" : "Pendiente", status, sheet?.savedAt ?? "",
      ];
    })));
  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const download = document.createElement("a");
  download.href = url;
  download.download = `anavi-${day}-calificaciones.csv`;
  download.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminReports({ state, day, groups }: { state: DemoState; day: DayId; groups: ResultGroup[] }) {
  const validatedAt = state.days[day].validatedAt;
  const history = state.audit.filter((entry) => entry.day === day);
  return (
    <div className="panel-stack">
      <div className="report-cards">
        <section className="panel report-card">
          <span className="stat-icon stat-teal"><FileSpreadsheet size={20} aria-hidden="true" /></span>
          <h2>Calificaciones de {JORNADAS[day].name}</h2>
          <p>Incluye los puntos por criterio, jurado, certamen, nivel y delegación. El CSV se puede abrir en Excel.</p>
          <button type="button" className="button button-secondary" onClick={() => downloadGrades(state, day, groups)}>
            <ArrowDownToLine size={17} aria-hidden="true" /> Exportar CSV
          </button>
        </section>
        <section className="panel report-card">
          <span className="stat-icon stat-gold"><Trophy size={20} aria-hidden="true" /></span>
          <h2>Guion de premiación</h2>
          <p>{validatedAt ? "Los ocho reconocimientos están listos para el animador. Puedes imprimir el guion o guardarlo como PDF." :
            "Valida los ganadores de la jornada para habilitar el guion del animador."}</p>
          {validatedAt ? (
            <button type="button" className="button button-primary" onClick={() => window.print()}>
              <Printer size={17} aria-hidden="true" /> Imprimir o guardar PDF
            </button>
          ) : <Badge tone="waiting"><LockKeyhole size={14} aria-hidden="true" /> Pendiente de validación</Badge>}
        </section>
      </div>
      {validatedAt && (
        <section className="panel print-report" aria-label="Guion para el animador">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Olimpiadas ANAVI 2026–2027 · Demostración</p>
              <h2>Guion de premiación · {JORNADAS[day].name}</h2>
              <p>Sábado 05 de diciembre de 2026 · Validado el {stamp(validatedAt)}</p>
            </div>
            <Badge tone="good"><ShieldCheck size={15} aria-hidden="true" /> Validado</Badge>
          </div>
          <div className="award-list">
            {groups.map(({ id, contest, label, winner }) => winner && (
              <article key={id} className={`award ${contest.id === "show" ? "award-main" : ""}`}>
                <p className="eyebrow">{contest.name} · {label}</p>
                <h3><Flag delegation={winner.delegation} /> {winner.delegation.country}</h3>
                <p>{winner.delegation.course} · {winner.sum} puntos</p>
                <p>{contest.prize}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="panel activity">
        <div className="panel-heading"><div><h2>Bitácora de actividad</h2><p>Fecha, responsable y cambios de esta jornada.</p></div><Clock3 size={19} aria-hidden="true" /></div>
        {history.length ? (
          <ul>
            {history.map((entry) => (
              <li key={entry.id}>
                <time dateTime={entry.at}>{stamp(entry.at)}</time>
                <div><strong>{actorName(entry.actor)}</strong><p>{entry.detail}</p></div>
              </li>
            ))}
          </ul>
        ) : <p className="empty-note">Los próximos guardados y cambios de jornada aparecerán aquí.</p>}
      </section>
    </div>
  );
}
