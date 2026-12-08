"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutGrid, Sparkles, ShoppingBag, FileText, Boxes, Users, BarChart3, Settings, LogOut, Menu, X, Zap,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui";
import { Logo } from "./logo";
import { logout } from "@/app/(auth)/actions";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/order-desk", label: "AI Order Desk", icon: Sparkles, badge: "AI" },
  { href: "/orders", label: "Orders", icon: ShoppingBag },
  { href: "/quotations", label: "Quotations", icon: FileText },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

export type SidebarProps = {
  businessName: string;
  userName: string;
  isDemo: boolean;
  aiMode: "live" | "demo";
  inboxCount: number;
  lowStock: number;
};

function NavList({ inboxCount, lowStock, onNavigate }: { inboxCount: number; lowStock: number; onNavigate?: () => void }) {
  const path = usePathname();
  const item = (href: string, label: string, Icon: typeof LayoutGrid, extra?: React.ReactNode) => {
    const active = path === href || path.startsWith(href + "/");
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        className={cn(
          "group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14.5px] font-semibold transition",
          active ? "bg-brand-500 text-white shadow-[var(--shadow-brand)]" : "text-ink-2 hover:bg-subtle",
        )}
      >
        <Icon className={cn("size-[19px]", active ? "text-white" : "text-muted group-hover:text-ink")} strokeWidth={2.1} />
        <span className="flex-1">{label}</span>
        {extra}
      </Link>
    );
  };
  return (
    <nav className="space-y-1">
      {NAV.map((n) =>
        item(
          n.href,
          n.label,
          n.icon,
          n.href === "/order-desk" ? (
            inboxCount > 0 ? <span className="grid min-w-6 place-items-center rounded-full bg-orange px-1.5 text-[11px] leading-6 font-bold text-white">{inboxCount}</span> : <span className="rounded-md bg-violet-soft px-1.5 py-0.5 text-[10px] font-bold text-violet">AI</span>
          ) : n.href === "/inventory" && lowStock > 0 ? (
            <span className="grid min-w-6 place-items-center rounded-full bg-rose px-1.5 text-[11px] leading-6 font-bold text-white">{lowStock}</span>
          ) : null,
        ),
      )}
      <div className="my-4 h-px bg-line" />
      {item("/settings", "Settings", Settings)}
    </nav>
  );
}

function Panel(p: SidebarProps & { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-2 pb-6">
        <Logo />
      </div>
      <NavList inboxCount={p.inboxCount} lowStock={p.lowStock} onNavigate={p.onNavigate} />
      <div className="mt-auto space-y-3 pt-6">
        <Link href="/settings#ai" onClick={p.onNavigate} className={cn("block rounded-2xl p-4 ring-1", p.aiMode === "live" ? "bg-mint-soft ring-[#c9efd7]" : "bg-amber-soft ring-[#fbe3a9]")}>
          <div className="flex items-center gap-2 text-[13px] font-bold">
            <Zap className={cn("size-4", p.aiMode === "live" ? "text-mint" : "text-amber")} />
            {p.aiMode === "live" ? "Live AI is on" : "AI demo mode"}
          </div>
          <p className="mt-1 text-[12px] leading-snug text-muted">
            {p.aiMode === "live" ? "Orders are read by Gemini. Prices always come from your catalogue." : "Reads typed text only. Add an AI key to read photos, PDFs and voice."}
          </p>
        </Link>
        <div className="flex items-center gap-3 rounded-2xl bg-subtle p-3 ring-1 ring-line">
          <Avatar name={p.userName} size={38} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13.5px] font-bold">{p.userName}</div>
            <div className="truncate text-[12px] text-muted">{p.businessName}</div>
          </div>
          <form action={logout}>
            <button className="grid size-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-rose" title="Sign out" aria-label="Sign out">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-[272px] shrink-0 border-r border-line bg-white px-4 py-6 lg:block">
        <Panel {...props} />
      </aside>
      {/* Mobile top bar */}
      <div className="no-print sticky top-0 z-40 flex items-center justify-between border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo compact />
        <span className="truncate px-3 text-[14px] font-bold">{props.businessName}</span>
        <button onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-xl bg-subtle" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-[288px] overflow-y-auto bg-white px-4 py-6" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="absolute top-5 left-[248px] grid size-9 place-items-center rounded-full bg-white shadow" aria-label="Close menu">
              <X className="size-4" />
            </button>
            <Panel {...props} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
