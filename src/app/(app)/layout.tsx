import Link from "next/link";
import { Bell, Plus, Search } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { aiStatus } from "@/lib/ai";
import { Sidebar } from "@/components/layout/sidebar";
import { DemoRibbon, LinkButton } from "@/components/ui";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, business, fullName, user } = await requireBusiness();
  const [{ count: inbox }, { data: products }] = await Promise.all([
    supabase.from("inbound_messages").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "new"),
    supabase.from("products").select("stock, reorder_level").eq("business_id", business.id).eq("is_active", true),
  ]);
  const lowStock = (products ?? []).filter((p) => Number(p.stock) <= Number(p.reorder_level)).length;
  const ai = aiStatus();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Sidebar
        businessName={business.name}
        userName={fullName ?? user.email ?? "You"}
        isDemo={business.is_demo}
        aiMode={ai.mode}
        inboxCount={inbox ?? 0}
        lowStock={lowStock}
      />
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 hidden items-center gap-4 border-b border-line bg-canvas/85 px-8 py-4 backdrop-blur lg:flex">
          <form action="/inventory" className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-faint" />
            <input name="q" placeholder="Search products, brands, SKU…" className="h-11 w-full rounded-full border border-line bg-white pr-4 pl-11 text-[14px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
          </form>
          {business.is_demo && <span className="max-sm:hidden"><DemoRibbon>Demo business · sample data</DemoRibbon></span>}
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right xl:block">
              <div className="text-[13px] font-bold">{business.name}</div>
              <div className="text-[12px] text-muted">{today}</div>
            </div>
            <Link href="/order-desk" className="relative grid size-11 place-items-center rounded-full bg-white ring-1 ring-line hover:bg-subtle" aria-label="New orders in inbox">
              <Bell className="size-[18px]" />
              {(inbox ?? 0) > 0 && <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-orange ring-2 ring-white" />}
            </Link>
            <LinkButton href="/order-desk?new=1" className="rounded-full">
              <Plus className="size-4" /> New order
            </LinkButton>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
