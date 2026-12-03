import { obtenerClinica } from "@/lib/branding";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const clinica = await obtenerClinica();
  return <AppShell clinica={clinica}>{children}</AppShell>;
}
