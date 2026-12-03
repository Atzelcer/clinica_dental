// Sesión mínima firmada (HMAC-SHA256) en cookie httpOnly.
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export interface Sesion {
  id: number;
  u: string;
  rol: string;
  exp: number;
}

const NOMBRE = "alba_sesion";
const SECRETO = process.env.SESSION_SECRET || "alba-dental-sis306-secreto-local";

function firmar(payload: string) {
  return createHmac("sha256", SECRETO).update(payload).digest("base64url");
}

export function crearSesion(datos: { id: number; u: string; rol: string }) {
  const s: Sesion = { ...datos, exp: Date.now() + 1000 * 60 * 60 * 10 };
  const payload = Buffer.from(JSON.stringify(s)).toString("base64url");
  cookies().set(NOMBRE, `${payload}.${firmar(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 10,
  });
}

export function leerSesion(): Sesion | null {
  const raw = cookies().get(NOMBRE)?.value;
  if (!raw) return null;
  const [payload, firma] = raw.split(".");
  if (!payload || !firma) return null;
  const esperado = firmar(payload);
  const a = Buffer.from(firma);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Sesion;
    return s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function cerrarSesion() {
  cookies().set(NOMBRE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

// Exige sesión de ADMINISTRADOR; devuelve una Response de error o null si todo bien.
export function exigirAdmin(): Response | null {
  const s = leerSesion();
  if (!s) return Response.json({ error: "Sesión no válida. Inicia sesión nuevamente." }, { status: 401 });
  if (s.rol !== "ADMINISTRADOR") {
    return Response.json({ error: "Solo el administrador puede gestionar el personal." }, { status: 403 });
  }
  return null;
}

// Exige sesión activa y opcionalmente uno de los roles permitidos.
export function exigirSesion(rolesPermitidos?: string[]): Response | null {
  const s = leerSesion();
  if (!s) return Response.json({ error: "Sesión no válida. Inicia sesión nuevamente." }, { status: 401 });
  if (rolesPermitidos && !rolesPermitidos.includes(s.rol)) {
    return Response.json({ error: "No tienes permisos para acceder a este recurso." }, { status: 403 });
  }
  return null;
}
