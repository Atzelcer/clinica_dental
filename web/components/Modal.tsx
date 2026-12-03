"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type ModalSize = "sm" | "md" | "lg" | "xl";

const sizeMap: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-xl",
  xl: "max-w-2xl",
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = "md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  size?: ModalSize;
  children: React.ReactNode;
}) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const timer = setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!rendered) return null;

  const overlay = (
    <div
      className={cn(
        "fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[3px]",
        closing ? "animate-backdrop-out" : "animate-backdrop-in"
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Marca de agua: logo Alba Dental centrado en el fondo opacado */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <img
          src="/logo-clinica.webp"
          alt=""
          aria-hidden
          className="w-[min(38vw,300px)] opacity-[0.10]"
        />
      </div>
      {/* Una sola forma: tarjeta única, sin franjas ni bordes duplicados */}
      <div
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col rounded-[20px] border border-slate-200 bg-white shadow-2xl",
          closing ? "animate-modal-out" : "animate-modal-in",
          sizeMap[size]
        )}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0D7A72] text-white">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="font-display truncate text-base font-bold tracking-tight text-slate-900">
                {title}
              </h3>
              {subtitle && (
                <p className="truncate text-[11px] text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cuerpo sin clipping para que DropdownSelect y DateTimePicker se desplieguen libremente */}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );

  // Portal al body: el opacado cubre toda la pantalla (incluido el menú lateral)
  return typeof document !== "undefined"
    ? createPortal(overlay, document.body)
    : overlay;
}
