import "./globals.css";
import type { Metadata } from "next";
import { obtenerClinica } from "@/lib/branding";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Alba Dental — Sistema Integral de Gestión Odontológica",
  description:
    "Plataforma clínica y administrativa de Alba Dental (Sucre, Bolivia) sobre Oracle Database 19c.",
  icons: { icon: "/logo-clinica.webp" },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const c = await obtenerClinica();
  return (
    <html
      lang="es"
      style={
        {
          "--font-sans": "'Plus Jakarta Sans', system-ui, sans-serif",
          "--font-display": "'Outfit', system-ui, sans-serif",
          "--font-brand": "'Montserrat', system-ui, sans-serif",
          "--color-primario": c.primario,
          "--color-secundario": c.secundario,
        } as React.CSSProperties
      }
    >
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;800&family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="font-sans bg-[#F6F9FA] text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900">
        {children}
      </body>
    </html>
  );
}
