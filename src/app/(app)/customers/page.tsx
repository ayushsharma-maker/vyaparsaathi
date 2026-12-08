import Link from "next/link";
import { Suspense } from "react";
import { MapPin, Phone, Search, Users, Wallet, AlertCircle, TrendingUp } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { customerBalances } from "@/lib/data";
import { Avatar, Badge, Card, EmptyState, IconTile, Meter, PageHeader } from "@/components/ui";
import { compactINR, money0, timeAgo } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CustomerFormButton } from "./customer-form";

export const metadata = { title: "Customers" };

const CARD_TINTS = ["#eef2ff", "#fde7d9", "#e3f4f1", "#f1edfe", "#fff7e0", "#e8f3fd"];

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; new?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const rows = await customerBalances(supabase, business.id);
  const q = (sp.q ?? "").toLowerCase().trim();
  const sort = sp.sort ?? "name";
  const list = rows
    .filter((c) => !q || `${c.name} ${c.contact_person ?? ""} ${c.phone ?? ""} ${c.city ?? ""} ${c.gstin ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => (sort === "due" ? b.outstanding - a.outstanding : sort === "revenue" ? b.revenue - a.revenue : sort === "recent" ? (b.last_order_at ?? "").localeCompare(a.last_order_at ?? "") : a.name.localeCompare(b.name)));
  const totalDue = rows.reduce((s, c) => s + Math.max(0, c.outstanding), 0);
  const overLimit = rows.filter((c) => Number(c.credit_limit) > 0 && c.outstanding > Number(c.credit_limit)).length;
  const revenue = rows.reduce((s, c) => s + c.revenue, 0);
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ q: sp.q, sort: sp.sort, ...patch }).forEach(([k, v]) => v && p.set(k, v));
    return `/customers${p.size ? "?" + p : ""}`;
  };

  return (
    <div>
      <PageHeader title="Customers" subtitle="Contractors, builders and retailers you supply, with their special rates and dues." actions={<Suspense><CustomerFormButton defaultState={business.state} autoOpen={sp.new === "1"} /></Suspense>} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Customers", value: String(rows.length), icon: Users, tone: "blue" as const },
          { label: "Total due", value: compactINR(totalDue), icon: Wallet, tone: "orange" as const },
          { label: "Over credit limit", value: String(overLimit), icon: AlertCircle, tone: "red" as const },
          { label: "Lifetime business", value: compactINR(revenue), icon: TrendingUp, tone: "teal" as const },
        ].map((k) => (
          <Card key={k.label} className="flex items-center gap-3.5 p-4">
            <IconTile tone={k.tone} size={46}><k.icon className="size-5" /></IconTile>
            <div><div className="text-[22px] leading-tight font-bold tracking-tight">{k.value}</div><div className="text-[12.5px] text-muted">{k.label}</div></div>
          </Card>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <form action="/customers" className="relative flex-1">
          {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
          <input name="q" defaultValue={sp.q} placeholder="Search name, phone, city or GSTIN" className="field rounded-full pl-10" />
        </form>
        <div className="flex rounded-xl bg-white p-1 ring-1 ring-line">
          {[["name", "A–Z"], ["due", "Most due"], ["revenue", "Top buyers"], ["recent", "Recent"]].map(([k, l]) => (
            <Link key={k} href={href({ sort: k === "name" ? undefined : k })} className={cn("rounded-lg px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap", sort === k ? "bg-subtle text-ink" : "text-muted")}>{l}</Link>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <Card><EmptyState title={rows.length ? "No customers match" : "No customers yet"} body={rows.length ? "Try another search." : "Add the businesses you supply to start making quotations."} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c, i) => {
            const limit = Number(c.credit_limit);
            const over = limit > 0 && c.outstanding > limit;
            const interstate = c.state_code && c.state_code !== business.state_code;
            return (
              <Link key={c.id} href={`/customers/${c.id}`} className="card group flex flex-col p-2.5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]">
                <div className="rounded-[18px] p-4" style={{ background: CARD_TINTS[i % CARD_TINTS.length] }}>
                  <div className="flex items-start gap-3">
                    <Avatar name={c.name} size={44} className="ring-2 ring-white" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15.5px] font-bold group-hover:text-brand-600">{c.name}</div>
                      <div className="truncate text-[12.5px] text-ink-2/70">{c.contact_person ?? "No contact person"}</div>
                    </div>
                    {interstate && <Badge tone="violet" dot={false}>IGST</Badge>}
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <div className="text-[11px] font-bold tracking-wide text-ink-2/60 uppercase">Due</div>
                      <div className={cn("text-[22px] leading-tight font-bold tnum", c.outstanding > 0 ? (over ? "text-rose" : "text-ink") : "text-mint")}>{money0(c.outstanding)}</div>
                    </div>
                    {over ? <Badge tone="red">Over limit</Badge> : c.outstanding <= 0 ? <Badge tone="green">Clear</Badge> : null}
                  </div>
                  {limit > 0 && <Meter value={Math.max(0, c.outstanding)} max={limit} tone={over ? "red" : "blue"} className="mt-2 bg-white/70" />}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2 pt-3 pb-1.5 text-[12.5px] text-muted">
                  {c.city && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{c.city}</span>}
                  {c.phone && <span className="flex items-center gap-1"><Phone className="size-3.5" />{c.phone}</span>}
                  <span className="ml-auto font-semibold text-ink-2">{c.order_count} orders{c.last_order_at ? ` · ${timeAgo(c.last_order_at)}` : ""}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
