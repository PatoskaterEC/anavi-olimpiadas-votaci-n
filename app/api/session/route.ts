import type { NextRequest } from "next/server";
import { loginOptions, requireAccount, sessionCookie, sessionSeconds, sessionToken, signIn, signOut } from "@/lib/anavi/accounts";
import { databaseEnabled } from "@/lib/anavi/db";
import { apiError, json, readInput, writeRequest } from "@/lib/anavi/http";
import { DemoError } from "@/lib/anavi/mutations";

const cookieOptions = { httpOnly: true, secure: process.env.VERCEL === "1", sameSite: "lax", path: "/" } as const;

export async function GET(request: NextRequest) {
  if (!databaseEnabled) return json({ error: "El acceso no está configurado." }, 404);
  try {
    if (sessionToken(request)) {
      try {
        const account = await requireAccount(request);
        return json({ account });
      } catch (error) {
        if (!(error instanceof DemoError) || error.status !== 401) throw error;
      }
    }
    const response = json({ options: await loginOptions() });
    if (sessionToken(request)) response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
    return response;
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!databaseEnabled) return json({ error: "El acceso no está configurado." }, 404);
  try {
    writeRequest(request);
    const token = await signIn(await readInput(request), sessionToken(request));
    if (!token) return json({ error: "No se pudo ingresar. Revisa tu contraseña o espera unos minutos." }, 401);
    const response = json({ ok: true });
    response.cookies.set(sessionCookie, token, { ...cookieOptions, maxAge: sessionSeconds });
    return response;
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  if (!databaseEnabled) return json({ error: "El acceso no está configurado." }, 404);
  try {
    writeRequest(request);
    await signOut(request);
    const response = json({ ok: true });
    response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
    return response;
  } catch (error) {
    return apiError(error);
  }
}
