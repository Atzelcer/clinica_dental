// Imagen de producto según su código (misma ilustración en Farmacia y en Caja).
const MAPA: Record<string, string> = {
  "MED-AMOX": "/products/amoxicilina.svg",
  "INS-FLUOR": "/products/fluor.svg",
  "MED-IBUPRO": "/products/ibuprofeno.svg",
  "MED-PARA": "/products/paracetamol.svg",
  "MED-CETI": "/products/cetirizina.svg",
  "INS-ANES": "/products/anestesia.svg",
  "INS-COMP": "/products/composite.svg",
  "INS-CEMENT": "/products/cemento.svg",
  "MED-CLOR": "/products/clorhexidina.svg",
  "MED-DICLO": "/products/diclofenaco.svg",
  "INS-GUAN": "/products/guantes.svg",
  "INS-MASC": "/products/barbijo.svg",
};

export function imagenProducto(codigo: string): string {
  return MAPA[codigo] ?? "/products/generico.svg";
}
