import { NextResponse, type NextRequest } from "next/server";
import { DemoError } from "./mutations";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function writeRequest(request: NextRequest) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const protocol = process.env.VERCEL === "1" ? "https:" : url.protocol;
  if ((site && site !== "same-origin" && site !== "none") ||
    (origin && origin !== `${protocol}//${host}`)) {
    throw new DemoError("La solicitud no corresponde a este portal.", 403);
  }
}

export async function readInput(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new DemoError("La acción requiere datos JSON.", 415);
  }
  const input: unknown = await request.json().catch(() => null);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new DemoError("No se pudo leer la acción solicitada.");
  }
  return input as Record<string, unknown>;
}

export function apiError(error: unknown) {
  if (error instanceof DemoError) return json({ error: error.message }, error.status);
  console.error("Error en el portal ANAVI:", error instanceof Error ? error.message : "Error inesperado");
  return json({ error: "No se pudo completar la solicitud. Vuelve a intentar." }, 500);
}
