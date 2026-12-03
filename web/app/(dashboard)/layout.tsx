import { redirect } from "next/navigation";
import { obtenerClinica } from "@/lib/branding";
import { leerSesion } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sesion = leerSesion();
  if (!sesion) {
    redirect("/login");
  }
  const clinica = await obtenerClinica();
  return <AppShell clinica={clinica}>{children}</AppShell>;
}
