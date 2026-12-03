import { hrefsDeRol } from "@/lib/paneles";
import { leerSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/mis-paneles — paneles permitidos al rol (según la configuración de Administración)
export async function GET(req: Request) {
  const sesion = leerSesion();
  const rolParam = new URL(req.url).searchParams.get("rol");
  const rol = sesion?.rol ?? rolParam;
  if (!rol) return Response.json({ paneles: [] });
  try {
    return Response.json({ rol, paneles: await hrefsDeRol(rol) });
  } catch (e: unknown) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
