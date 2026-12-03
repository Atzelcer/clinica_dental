"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, User, ArrowRight, AlertTriangle, ShieldCheck } from "lucide-react";
import { Button, Input, Badge } from "@/components/ui";
import { LoginBackground } from "@/components/LoginBackground";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Credenciales inválidas");
      } else {
        try {
          localStorage.setItem(
            "alba_perfil",
            JSON.stringify({
              nombre: data.nombre || data.username,
              cargo: data.rol || "ADMINISTRADOR",
              correo: data.correo || `${data.username}@albadental.bo`,
              telefono: data.telefono || "",
              username: data.username,
            })
          );
        } catch {
          // ignore storage errors
        }
        router.push(Array.isArray(data.paneles) && data.paneles.length > 0 ? data.paneles[0] : "/dashboard");
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-6">
      {/* Imágenes a pantalla completa con desvanecimiento */}
      <LoginBackground />

      {/* Formulario de acceso en el centro */}
      <div className="relative z-10 flex w-full items-center justify-center">
      <div className="animate-modal-in relative z-10 w-full max-w-md overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-2xl">
        {/* Cabecera del modal */}
        <div className="border-b border-slate-100 px-8 pb-6 pt-8">
          <div className="flex flex-col items-center text-center">
            <img
              src="/logo-clinica.webp"
              alt="Alba Dental"
              className="h-[76px] w-[76px] rounded-[18px] object-cover shadow-md"
            />
            <h1
              className="mt-5 text-[26px] font-extrabold uppercase leading-none tracking-[0.18em] text-[#0D7A72]"
              style={{ fontFamily: "var(--font-brand), sans-serif" }}
            >
              Alba Dental
            </h1>
            <div className="mt-3 flex items-center gap-3 text-[11px] font-medium text-slate-500">
              <span className="h-px w-8 bg-slate-200" />
              <span>Sistema Integral de Gestión Odontológica</span>
              <span className="h-px w-8 bg-slate-200" />
            </div>
            <Badge tone="teal" className="mt-4">
              <ShieldCheck className="h-3 w-3" />
              Acceso seguro · Oracle 19c
            </Badge>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 px-8 py-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Usuario
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 rounded-xl pl-9 focus:border-[#0D7A72] focus:ring-2 focus:ring-[#0D7A72]/20"
                placeholder="Tu usuario"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl pl-9 focus:border-[#0D7A72] focus:ring-2 focus:ring-[#0D7A72]/20"
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={loading}
            className="h-11 w-full rounded-xl bg-gradient-to-r from-[#0D7A72] to-[#14B8A6] font-semibold text-white shadow-md transition-transform hover:scale-[1.01]"
          >
            {loading ? "Verificando..." : "Iniciar Sesión"}
            <ArrowRight className="h-4 w-4" />
          </Button>

          <p className="pt-2 text-center text-[11px] text-slate-400">
            Clínica Odontológica Alba Dental · Sucre, Bolivia
          </p>
        </form>
      </div>
      </div>
    </div>
  );
}
