import type { NextRequest } from "next/server";
import { changeCompetition, competitionState } from "@/lib/anavi/competition-store";
import { databaseEnabled } from "@/lib/anavi/db";
import { isJuror, viewFor, type Actor } from "@/lib/anavi/event";
import { apiError, json, readInput, writeRequest } from "@/lib/anavi/http";
import { applyDemoAction, DemoError } from "@/lib/anavi/mutations";
import { accessDemoState, usesBrowserStorage } from "@/lib/anavi/storage";

function role(request: Request): Actor {
  const actor = new URL(request.url).searchParams.get("vista");
  if (usesBrowserStorage) throw new DemoError("En este despliegue, la demo guarda las fichas en el navegador.", 410);
  if (actor === "admin" || isJuror(actor)) return actor;
  throw new DemoError("Selecciona una vista de demo válida.");
}

export async function GET(request: NextRequest) {
  try {
    if (databaseEnabled) return json(await competitionState(request));
    const actor = role(request);
    return json(viewFor(await accessDemoState(), actor));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (databaseEnabled) {
      writeRequest(request);
      return json(await changeCompetition(request, await readInput(request)));
    }
    const actor = role(request);
    const input = await readInput(request);
    const state = await accessDemoState((current) => applyDemoAction(current, actor, input));
    return json(viewFor(state, actor));
  } catch (error) {
    return apiError(error);
  }
}
