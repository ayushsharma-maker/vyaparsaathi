import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, List, Search, AlertTriangle, Package, IndianRupee, Archive } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Badge, Card, EmptyState, IconTile, Meter, PageHeader, ProductThumb } from "@/components/ui";
import { CATEGORIES } from "@/lib/constants";
import { compactINR, money, qty } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Product } from "@/lib/types";
import { ProductFormButton } from "./product-form";

export const metadata = { title: "Inventory" };

function stockState(p: Product) {
  const s = Number(p.stock);
  const r = Number(p.reorder_level);
  if (s <= 0) return { label: "Out of stock", tone: "red" as const };
  if (s <= r) return { label: "Low stock", tone: "amber" as const };
  return { label: "In stock", tone: "green" as const };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; filter?: string; view?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const { data } = await supabase.from("products").select("*").eq("business_id", business.id).order("category").order("name");
  const all = ((data ?? []) as Product[]).map((p) => ({ ...p, stock: Number(p.stock), price: Number(p.price), reorder_level: Number(p.reorder_level) }));
  const activeAll = all.filter((p) => p.is_active);
  const q = (sp.q ?? "").toLowerCase().trim();
  const filter = sp.filter ?? "all";
  const view = sp.view === "table" ? "table" : "grid";
  const list = (filter === "archived" ? all.filter((p) => !p.is_active) : activeAll)
    .filter((p) => !sp.cat || p.category === sp.cat)
    .filter((p) => filter !== "low" || p.stock <= p.reorder_level)
    .filter((p) => filter !== "out" || p.stock <= 0)
    .filter((p) => !q || `${p.name} ${p.brand ?? ""} ${p.sku ?? ""} ${p.category} ${p.aliases.join(" ")}`.toLowerCase().includes(q));
  const stockValue = activeAll.reduce((s, p) => s + p.stock * Number(p.cost_price ?? p.price), 0);
  const low = activeAll.filter((p) => p.stock <= p.reorder_level).length;
  const out = activeAll.filter((p) => p.stock <= 0).length;
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: sp.q, cat: sp.cat, filter: sp.filter, view: sp.view, ...patch };
    Object.entries(merged).forEach(([k, v]) => v && v !== "all" && p.set(k, v));
    return `/inventory${p.size ? "?" + p.toString() : ""}`;
  };

  return (
    <div>
      <PageHeader title="Inventory" subtitle="Your product catalogue, stock and prices. The AI Order Desk matches orders against this list." actions={<ProductFormButton />} />

      {/* KPIs */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Products", value: String(activeAll.length), icon: Package, tone: "blue" as const, href: href({ filter: "all" }) },
          { label: "Stock value (cost)", value: compactINR(stockValue), icon: IndianRupee, tone: "teal" as const, href: href({}) },
          { label: "Low stock", value: String(low), icon: AlertTriangle, tone: "amber" as const, href: href({ filter: "low" }) },
          { label: "Out of stock", value: String(out), icon: Archive, tone: "red" as const, href: href({ filter: "out" }) },
        ].map((k) => (
          <Link key={k.label} href={k.href} className="card flex items-center gap-3.5 p-4 transition hover:-translate-y-0.5">
            <IconTile tone={k.tone} size={46}><k.icon className="size-5" /></IconTile>
            <div>
              <div className="text-[22px] leading-tight font-bold tracking-tight">{k.value}</div>
              <div className="text-[12.5px] text-muted">{k.label}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Category rail */}
      <div className="rail -mx-4 mb-5 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <Link href={href({ cat: undefined })} className={cn("flex shrink-0 items-center gap-2.5 rounded-2xl py-2 pr-4 pl-2 ring-1 transition", !sp.cat ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-subtle")}>
          <span className={cn("grid size-10 place-items-center rounded-xl", !sp.cat ? "bg-white/15" : "bg-subtle")}><LayoutGrid className="size-5" /></span>
          <span className="text-[13.5px] font-bold">All <span className="opacity-60">{activeAll.length}</span></span>
        </Link>
        {CATEGORIES.map((c) => {
          const n = activeAll.filter((p) => p.category === c.name).length;
          if (!n) return null;
          const on = sp.cat === c.name;
          return (
            <Link key={c.name} href={href({ cat: on ? undefined : c.name })} className={cn("flex shrink-0 items-center gap-2.5 rounded-2xl py-2 pr-4 pl-2 ring-1 transition", on ? "ring-2" : "bg-white ring-line hover:bg-subtle")} style={on ? { background: c.bg, boxShadow: `inset 0 0 0 2px ${c.fg}` } : undefined}>
              <span className="relative size-10 overflow-hidden rounded-xl" style={{ background: c.bg }}><Image src={c.image} alt="" fill className="object-cover" unoptimized /></span>
              <span className="text-[13.5px] font-bold" style={on ? { color: c.fg } : undefined}>{c.name} <span className="opacity-60">{n}</span></span>
            </Link>
          );
        })}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <form action="/inventory" className="relative flex-1">
          {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
          <input name="q" defaultValue={sp.q} placeholder="Search by name, brand, SKU or what customers call it" className="field rounded-full pl-10" />
        </form>
        <div className="flex gap-2">
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-line">
            {[["all", "All"], ["low", "Low"], ["out", "Out"], ["archived", "Archived"]].map(([k, l]) => (
              <Link key={k} href={href({ filter: k })} className={cn("rounded-lg px-3 py-1.5 text-[13px] font-semibold", filter === k ? "bg-subtle text-ink" : "text-muted")}>{l}</Link>
            ))}
          </div>
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-line">
            <Link href={href({ view: "grid" })} aria-label="Grid view" className={cn("rounded-lg px-2.5 py-1.5", view === "grid" ? "bg-subtle text-ink" : "text-muted")}><LayoutGrid className="size-4" /></Link>
            <Link href={href({ view: "table" })} aria-label="Table view" className={cn("rounded-lg px-2.5 py-1.5", view === "table" ? "bg-subtle text-ink" : "text-muted")}><List className="size-4" /></Link>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <Card><EmptyState title={all.length ? "No products match" : "Your catalogue is empty"} body={all.length ? "Try another search or filter." : "Add the products you sell. The AI uses this list to read orders."} action={!all.length ? <ProductFormButton /> : undefined} /></Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {list.map((p) => {
            const s = stockState(p);
            return (
              <Link key={p.id} href={`/inventory/${p.id}`} className="card group flex flex-col overflow-hidden p-2.5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]">
                <div className="relative">
                  <ProductThumb category={p.category} imageUrl={p.image_url} alt={p.name} size="fill" rounded="rounded-2xl" className="aspect-square w-full" />
                  <span className="absolute top-2 left-2"><Badge tone={s.tone} className="bg-white/95 shadow-sm">{s.label}</Badge></span>
                </div>
                <div className="flex flex-1 flex-col px-1.5 pt-3 pb-1">
                  <div className="text-[11.5px] font-bold tracking-wide text-muted uppercase">{p.brand ?? p.category}</div>
                  <div className="mt-0.5 line-clamp-2 text-[14px] leading-snug font-semibold group-hover:text-brand-600">{p.name}</div>
                  <div className="mt-auto pt-3">
                    <div className="flex items-end justify-between">
                      <div><span className="text-[17px] font-bold tnum">{money(p.price)}</span><span className="text-[12px] text-muted">/{p.unit}</span></div>
                      <div className={cn("text-[12.5px] font-bold tnum", s.tone === "green" ? "text-mint" : s.tone === "amber" ? "text-amber" : "text-rose")}>{qty(p.stock)} {p.unit}</div>
                    </div>
                    <Meter value={p.stock} max={Math.max(p.reorder_level * 3, p.stock, 1)} tone={s.tone} className="mt-2" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[14px]">
            <thead className="border-b border-line text-[12px] font-semibold text-muted">
              <tr><th className="px-5 py-3.5">Product</th><th className="px-3">Category</th><th className="px-3">SKU</th><th className="px-3 text-right">Price</th><th className="px-3 text-right">GST</th><th className="px-3 text-right">Stock</th><th className="px-5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((p) => {
                const s = stockState(p);
                return (
                  <tr key={p.id} className="hover:bg-subtle">
                    <td className="px-5 py-2.5">
                      <Link href={`/inventory/${p.id}`} className="flex items-center gap-3">
                        <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={40} rounded="rounded-xl" />
                        <span><span className="block font-semibold hover:text-brand-600">{p.name}</span><span className="block text-[12px] text-muted">{p.brand}</span></span>
                      </Link>
                    </td>
                    <td className="px-3 text-muted">{p.category}</td>
                    <td className="px-3 text-muted">{p.sku}</td>
                    <td className="px-3 text-right font-semibold tnum">{money(p.price)}<span className="text-[12px] font-normal text-muted">/{p.unit}</span></td>
                    <td className="px-3 text-right tnum">{Number(p.gst_rate)}%</td>
                    <td className="px-3 text-right font-bold tnum">{qty(p.stock)}</td>
                    <td className="px-5"><Badge tone={s.tone}>{s.label}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
