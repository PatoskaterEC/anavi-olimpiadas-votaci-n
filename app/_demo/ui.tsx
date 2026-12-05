import { useEffect, useRef, type ReactNode } from "react";
import {
  AR, BR, DE, EC, EG, ES, FR, GB_ENG, JP, MA, MX, NO, PT, US,
} from "country-flag-icons/react/3x2";
import { CalendarDays, Flag as FlagIcon, Globe2, Shirt, Sparkles, UsersRound } from "lucide-react";
import { DAY_IDS, JORNADAS, type Contest, type ContestEntry, type DayId, type Delegation, type DemoAction } from "@/lib/anavi/event";

const contestIcons = { uniforme: Shirt, embajador: Globe2, pareja: UsersRound, pancarta: FlagIcon, show: Sparkles };
const flags = { AR, BR, DE, EC, EG, ES, FR, "GB-ENG": GB_ENG, JP, MA, MX, NO, PT, US };

const dateTime = new Intl.DateTimeFormat("es-EC", {
  day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "America/Guayaquil",
});

export function stamp(value: string) {
  return dateTime.format(new Date(value));
}

function Flag({ delegation }: { delegation: Delegation }) {
  const CountryFlag = flags[delegation.flag as keyof typeof flags];
  return <span className="country-flag" aria-hidden="true"><CountryFlag /></span>;
}

export function EntryFlags({ entry }: { entry: ContestEntry }) {
  return (
    <span className="entry-flags">
      {entry.members.map((delegation) => <Flag key={delegation.code} delegation={delegation} />)}
    </span>
  );
}

export function ContestIcon({ contest }: { contest: Contest }) {
  const Icon = contestIcons[contest.id];
  return <span className={`contest-icon contest-${contest.id}`}><Icon aria-hidden="true" size={18} /></span>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "waiting" | "info" }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <span className="progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </span>
  );
}

export function DayPicker({ day, onChange, days = DAY_IDS }: { day: DayId; onChange: (day: DayId) => void; days?: DayId[] }) {
  return (
    <div className="day-picker">
      <span className="eyebrow">Jornada</span>
      <div className="segments" role="group" aria-label="Jornada">
        {days.map((id) => (
          <button type="button" key={id} aria-pressed={day === id} onClick={() => onChange(id)}>
            {JORNADAS[id].name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="page-intro">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}

export function TrackBanner({ title, description }: { title: string; description: string }) {
  return (
    <section className="track-banner">
      <svg className="track-art" viewBox="0 0 650 224" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        <path d="M227 263V142C227 59 294-8 377-8H670" fill="none" stroke="#4e65ac" strokeOpacity=".15" strokeWidth="231" />
        <g fill="none" stroke="#a8bfdc" strokeOpacity=".29" strokeWidth="1.5">
          <path d="M111 260V142C111-5 230-124 377-124H650" />
          <path d="M147 260V142C147 15 250-88 377-88H650" />
          <path d="M183 260V142C183 35 270-52 377-52H650" />
          <path d="M219 260V142C219 55 290-16 377-16H650" />
          <path d="M255 260V142C255 75 310 20 377 20H650" />
          <path d="M291 260V142C291 94 329 56 377 56H650" />
          <path d="M327 260V142C327 114 349 92 377 92H650" />
          <path d="M363 260V142C363 134 369 128 377 128H650" />
        </g>
        <path d="M255 224V142C255 75 310 20 377 20H650" fill="none" stroke="#4cbdc6" strokeOpacity=".7" strokeWidth="2" />
        <path d="M327 224V142C327 114 349 92 377 92H650" fill="none" stroke="#ffad6e" strokeOpacity=".8" strokeWidth="2" />
        <path d="M546 20V128m10-108v108" stroke="#e1e8ff" strokeOpacity=".25" strokeWidth="1.5" strokeDasharray="3 5" />
        <circle cx="427" cy="92" r="4" fill="#ffad6e" />
        <circle cx="474" cy="20" r="4" fill="#4cbdc6" />
      </svg>
      <div className="track-content">
        <span className="event-date"><CalendarDays size={14} aria-hidden="true" /> Sábado 05 dic · 2026</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </section>
  );
}

export type Confirmation = {
  title: string;
  description: string;
  label: string;
  action: DemoAction;
  success: string;
};

export type Actions = {
  busy: boolean;
  ask: (confirmation: Confirmation) => void;
  perform: (action: DemoAction, success: string) => Promise<boolean>;
};

export function ConfirmDialog({
  confirmation, busy, onCancel, onConfirm,
}: {
  confirmation: Confirmation;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-description"
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
    >
      <h2 id="confirm-title">{confirmation.title}</h2>
      <p id="confirm-description">{confirmation.description}</p>
      <div className="dialog-actions">
        <button type="button" className="button button-secondary" autoFocus onClick={onCancel} disabled={busy}>Cancelar</button>
        <button type="button" className="button button-primary" onClick={onConfirm} disabled={busy}>
          {busy ? "Guardando…" : confirmation.label}
        </button>
      </div>
    </dialog>
  );
}
