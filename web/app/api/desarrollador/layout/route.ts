import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { exigirSesion } from "@/lib/session";

const DATA_DIR = path.join(process.cwd(), "data");
const LAYOUT_FILE = path.join(DATA_DIR, "diagram-layouts.json");

type TipoDiagrama = "conceptual" | "erd";
type Posiciones = Record<string, { x: number; y: number }>;
type LayoutsStore = {
  conceptual?: Posiciones;
  erd?: Posiciones;
};

async function leerStore(): Promise<LayoutsStore> {
  try {
    const raw = await fs.readFile(LAYOUT_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

async function guardarStore(store: LayoutsStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(LAYOUT_FILE, JSON.stringify(store, null, 2), "utf8");
}

function parseTipo(val: string | null): TipoDiagrama | null {
  return val === "conceptual" || val === "erd" ? val : null;
}

// GET /api/desarrollador/layout?tipo=conceptual|erd
export async function GET(req: NextRequest) {
  const denegado = exigirSesion(["DESARROLLADOR"]);
  if (denegado) return denegado;

  const tipo = parseTipo(req.nextUrl.searchParams.get("tipo"));
  if (!tipo) {
    return NextResponse.json({ error: "Parámetro 'tipo' inválido (conceptual | erd)." }, { status: 400 });
  }

  const store = await leerStore();
  return NextResponse.json({ posiciones: store[tipo] ?? {} });
}

// PUT /api/desarrollador/layout  { tipo: "conceptual" | "erd", posiciones: {...} }
export async function PUT(req: NextRequest) {
  const denegado = exigirSesion(["DESARROLLADOR"]);
  if (denegado) return denegado;

  try {
    const body = await req.json();
    const tipo = parseTipo(body?.tipo ?? null);
    if (!tipo) {
      return NextResponse.json({ error: "Campo 'tipo' inválido (conceptual | erd)." }, { status: 400 });
    }
    const posiciones =
      body?.posiciones && typeof body.posiciones === "object" ? (body.posiciones as Posiciones) : {};

    const store = await leerStore();
    store[tipo] = posiciones;
    await guardarStore(store);

    return NextResponse.json({ ok: true, tipo, total: Object.keys(posiciones).length });
  } catch {
    return NextResponse.json({ error: "No se pudo guardar el layout en el servidor." }, { status: 500 });
  }
}
