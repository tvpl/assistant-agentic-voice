/**
 * Design system mínimo — componentes reutilizáveis de UI.
 * Centraliza Card, Button, Badge, Spinner e Section para garantir consistência
 * visual e de acessibilidade (focus-visible, estados de loading/disabled).
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/** Cartão padrão para painéis. */
export function Card({
  title,
  icon,
  actions,
  children,
  className,
}: {
  title?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "rounded-lg border border-gray-800 bg-black/20 p-3",
        className
      )}
    >
      {(title || actions) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title && (
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
              {icon}
              {title}
            </h3>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cx("h-3.5 w-3.5 animate-spin", className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  );
}

type Variant = "primary" | "ghost" | "success" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-sky-700 hover:bg-sky-600 text-white",
  ghost: "bg-gray-800 hover:bg-gray-700 text-gray-100",
  success: "bg-emerald-700 hover:bg-emerald-600 text-white",
  danger: "bg-red-700 hover:bg-red-600 text-white",
};

export function Button({
  variant = "ghost",
  loading = false,
  icon,
  children,
  className,
  disabled,
  ...rest
}: {
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 focus-visible:ring-offset-gray-900",
        "disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        className
      )}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

type Tone = "neutral" | "sky" | "emerald" | "amber" | "red" | "purple";

const TONES: Record<Tone, string> = {
  neutral: "bg-gray-800 text-gray-300",
  sky: "bg-sky-950 text-sky-200",
  emerald: "bg-emerald-900 text-emerald-300",
  amber: "bg-amber-950 text-amber-300",
  red: "bg-red-900 text-red-300",
  purple: "bg-purple-950 text-purple-200",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
