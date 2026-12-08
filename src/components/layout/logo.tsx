import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className={cn("grid size-10 place-items-center rounded-2xl", light ? "bg-white" : "bg-brand-500 shadow-[var(--shadow-brand)]")}>
        <svg viewBox="0 0 64 64" className="size-6">
          <path d="M16 22 L28 44 L36 30" stroke={light ? "#4F6BF6" : "#fff"} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="44" cy="22" r="6" fill="#FF7A45" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className={cn("block text-[17px] font-extrabold tracking-tight", light ? "text-white" : "text-ink")}>VyaparSaathi</span>
          <span className={cn("block text-[12px] font-medium", light ? "text-white/70" : "text-muted")}>Your order desk saathi</span>
        </span>
      )}
    </Link>
  );
}
