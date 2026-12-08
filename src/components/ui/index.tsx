import Link from "next/link";
import Image from "next/image";
import { forwardRef } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/lib/constants";
import { categoryStyle } from "@/lib/constants";
import { initials } from "@/lib/format";

/* ------------------------------------------------------------------ Button */
type Variant = "primary" | "secondary" | "ghost" | "dark" | "danger" | "soft";
type Size = "sm" | "md" | "lg";
const variants: Record<Variant, string> = {
  primary: "bg-brand-500 text-white shadow-[var(--shadow-brand)] hover:bg-brand-600",
  dark: "bg-ink text-white hover:bg-ink-2",
  secondary: "bg-white text-ink ring-1 ring-line-strong hover:bg-subtle",
  soft: "bg-brand-50 text-brand-600 hover:bg-brand-100",
  ghost: "text-ink-2 hover:bg-subtle",
  danger: "bg-rose-soft text-rose hover:bg-rose hover:text-white",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5 rounded-xl",
  md: "h-11 px-4.5 text-[14px] gap-2 rounded-xl",
  lg: "h-13 px-6 text-[15px] gap-2.5 rounded-2xl",
};
export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    extra,
  );
}
export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  function Button({ variant = "primary", size = "md", className, ...props }, ref) {
    return <button ref={ref} className={buttonClass(variant, size, className)} {...props} />;
  },
);
export function LinkButton({ href, variant = "primary", size = "md", className, children, ...rest }: React.ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ Badge */
const tones: Record<Tone, string> = {
  blue: "bg-brand-50 text-brand-600",
  green: "bg-mint-soft text-mint",
  amber: "bg-amber-soft text-amber",
  red: "bg-rose-soft text-rose",
  violet: "bg-violet-soft text-violet",
  slate: "bg-subtle text-muted ring-1 ring-line",
  orange: "bg-orange-soft text-orange",
  teal: "bg-teal-soft text-teal",
};
const dots: Record<Tone, string> = {
  blue: "bg-brand-500", green: "bg-mint", amber: "bg-amber", red: "bg-rose", violet: "bg-violet", slate: "bg-faint", orange: "bg-orange", teal: "bg-teal",
};
export function Badge({ tone = "slate", children, dot = true, className }: { tone?: Tone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] leading-none font-semibold whitespace-nowrap", tones[tone], className)}>
      {dot && <span className={cn("size-1.5 rounded-full", dots[tone])} />}
      {children}
    </span>
  );
}
export const toneText: Record<Tone, string> = {
  blue: "text-brand-600", green: "text-mint", amber: "text-amber", red: "text-rose", violet: "text-violet", slate: "text-muted", orange: "text-orange", teal: "text-teal",
};
export const toneBg = tones;

/* ------------------------------------------------------------------ Card */
export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("card", className)} {...rest}>
      {children}
    </div>
  );
}
export function CardHeader({ title, subtitle, action, className }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h3 className="text-[16px] font-bold tracking-tight text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ Page header */
export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5">{eyebrow}</div>}
        <h1 className="text-[26px] leading-tight font-bold tracking-tight text-ink sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[14px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Count pill (like "All 12" tabs) */
export function CountPill({ n, active }: { n: number; active?: boolean }) {
  return (
    <span className={cn("inline-grid min-w-6 place-items-center rounded-full px-1.5 text-[11px] leading-6 font-bold", active ? "bg-brand-500 text-white" : "bg-subtle text-muted ring-1 ring-line")}>
      {n}
    </span>
  );
}

/* ------------------------------------------------------------------ Tabs (link based, server friendly) */
export function TabLinks({ tabs, active }: { tabs: { key: string; label: string; href: string; count?: number }[]; active: string }) {
  return (
    <div className="rail -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            href={t.href}
            scroll={false}
            className={cn(
              "relative flex items-center gap-2 px-3.5 pt-2 pb-3 text-[14px] font-semibold whitespace-nowrap transition",
              on ? "text-brand-600" : "text-muted hover:text-ink",
            )}
          >
            {t.label}
            {t.count != null && <CountPill n={t.count} active={on} />}
            {on && <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-brand-500" />}
          </Link>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Avatar */
const avatarColors = ["#FDE7D9|#C2410C", "#D7F0EC|#0F766E", "#E9E4FB|#6D28D9", "#DBEDFB|#1D6FB8", "#FCEFC7|#A16207", "#FADCE5|#BE185D", "#DDEBD6|#3F6212"];
export function Avatar({ name, size = 40, className }: { name: string | null | undefined; size?: number; className?: string }) {
  const n = name ?? "?";
  const idx = [...n].reduce((s, ch) => s + ch.charCodeAt(0), 0) % avatarColors.length;
  const [bg, fg] = avatarColors[idx].split("|");
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-bold ring-2 ring-white", className)}
      style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.36 }}
    >
      {initials(n)}
    </span>
  );
}

/* ------------------------------------------------------------------ Product thumbnail */
export function ProductThumb({ category, imageUrl, alt, size = 56, className, rounded = "rounded-2xl" }: { category: string; imageUrl?: string | null; alt: string; size?: number | "fill"; className?: string; rounded?: string }) {
  const st = categoryStyle(category);
  const src = imageUrl || st.image;
  if (size === "fill") {
    return (
      <div className={cn("relative overflow-hidden", rounded, className)} style={{ background: st.bg }}>
        <Image src={src} alt={alt} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" unoptimized={src.endsWith(".svg")} />
      </div>
    );
  }
  return (
    <div className={cn("relative shrink-0 overflow-hidden", rounded, className)} style={{ width: size, height: size, background: st.bg }}>
      <Image src={src} alt={alt} fill sizes={`${size}px`} className="object-cover" unoptimized={src.endsWith(".svg")} />
    </div>
  );
}

/* ------------------------------------------------------------------ Progress / meter */
export function Meter({ value, max, tone = "blue", className }: { value: number; max: number; tone?: Tone; className?: string }) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-subtle ring-1 ring-line", className)}>
      <div className={cn("h-full rounded-full", dots[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Segmented progress like the project cards in the reference */
export function Segments({ total, filled, className, light }: { total: number; filled: number; className?: string; light?: boolean }) {
  return (
    <div className={cn("flex gap-1", className)}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < filled ? (light ? "bg-white" : "bg-brand-500") : light ? "bg-white/30" : "bg-line-strong")} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Empty state */
export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <Image src="/illustrations/empty.svg" alt="" width={140} height={105} unoptimized />
      <h3 className="mt-4 text-[16px] font-bold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-[14px] text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Icon tile */
export function IconTile({ tone = "blue", children, size = 40, className }: { tone?: Tone; children: React.ReactNode; size?: number; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-2xl", tones[tone], className)} style={{ width: size, height: size }}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ Form field */
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
    </label>
  );
}

/* ------------------------------------------------------------------ Mode banner */
export function DemoRibbon({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-1 text-[11px] whitespace-nowrap font-bold tracking-wide text-amber uppercase">{children}</span>;
}
