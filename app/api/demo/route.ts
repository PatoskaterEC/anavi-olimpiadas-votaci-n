import { isJuror, viewFor, type Actor } from "@/lib/anavi/event";
import { applyDemoAction, DemoError } from "@/lib/anavi/mutations";
import { accessDemoState, usesBrowserStorage } from "@/lib/anavi/storage";

function role(request: Request): Actor {
  const actor = new URL(request.url).searchParams.get("vista");
  if (usesBrowserStorage) throw new DemoError("En este despliegue, la demo guarda las fichas en el navegador.", 410);
  if (actor === "admin" || isJuror(actor)) return actor;
  throw new DemoError("Selecciona una vista de demo válida.");
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function errorResponse(error: unknown) {
  if (error instanceof DemoError) return json({ error: error.message }, error.status);
  console.error("Error en el almacenamiento de ANAVI", error);
  return json({ error: "No se pudo acceder al archivo de la demo. Intenta nuevamente." }, 500);
}

export async function GET(request: Request) {
  try {
    const actor = role(request);
    return json(viewFor(await accessDemoState(), actor));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = role(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new DemoError("La acción requiere datos JSON.", 415);
    }
    const input: unknown = await request.json().catch(() => null);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new DemoError("No se pudo leer la acción solicitada.");
    }
    const state = await accessDemoState((current) => applyDemoAction(current, actor, input as Record<string, unknown>));
    return json(viewFor(state, actor));
  } catch (error) {
    return errorResponse(error);
  }
}
