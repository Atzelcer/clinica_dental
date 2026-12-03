import { cerrarSesion } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST() {
  cerrarSesion();
  return Response.json({ ok: true });
}
