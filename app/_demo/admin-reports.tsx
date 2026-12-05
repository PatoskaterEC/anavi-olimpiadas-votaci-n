import { ArrowDownToLine, Clock3, FileSpreadsheet } from "lucide-react";
import { JORNADAS, actorName, jurorsFor, maxScore, total, type DayId, type DemoState } from "@/lib/anavi/event";
import type { ResultGroup } from "@/lib/anavi/results";
import { stamp } from "./ui";

export function downloadGrades(state: DemoState, day: DayId, groups: ResultGroup[]) {
  const panel = jurorsFor(day, state);
  const criteriaCount = Math.max(4, ...groups.map(({ contest }) => contest.criteria.length));
  const headers = [
    "Jornada", "Nivel", "Delegación", "Código", "Curso", "Certamen", "Ámbito", "Jurado",
    ...Array.from({ length: criteriaCount }, (_, index) => [`Criterio ${index + 1}`, `Puntos ${index + 1}`]).flat(),
    "Subtotal jurado", "Máximo jurado", "Suma de jurados", "Máximo de la suma",
    "Estado de ficha", "Estado del grupo", "Último guardado (UTC)",
  ];
  const rows = groups.flatMap((group) => group.rows.map((row) => ({ group, row }))
    .flatMap(({ group, row }) => row.sheets.map((sheet, index) => {
      const { entry } = row;
      const max = maxScore(group.contest);
      const criteria = Array.from({ length: criteriaCount }, (_, criterion) => [
        group.contest.criteria[criterion]?.name ?? "", sheet?.scores[criterion] ?? "",
      ]).flat();
      const status = !group.complete ? "Incompleto" : !group.winner ? "Empate pendiente" : state.days[day].validatedAt ? "Validado" : "Provisional";
      return [
        JORNADAS[day].name, entry.level, entry.country, entry.code, entry.course,
        group.contest.name, group.label, panel[index].name, ...criteria,
        sheet ? total(sheet.scores) : "", max, row.sheets.some(Boolean) ? row.sum : "", max * panel.length,
        sheet ? "Guardada" : "Pendiente", status, sheet?.savedAt ?? "",
      ];
    })));
  const csv = [headers, ...rows].map((row) => row.map((cell) => {
    const text = String(cell);
    const prefix = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" : "";
    return `"${prefix}${text.replaceAll('"', '""')}"`;
  }).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const download = document.createElement("a");
  download.href = url;
  download.download = `anavi-${day}-calificaciones.csv`;
  download.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminReports({ state, day, groups }: { state: DemoState; day: DayId; groups: ResultGroup[] }) {
  const history = state.audit.filter((entry) => entry.day === day);
  return (
    <div className="panel-stack">
      <section className="panel report-card">
        <span className="stat-icon stat-teal"><FileSpreadsheet size={20} aria-hidden="true" /></span>
        <h2>Calificaciones de {JORNADAS[day].name}</h2>
        <p>Incluye los puntos por criterio, jurado, certamen, nivel y delegación. El CSV se puede abrir en Excel.</p>
        <button type="button" className="button button-secondary" onClick={() => downloadGrades(state, day, groups)}>
          <ArrowDownToLine size={17} aria-hidden="true" /> Exportar CSV
        </button>
      </section>
      <section className="panel activity">
        <div className="panel-heading"><div><h2>Bitácora de actividad</h2><p>Fecha, responsable y cambios de esta jornada.</p></div><Clock3 size={19} aria-hidden="true" /></div>
        {history.length ? (
          <ul>
            {history.map((entry) => (
              <li key={entry.id}>
                <time dateTime={entry.at}>{stamp(entry.at)}</time>
                <div><strong>{actorName(entry.actor, state)}</strong><p>{entry.detail}</p></div>
              </li>
            ))}
          </ul>
        ) : <p className="empty-note">Los próximos guardados y cambios de jornada aparecerán aquí.</p>}
      </section>
    </div>
  );
}
