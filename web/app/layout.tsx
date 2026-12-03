import "./globals.css";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Outfit, Montserrat } from "next/font/google";
import { obtenerClinica } from "@/lib/branding";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const brandFont = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "800"],
  variable: "--font-brand",
  display: "swap",
});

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
      className={`${jakarta.variable} ${outfit.variable} ${brandFont.variable}`}
      style={
        {
          "--color-primario": c.primario,
          "--color-secundario": c.secundario,
        } as React.CSSProperties
      }
    >
      <body className="font-sans bg-[#F6F9FA] text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900">
        {children}
      </body>
    </html>
  );
}
