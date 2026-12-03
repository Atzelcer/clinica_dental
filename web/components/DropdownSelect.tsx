"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DropdownOption {
  value: string;
  label: string;
  description?: string;
}

export function DropdownSelect({
  value,
  onChange,
  options,
  placeholder = "Seleccionar...",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative w-full", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-xs font-medium transition-all",
          open
            ? "border-[#0D7A72] ring-2 ring-teal-500/20"
            : "border-slate-200 hover:border-slate-300"
        )}
      >
        <span className={cn("truncate", selected ? "text-slate-900" : "text-slate-400")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150",
            open && "rotate-180 text-[#0D7A72]"
          )}
        />
      </button>

      {open && (
        <div className="animate-modal-in absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200/90 bg-white p-1 shadow-xl">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-400">Sin opciones disponibles</div>
          ) : (
            options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                    active
                      ? "bg-teal-50 font-semibold text-[#0D7A72]"
                      : "text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate">{opt.label}</p>
                    {opt.description && (
                      <p className="truncate text-[10px] font-normal text-slate-400">
                        {opt.description}
                      </p>
                    )}
                  </div>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#0D7A72]" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
