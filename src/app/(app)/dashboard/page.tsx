import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Boxes, FileText, MessageCircle, Mic, FileUp, Image as ImageIcon, Sparkles, TrendingUp, UserPlus, Wallet, ShoppingBag, AlertTriangle, Maximize2 } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { customerBalances } from "@/lib/data";
import { Avatar, Badge, Card, CardHeader, IconTile, LinkButton, Meter, ProductThumb, Segments } from "@/components/ui";
import { Gauge, RevenueArea } from "@/components/charts";
import { CHANNELS, ORDER_FLOW, ORDER_STATUS, QUOTE_STATUS } from "@/lib/constants";
import { compactINR, money0, qty, timeAgo } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata = { title: "Overview" };

const channelIcon = { whatsapp: MessageCircle, voice: Mic, document: FileUp, image: ImageIcon, text: MessageCircle } as const;

export default async function Dashboard() {
  const { supabase, business, fullName } = await requireBusiness();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: orders }, { data: quotes }, { data: inbox }, { data: products }, balances] = await Promise.all([
    supabase.from("orders").select("id, number, status, total, amount_paid, created_at, customer:customers(name), order_items(count)").eq("business_id", business.id).gte("created_at", since).order("created_at", { ascending: false }),
    supabase.from("quotations").select("id, number, status, total, valid_until, created_at, customer:customers(name)").eq("business_id", business.id).in("status", ["draft", "sent", "approved"]).order("created_at", { ascending: false }),
    supabase.from("inbound_messages").select("id, channel, sender_name, raw_text, file_name, created_at, is_sample").eq("business_id", business.id).in("status", ["new", "reviewed"]).order("created_at", { ascending: false }).limit(4),
    supabase.from("products").select("id, name, brand, category, unit, stock, reorder_level, image_url").eq("business_id", business.id).eq("is_active", true),
    customerBalances(supabase, business.id),
  ]);

  type O = NonNullable<typeof orders>[number] & { customer: { name: string } | null; order_items: { count: number }[] };
  const os = (orders ?? []) as unknown as O[];
  const live = os.filter((o) => o.status !== "cancelled");
  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const dayKey = (d: string) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const today = live.filter((o) => dayKey(o.created_at) === todayKey);
  const todaySales = today.reduce((s, o) => s + Number(o.total), 0);
  const monthSales = live.reduce((s, o) => s + Number(o.total), 0);
  const prevWeek = live.filter((o) => Date.now() - new Date(o.created_at).getTime() > 7 * 864e5 && Date.now() - new Date(o.created_at).getTime() <= 14 * 864e5).reduce((s, o) => s + Number(o.total), 0);
  const thisWeek = live.filter((o) => Date.now() - new Date(o.created_at).getTime() <= 7 * 864e5).reduce((s, o) => s + Number(o.total), 0);
  const weekChange = prevWeek > 0 ? Math.round(((thisWeek - prevWeek) / prevWeek) * 100) : null;
  const toDispatch = live.filter((o) => ["pending", "confirmed", "packed"].includes(o.status));

  const series: { label: string; revenue: number; orders: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const k = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const dayOrders = live.filter((o) => dayKey(o.created_at) === k);
    series.push({ label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }), revenue: dayOrders.reduce((s, o) => s + Number(o.total), 0), orders: dayOrders.length });
  }

  const outstanding = balances.reduce((s, c) => s + Math.max(0, c.outstanding), 0);
  const billed = live.reduce((s, o) => s + Number(o.total), 0);
  const collected = live.reduce((s, o) => s + Number(o.amount_paid), 0);
  const collectionRate = billed > 0 ? Math.round((collected / billed) * 100) : 0;
  const low = (products ?? []).filter((p) => Number(p.stock) <= Number(p.reorder_level)).sort((a, b) => Number(a.stock) / Math.max(1, Number(a.reorder_level)) - Number(b.stock) / Math.max(1, Number(b.reorder_level)));
  const topCustomers = [...balances].sort((a, b) => b.revenue - a.revenue).slice(0, 4);
  type Q = NonNullable<typeof quotes>[number] & { customer: { name: string } | null };
  const qs = (quotes ?? []) as unknown as Q[];
  const pendingQuoteValue = qs.reduce((s, q) => s + Number(q.total), 0);
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = (fullName ?? "").split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <p className="text-[14px] font-semibold text-muted">{greet}{first ? `, ${first}` : ""} 👋</p>
        <h1 className="text-[28px] font-bold tracking-tight sm:text-[32px]">Here’s your business today</h1>
      </div>

      {/* ---------- Hero row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#3f57e0_0%,#4f6bf6_45%,#8fa3ff_100%)] p-6 text-white shadow-[var(--shadow-pop)] sm:p-8">
          <div className="absolute -right-10 -bottom-16 size-72 rounded-full bg-white/10" />
          <div className="relative grid gap-6 md:grid-cols-[1fr_1.1fr] md:items-center">
            <div>
              <div className="text-[14px] font-semibold text-white/75">Sales today</div>
              <div className="mt-1 text-[48px] leading-none font-bold tracking-tight tnum sm:text-[56px]">{compactINR(todaySales)}</div>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-2xl bg-white/15"><ShoppingBag className="size-5" /></span>
                  <div>
                    <div className="text-[12px] text-white/70">Orders today</div>
                    <div className="text-[18px] font-bold">{today.length}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-2xl bg-white/15"><TrendingUp className="size-5" /></span>
                  <div>
                    <div className="text-[12px] text-white/70">This week</div>
                    <div className="text-[18px] font-bold">
                      {compactINR(thisWeek)} {weekChange != null && <span className="text-[12px] font-semibold text-white/80">{weekChange >= 0 ? "▲" : "▼"} {Math.abs(weekChange)}%</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="hidden rounded-3xl bg-white/95 p-3 md:block">
              <Image src="/illustrations/hero.svg" alt="" width={420} height={300} className="h-auto w-full" priority unoptimized />
            </div>
          </div>
          <Link href="/reports" className="absolute right-0 bottom-0 hidden items-center gap-2 rounded-tl-[22px] bg-ink px-5 py-3 text-[13px] font-bold tracking-wide uppercase md:flex">
            View full report <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="rounded-[28px] bg-peach p-6 shadow-[var(--shadow-card)] sm:p-7">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[15px] font-bold">Payment collection</div>
              <div className="mt-2 flex items-start gap-1">
                <span className="text-[48px] leading-none font-bold tracking-tight">{collectionRate}</span>
                <span className="mt-1 text-[16px] font-bold">%</span>
              </div>
            </div>
            <Gauge value={collectionRate} size={140} track="#ffffff" />
          </div>
          <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">
            Of {compactINR(billed)} billed in the last 30 days, <b>{compactINR(collected)}</b> is collected. <b>{compactINR(outstanding)}</b> is still due from customers.
          </p>
          <Link href="/customers?sort=due" className="mt-5 flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 shadow-sm">
            <IconTile tone="orange" size={38}><Wallet className="size-[18px]" /></IconTile>
            <span className="flex-1 text-[13px] font-semibold">See who needs a payment reminder</span>
            <span className="grid size-8 place-items-center rounded-full bg-orange text-white"><ArrowRight className="size-4" /></span>
          </Link>
        </div>
      </div>

      {/* ---------- Quick actions (project-card style) */}
      <div className="rail -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        {[
          { href: "/order-desk?new=1", title: "Read a new order", sub: "WhatsApp, voice, photo or PDF", icon: Sparkles, cls: "bg-brand-500 text-white", seg: [inbox?.length ?? 0, 5], foot: `${inbox?.length ?? 0} waiting` },
          { href: "/quotations/new", title: "Make a quotation", sub: "With GST and customer rates", icon: FileText, cls: "bg-ink text-white", seg: [qs.length, 6], foot: `${qs.length} open` },
          { href: "/orders?status=active", title: "Dispatch orders", sub: "Confirm, pack and send", icon: ShoppingBag, cls: "bg-orange text-white", seg: [toDispatch.length, 6], foot: `${toDispatch.length} to dispatch` },
          { href: "/inventory?filter=low", title: "Refill stock", sub: "Items below reorder level", icon: Boxes, cls: "bg-teal text-white", seg: [low.length, 6], foot: `${low.length} low` },
        ].map((a) => (
          <Link key={a.href} href={a.href} className={cn("group relative min-w-[240px] snap-start overflow-hidden rounded-[24px] p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5", a.cls)}>
            <div className="absolute -top-10 -right-10 size-32 rounded-full bg-white/10" />
            <div className="flex items-start justify-between">
              <a.icon className="size-6" />
              <ArrowUpRight className="size-5 opacity-70 transition group-hover:opacity-100" />
            </div>
            <div className="mt-5 text-[17px] font-bold">{a.title}</div>
            <div className="text-[13px] opacity-75">{a.sub}</div>
            <Segments total={a.seg[1]} filled={Math.min(a.seg[0], a.seg[1])} light className="mt-5" />
            <div className="mt-2 text-[12px] font-semibold opacity-85">{a.foot}</div>
          </Link>
        ))}
      </div>

      {/* ---------- Chart + inbox */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
        <Card className="card-pad">
          <CardHeader
            title="Sales, last 30 days"
            subtitle={`${live.length} orders · ${money0(monthSales)} including GST`}
            action={<LinkButton href="/reports" variant="secondary" size="sm">Reports</LinkButton>}
          />
          <RevenueArea data={series} />
        </Card>

        <Card className="card-pad">
          <CardHeader
            title={<span className="flex items-center gap-2">AI order inbox <Badge tone="violet" dot={false}>AI</Badge></span>}
            subtitle="New orders waiting for your review"
            action={<LinkButton href="/order-desk" variant="soft" size="sm">Open desk</LinkButton>}
          />
          {inbox?.length ? (
            <div className="space-y-2.5">
              {inbox.map((m) => {
                const I = channelIcon[m.channel as keyof typeof channelIcon] ?? MessageCircle;
                const ch = CHANNELS[m.channel];
                return (
                  <Link key={m.id} href={`/order-desk?m=${m.id}`} className="flex items-center gap-3 rounded-2xl p-2.5 ring-1 ring-line transition hover:bg-subtle">
                    <IconTile tone={ch.tone} size={42}><I className="size-[18px]" /></IconTile>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-bold">{m.sender_name ?? "Unknown sender"}</span>
                        <span className="shrink-0 text-[11px] text-faint">{timeAgo(m.created_at)}</span>
                      </div>
                      <div className="truncate text-[12.5px] text-muted">{m.file_name ?? m.raw_text?.split("\n").find((l: string) => /\d/.test(l)) ?? m.raw_text}</div>
                    </div>
                    <ArrowRight className="size-4 text-faint" />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center py-6 text-center">
              <Image src="/illustrations/ai-desk.svg" alt="" width={180} height={130} unoptimized />
              <p className="mt-3 text-[14px] text-muted">No new orders. Paste a WhatsApp message to try it.</p>
            </div>
          )}
        </Card>
      </div>

      {/* ---------- Order line (POS style rail) */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-[18px] font-bold tracking-tight">Order line</h2>
            <p className="text-[13px] text-muted">Latest orders and where they are</p>
          </div>
          <Link href="/orders" className="text-[13px] font-bold text-brand-600 hover:underline">All orders</Link>
        </div>
        <div className="rail -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {os.slice(0, 8).map((o) => {
            const st = ORDER_STATUS[o.status];
            const step = Math.max(0, ORDER_FLOW.indexOf(o.status as (typeof ORDER_FLOW)[number]));
            return (
              <div key={o.id} className="card min-w-[290px] snap-start p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[16px] font-bold">Order #{o.number.split("-").pop()}</span>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[13px] text-muted">
                  <span className="truncate pr-2">{o.customer?.name}</span>
                  <span className="shrink-0">{timeAgo(o.created_at)}</span>
                </div>
                <div className="mt-3 text-[20px] font-bold tracking-tight tnum">{money0(o.total)}</div>
                {o.status !== "cancelled" && <Segments total={5} filled={step + 1} className="mt-3" />}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link href={`/orders/${o.id}`} className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-semibold text-brand-600 ring-1 ring-brand-200 hover:bg-brand-50">
                    {o.order_items?.[0]?.count ?? 0} items <Maximize2 className="size-3.5" />
                  </Link>
                  <Link href={`/orders/${o.id}`} className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 py-2.5 text-[13px] font-semibold text-white hover:bg-brand-600">
                    {o.status === "pending" ? "Confirm" : o.status === "delivered" ? "View" : "Update"}
                  </Link>
                </div>
              </div>
            );
          })}
          {os.length === 0 && <div className="card w-full p-8 text-center text-[14px] text-muted">No orders in the last 30 days yet.</div>}
        </div>
      </section>

      {/* ---------- Bottom row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <Card className="card-pad">
          <CardHeader
            title={<span className="flex items-center gap-2"><AlertTriangle className="size-[18px] text-rose" /> Low stock</span>}
            subtitle={`${low.length} items at or below reorder level`}
            action={<LinkButton href="/inventory?filter=low" variant="secondary" size="sm">View all</LinkButton>}
          />
          <div className="space-y-3">
            {low.slice(0, 5).map((p) => (
              <Link href={`/inventory/${p.id}`} key={p.id} className="flex items-center gap-3 rounded-2xl p-1.5 hover:bg-subtle">
                <ProductThumb category={p.category} imageUrl={p.image_url} alt={p.name} size={48} rounded="rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold">{p.name}</div>
                  <Meter value={Number(p.stock)} max={Number(p.reorder_level) * 2} tone={Number(p.stock) <= Number(p.reorder_level) / 2 ? "red" : "amber"} className="mt-1.5" />
                </div>
                <div className="text-right">
                  <div className={cn("text-[14px] font-bold tnum", Number(p.stock) <= Number(p.reorder_level) / 2 ? "text-rose" : "text-amber")}>{qty(p.stock)}</div>
                  <div className="text-[11px] text-faint">{p.unit} left</div>
                </div>
              </Link>
            ))}
            {low.length === 0 && <p className="py-6 text-center text-[14px] text-muted">All items are well stocked. 🎉</p>}
          </div>
        </Card>

        <Card className="card-pad">
          <CardHeader title="Pending quotations" subtitle={`${qs.length} open · ${compactINR(pendingQuoteValue)} potential sales`} action={<LinkButton href="/quotations" variant="secondary" size="sm">View all</LinkButton>} />
          <div className="divide-y divide-line">
            {qs.slice(0, 5).map((q) => (
              <Link key={q.id} href={`/quotations/${q.id}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <IconTile tone="blue" size={40}><FileText className="size-[18px]" /></IconTile>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold">{q.customer?.name}</div>
                  <div className="text-[12px] text-muted">{q.number} · {timeAgo(q.created_at)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[14px] font-bold tnum">{money0(q.total)}</div>
                  <Badge tone={QUOTE_STATUS[q.status].tone} className="mt-1">{QUOTE_STATUS[q.status].label}</Badge>
                </div>
              </Link>
            ))}
            {qs.length === 0 && <p className="py-6 text-center text-[14px] text-muted">No open quotations.</p>}
          </div>
        </Card>

        <Card className="card-pad lg:col-span-2 2xl:col-span-1">
          <CardHeader title="Top customers" subtitle="By business this quarter" action={<LinkButton href="/customers" variant="secondary" size="sm"><UserPlus className="size-4" /> Add</LinkButton>} />
          <div className="divide-y divide-line">
            {topCustomers.map((c, i) => (
              <Link key={c.id} href={`/customers/${c.id}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={c.name} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold">{c.name}</div>
                  <div className="text-[12px] text-muted">{c.order_count} orders · {c.city}</div>
                </div>
                <div className="text-right">
                  <div className="text-[14px] font-bold tnum">{compactINR(c.revenue)}</div>
                  <div className={cn("text-[11px] font-semibold", c.outstanding > 0 ? "text-orange" : "text-mint")}>{c.outstanding > 0 ? `${compactINR(c.outstanding)} due` : "No dues"}</div>
                </div>
                <span className={cn("ml-1 hidden w-9 rounded-lg py-1 text-center text-[12px] font-bold sm:block", ["bg-orange-soft text-orange", "bg-teal-soft text-teal", "bg-violet-soft text-violet", "bg-brand-50 text-brand-600"][i])}>#{i + 1}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
