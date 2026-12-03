"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS = ["LU", "MA", "MI", "JU", "VI", "SA", "DO"];

const HORAS_CLINICA = [
  "08:00", "08:30", "09:00", "09:30",
  "10:00", "10:30", "11:00", "11:30",
  "12:00", "12:30", "14:00", "14:30",
  "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30",
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function parseValue(val: string) {
  const [datePart, timePart] = (val || "2026-12-03T10:00").split("T");
  const [y, m, d] = (datePart || "2026-12-03").split("-").map(Number);
  const [hh, mm] = (timePart || "10:00").split(":").map(Number);
  return {
    year: y || 2026,
    month: (m || 12) - 1,
    day: d || 3,
    time: `${pad(isNaN(hh) ? 10 : hh)}:${pad(isNaN(mm) ? 0 : mm)}`,
  };
}

export function DateTimePicker({
  value,
  onChange,
  mode = "datetime",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  mode?: "date" | "datetime";
  className?: string;
}) {
  const parsed = useMemo(() => parseValue(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [parsed.year, parsed.month]);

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

  const calendarDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Lunes = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { day: number; monthOffset: -1 | 0 | 1 }[] = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ day: prevMonthDays - i, monthOffset: -1 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, monthOffset: 0 });
    }
    while (cells.length % 7 !== 0) {
      cells.push({
        day: cells.length - (startOffset + daysInMonth) + 1,
        monthOffset: 1,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function emit(y: number, m: number, d: number, t: string) {
    const dateStr = `${y}-${pad(m + 1)}-${pad(d)}`;
    onChange(mode === "datetime" ? `${dateStr}T${t}` : dateStr);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const displayLabel =
    mode === "datetime"
      ? `${pad(parsed.day)}/${pad(parsed.month + 1)}/${parsed.year} · ${parsed.time}`
      : `${pad(parsed.day)}/${pad(parsed.month + 1)}/${parsed.year}`;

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
        <span className="tabular-nums text-slate-900">{displayLabel}</span>
        <CalendarDays
          className={cn(
            "h-4 w-4 shrink-0 transition-colors",
            open ? "text-[#0D7A72]" : "text-slate-400"
          )}
        />
      </button>

      {open && (
        <div
          className={cn(
            "animate-modal-in absolute left-0 z-50 mt-2 flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl sm:flex-row",
            mode === "datetime" ? "w-[360px] sm:w-[440px]" : "w-[280px]"
          )}
        >
          {/* Panel del calendario */}
          <div className="flex-1 p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={prevMonth}
                className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-display text-xs font-bold text-slate-900">
                {MESES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400">
              {DIAS.map((d) => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5">
              {calendarDays.map((cell, i) => {
                const isSelected =
                  cell.monthOffset === 0 &&
                  cell.day === parsed.day &&
                  viewMonth === parsed.month &&
                  viewYear === parsed.year;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={cell.monthOffset !== 0}
                    onClick={() => {
                      emit(viewYear, viewMonth, cell.day, parsed.time);
                      if (mode === "date") setOpen(false);
                    }}
                    className={cn(
                      "flex h-8 w-full items-center justify-center rounded-lg text-xs tabular-nums transition-all",
                      cell.monthOffset !== 0 && "cursor-default text-slate-300",
                      cell.monthOffset === 0 && !isSelected && "font-medium text-slate-700 hover:bg-teal-50 hover:text-[#0D7A72]",
                      isSelected && "bg-[#0D7A72] font-bold text-white shadow-xs"
                    )}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  emit(now.getFullYear(), now.getMonth(), now.getDate(), parsed.time);
                }}
                className="text-[11px] font-semibold text-[#0D7A72] hover:underline"
              >
                Ir a hoy
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                Listo
              </button>
            </div>
          </div>

          {/* Panel de hora (solo en mode="datetime") */}
          {mode === "datetime" && (
            <div className="flex w-full flex-col border-t border-slate-100 bg-slate-50/60 p-3 sm:w-40 sm:border-l sm:border-t-0">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <Clock className="h-3.5 w-3.5 text-[#0D7A72]" />
                Horario
              </div>
              <div className="grid max-h-56 grid-cols-4 gap-1 overflow-y-auto pr-0.5 sm:grid-cols-2">
                {HORAS_CLINICA.map((h) => {
                  const active = parsed.time === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        emit(parsed.year, parsed.month, parsed.day, h);
                        setOpen(false);
                      }}
                      className={cn(
                        "rounded-lg py-1.5 text-center text-[11px] font-semibold tabular-nums transition-all",
                        active
                          ? "bg-[#0D7A72] text-white shadow-xs"
                          : "bg-white text-slate-700 ring-1 ring-slate-200/70 hover:bg-teal-50 hover:text-[#0D7A72]"
                      )}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
