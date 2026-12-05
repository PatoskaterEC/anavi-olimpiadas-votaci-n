import { useEffect, useRef, useState } from "react";
import { type JurorId, type SaveAction } from "@/lib/anavi/event";

export type Draft = {
  scores: (number | null)[];
  version: SaveAction["version"];
  status: "incomplete" | "queued" | "saving" | "failed";
  error?: string;
};

export function useAutosave(save: (juror: JurorId, action: SaveAction) => Promise<void>) {
  const [drafts, setDrafts] = useState<Partial<Record<string, Draft>>>({});
  const timers = useRef(new Map<string, number>());
  const hasDrafts = Object.keys(drafts).length > 0;

  useEffect(() => {
    if (!hasDrafts) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDrafts]);

  useEffect(() => {
    const scheduled = timers.current;
    return () => scheduled.forEach((timer) => window.clearTimeout(timer));
  }, []);

  function update(juror: JurorId, key: string, target: Pick<SaveAction, "delegation" | "contest">, draft: Omit<Draft, "status"> | null, delay: number) {
    const timer = timers.current.get(key);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(key);

    function replace(next: Draft | null) {
      setDrafts((current) => {
        const updated = { ...current };
        if (next) updated[key] = next;
        else delete updated[key];
        return updated;
      });
    }

    if (!draft) {
      replace(null);
      return;
    }
    const { scores, version } = draft;
    if (version === null && scores.some((score) => score === null)) {
      replace(scores.every((score) => score === null) ? null : { ...draft, status: "incomplete" });
      return;
    }

    const persist = async () => {
      timers.current.delete(key);
      replace({ ...draft, status: "saving" });
      try {
        await save(juror, { ...target, type: "save", scores, version });
        replace(null);
      } catch (error) {
        replace({ ...draft, status: "failed", error: error instanceof Error ? error.message : "Intenta guardar de nuevo." });
      }
    };

    if (!delay) {
      void persist();
      return;
    }
    replace({ ...draft, status: "queued" });
    timers.current.set(key, window.setTimeout(persist, delay));
  }

  return { drafts, update };
}
