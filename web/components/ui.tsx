import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-[#0D7A72] text-white hover:bg-[#095E58] shadow-xs active:scale-[0.99]",
  secondary:
    "bg-teal-50 text-[#0D7A72] hover:bg-teal-100 border border-teal-200/70",
  outline:
    "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-2xs",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger: "bg-rose-600 text-white hover:bg-rose-700 shadow-xs",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-9 px-4 text-xs font-semibold rounded-xl gap-2",
  lg: "h-10 px-5 text-sm font-semibold rounded-xl gap-2",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A72]/40 disabled:pointer-events-none disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-shadow duration-200",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5",
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "font-display text-sm font-semibold tracking-tight text-slate-900",
        className
      )}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

export type BadgeTone =
  | "teal"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "sky"
  | "slate";

const badgeTones: Record<BadgeTone, string> = {
  teal: "bg-teal-50 text-teal-800 ring-teal-600/20",
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25",
  rose: "bg-rose-50 text-rose-800 ring-rose-600/20",
  violet: "bg-violet-50 text-violet-800 ring-violet-600/20",
  sky: "bg-sky-50 text-sky-800 ring-sky-600/20",
  slate: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

export function Badge({
  className,
  tone = "teal",
  children,
}: {
  className?: string;
  tone?: BadgeTone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        badgeTones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#0D7A72] focus:outline-none focus:ring-2 focus:ring-teal-500/20",
        className
      )}
      {...props}
    />
  );
}

/* Desplegable moderno estilizado con chevron limpio */
export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative w-full">
      <select
        className={cn(
          "h-9 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs font-medium text-slate-900 transition-all hover:border-slate-300 focus:border-[#0D7A72] focus:outline-none focus:ring-2 focus:ring-teal-500/20",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-slate-200/70", className)}
    />
  );
}

export function StatCard({
  label,
  value,
  sub,
  helper,
  trend,
  tone,
  accent,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  helper?: string;
  trend?: string;
  tone?: BadgeTone;
  accent?: BadgeTone;
  icon: React.ReactNode;
}) {
  const resolvedTone: BadgeTone = accent ?? tone ?? "teal";
  const resolvedSub = helper ?? sub;
  const iconBg: Record<BadgeTone, string> = {
    teal: "bg-teal-50 text-[#0D7A72]",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    violet: "bg-violet-50 text-violet-700",
    sky: "bg-sky-50 text-sky-700",
    slate: "bg-slate-100 text-slate-700",
  };

  return (
    <Card className="p-4 transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_6px_18px_rgba(13,122,114,0.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-medium text-slate-500">{label}</p>
          <p className="font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            iconBg[resolvedTone]
          )}
        >
          {icon}
        </div>
      </div>
      {(resolvedSub || trend) && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {resolvedSub && (
            <span className="truncate text-[11px] text-slate-500">
              {resolvedSub}
            </span>
          )}
          {trend && <Badge tone={resolvedTone}>{trend}</Badge>}
        </div>
      )}
    </Card>
  );
}
