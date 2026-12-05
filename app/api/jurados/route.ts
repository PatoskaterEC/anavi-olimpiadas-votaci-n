import type { NextRequest } from "next/server";
import { managedJurors, requireAccount, saveJuror } from "@/lib/anavi/accounts";
import { databaseEnabled, db } from "@/lib/anavi/db";
import { apiError, json, readInput, writeRequest } from "@/lib/anavi/http";

export async function GET(request: NextRequest) {
  if (!databaseEnabled) return json({ error: "El módulo no está configurado." }, 404);
  try {
    await requireAccount(request, db(), true);
    return json(await managedJurors(db()));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!databaseEnabled) return json({ error: "El módulo no está configurado." }, 404);
  try {
    writeRequest(request);
    return json(await saveJuror(request, await readInput(request)));
  } catch (error) {
    return apiError(error);
  }
}
