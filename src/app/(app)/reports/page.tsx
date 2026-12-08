import Image from "next/image";
import Link from "next/link";
import { BarChart3, FileCheck2, IndianRupee, Percent, ShoppingCart, Sparkles, Wallet } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Card, CardHeader, EmptyState, IconTile, Meter, PageHeader, ProductThumb } from "@/components/ui";
import { Donut, Gauge, HBars, RevenueArea, TrackBars } from "@/components/charts";
import { CATEGORIES, categoryStyle, CHANNELS } from "@/lib/constants";
import { compactINR, money0, qty } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata = { title: "Reports" };

const PERIODS = [
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
  { key: "365", label: "12 months" },
];

type OI = { qty: number; taxable_amount: number; line_total: number; product: { id: string; name: string; category: string; unit: string; cost_price: number | null; image_url: string | null } | null };
type O = { id: string; status: string; total: number; amount_paid: number; tax_total: number; created_at: string; customer: { id: string; name: string } | null; order_items: OI[] };

export default async function Page({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const sp = await searchParams;
  const period = PERIODS.find((p) => p.key === sp.period)?.key ?? "30";
  const days = Number(period);
  const { supabase, business } = await requireBusiness();
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const prevSince = new Date(Date.now() - 2 * days * 864e5).toISOString();

  const [{ data: ordersRaw }, { data: prevRaw }, { data: quotes }, { data: msgs }, { data: products }] = await Promise.all([
    supabase.from("orders").select("id, status, total, amount_paid, tax_total, created_at, customer:customers(id, name), order_items(qty, taxable_amount, line_total, product:products(id, name, category, unit, cost_price, image_url))").eq("business_id", business.id).gte("created_at", since).neq("status", "cancelled"),
    supabase.from("orders").select("total").eq("business_id", business.id).gte("created_at", prevSince).lt("created_at", since).neq("status", "cancelled"),
    supabase.from("quotations").select("status, total").eq("business_id", business.id).gte("created_at", since),
    supabase.from("inbound_messages").select("channel, status, ai_mode").eq("business_id", business.id).gte("created_at", since),
    supabase.from("products").select("id, name, category, unit, stock, reorder_level, price, cost_price, image_url").eq("business_id", business.id).eq("is_active", true),
  ]);
  const orders = (ordersRaw ?? []) as unknown as O[];
  const revenue = orders.reduce((s, o) => s + Number(o.total), 0);
  const prevRevenue = (prevRaw ?? []).reduce((s, o) => s + Number(o.total), 0);
  const change = prevRevenue > 0 ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100) : null;
  const collected = orders.reduce((s, o) => s + Number(o.amount_paid), 0);
  const gst = orders.reduce((s, o) => s + Number(o.tax_total), 0);
  const avg = orders.length ? revenue / orders.length : 0;
  const collectionRate = revenue ? Math.round((collected / revenue) * 100) : 0;

  // Gross margin on lines where purchase price is known
  let marginBase = 0, marginCost = 0;
  for (const o of orders) for (const it of o.order_items) if (it.product?.cost_price != null) { marginBase += Number(it.taxable_amount); marginCost += Number(it.product.cost_price) * Number(it.qty); }
  const margin = marginBase ? ((marginBase - marginCost) / marginBase) * 100 : null;

  // Revenue trend: daily for 30d, weekly for 90d, monthly for 12m
  const tz = "Asia/Kolkata";
  const series: { label: string; revenue: number; orders: number }[] = [];
  if (days === 365) {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      const key = d.toLocaleDateString("en-CA", { timeZone: tz }).slice(0, 7);
      const os = orders.filter((o) => new Date(o.created_at).toLocaleDateString("en-CA", { timeZone: tz }).slice(0, 7) === key);
      series.push({ label: d.toLocaleDateString("en-IN", { month: "short", timeZone: tz }), revenue: os.reduce((s, o) => s + Number(o.total), 0), orders: os.length });
    }
  } else {
    const bucket = days === 90 ? 7 : 1;
    for (let i = days / bucket - 1; i >= 0; i--) {
      const end = Date.now() - i * bucket * 864e5;
      const start = end - bucket * 864e5;
      const os = orders.filter((o) => { const t = new Date(o.created_at).getTime(); return t > start && t <= end; });
      series.push({ label: new Date(end).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: tz }), revenue: os.reduce((s, o) => s + Number(o.total), 0), orders: os.length });
    }
  }

  // Category, product and customer breakdowns
  const byCat = new Map<string, number>();
  const byProduct = new Map<string, { name: string; category: string; image_url: string | null; unit: string; qty: number; value: number }>();
  const byCustomer = new Map<string, { name: string; value: number; orders: number }>();
  for (const o of orders) {
    if (o.customer) {
      const c = byCustomer.get(o.customer.id) ?? { name: o.customer.name, value: 0, orders: 0 };
      c.value += Number(o.total); c.orders += 1;
      byCustomer.set(o.customer.id, c);
    }
    for (const it of o.order_items) {
      if (!it.product) continue;
      byCat.set(it.product.category, (byCat.get(it.product.category) ?? 0) + Number(it.line_total));
      const p = byProduct.get(it.product.id) ?? { name: it.product.name, category: it.product.category, image_url: it.product.image_url, unit: it.product.unit, qty: 0, value: 0 };
      p.qty += Number(it.qty); p.value += Number(it.line_total);
      byProduct.set(it.product.id, p);
    }
  }
  const catData = [...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value: Math.round(value), color: categoryStyle(name).fg }));
  const topProducts = [...byProduct.values()].sort((a, b) => b.value - a.value).slice(0, 6);
  const topCustomers = [...byCustomer.values()].sort((a, b) => b.value - a.value).slice(0, 6).map((c) => ({ name: c.name, value: Math.round(c.value) }));
  const maxProduct = topProducts[0]?.value ?? 1;

  // Weekday pattern
  const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekday = WD.map((label) => ({ label, value: 0 }));
  for (const o of orders) {
    const d = new Date(new Date(o.created_at).toLocaleString("en-US", { timeZone: tz })).getDay();
    weekday[(d + 6) % 7].value += Math.round(Number(o.total));
  }

  // Inventory
  const ps = (products ?? []).map((p) => ({ ...p, stock: Number(p.stock), reorder_level: Number(p.reorder_level), cost: Number(p.cost_price ?? p.price) }));
  const stockByCat = CATEGORIES.map((c) => ({ name: c.name, value: Math.round(ps.filter((p) => p.category === c.name).reduce((s, p) => s + p.stock * p.cost, 0)), color: c.fg })).filter((c) => c.value > 0);
  const stockValue = stockByCat.reduce((s, c) => s + c.value, 0);
  const soldIds = new Set([...byProduct.keys()]);
  const slow = ps.filter((p) => !soldIds.has(p.id) && p.stock > 0).sort((a, b) => b.stock * b.cost - a.stock * a.cost).slice(0, 5);
  const lowCount = ps.filter((p) => p.stock <= p.reorder_level).length;

  // Quotations and AI desk
  const qs = quotes ?? [];
  const quoteWon = qs.filter((q) => q.status === "converted").length;
  const quoteRate = qs.length ? Math.round((quoteWon / qs.length) * 100) : 0;
  const ms = msgs ?? [];
  const aiConverted = ms.filter((m) => m.status === "converted").length;
  const channelCounts = Object.keys(CHANNELS).map((k) => ({ label: CHANNELS[k].label, value: ms.filter((m) => m.channel === k).length })).filter((c) => c.value > 0);

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Sales, collections, products and stock. Cancelled orders are excluded."
        actions={
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-line">
            {PERIODS.map((p) => (
              <Link key={p.key} href={`/reports?period=${p.key}`} className={cn("rounded-lg px-3.5 py-1.5 text-[13px] font-semibold", period === p.key ? "bg-ink text-white" : "text-muted")}>{p.label}</Link>
            ))}
          </div>
        }
      />

      {/* Hero row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="relative overflow-hidden border-0 bg-teal p-6 text-white ring-0 sm:p-7">
          <div className="relative z-10 max-w-[60%] max-sm:max-w-full">
            <div className="text-[13px] font-semibold text-white/75">Sales in the last {PERIODS.find((p) => p.key === period)?.label}</div>
            <div className="mt-2 text-[40px] leading-none font-bold tracking-tight tnum">{money0(revenue)}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
              {change != null && <span className={cn("rounded-full px-2.5 py-1 font-bold", change >= 0 ? "bg-white/20" : "bg-rose/80")}>{change >= 0 ? "▲" : "▼"} {Math.abs(change)}%</span>}
              <span className="text-white/80">vs previous period ({compactINR(prevRevenue)})</span>
            </div>
            <div className="mt-6 grid max-w-md grid-cols-3 gap-3">
              {[["Orders", String(orders.length)], ["Avg order", compactINR(avg)], ["GST billed", compactINR(gst)]].map(([l, v]) => (
                <div key={l} className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm"><div className="text-[11.5px] text-white/75">{l}</div><div className="text-[17px] font-bold tnum">{v}</div></div>
              ))}
            </div>
          </div>
          <Image src="/illustrations/hero.svg" alt="" width={300} height={240} className="pointer-events-none absolute -right-4 -bottom-4 hidden w-[42%] max-w-[320px] sm:block" unoptimized />
        </Card>
        <Card className="flex flex-col items-center justify-center bg-peach p-6 text-center ring-0">
          <div className="eyebrow">Collection rate</div>
          <Gauge value={collectionRate} size={170} track="#ffffff" />
          <div className="-mt-3 text-[34px] leading-none font-bold tracking-tight tnum">{collectionRate}%</div>
          <p className="mt-2 text-[13.5px] text-ink-2/80"><b className="text-ink">{compactINR(collected)}</b> collected of {compactINR(revenue)} billed</p>
          <Link href="/customers?sort=due" className="mt-3 text-[13px] font-bold text-orange hover:underline">See who owes money →</Link>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Gross margin", value: margin != null ? `${margin.toFixed(1)}%` : "—", sub: "where purchase price is set", icon: Percent, tone: "green" as const },
          { label: "Quotes won", value: `${quoteRate}%`, sub: `${quoteWon} of ${qs.length} quotations`, icon: FileCheck2, tone: "violet" as const },
          { label: "AI desk orders", value: String(aiConverted), sub: `of ${ms.length} messages read`, icon: Sparkles, tone: "blue" as const },
          { label: "Stock value", value: compactINR(stockValue), sub: `${lowCount} items low`, icon: Wallet, tone: "amber" as const },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center gap-3"><IconTile tone={k.tone} size={40}><k.icon className="size-[18px]" /></IconTile><span className="text-[13px] font-semibold text-muted">{k.label}</span></div>
            <div className="mt-3 text-[26px] leading-none font-bold tracking-tight tnum">{k.value}</div>
            <div className="mt-1.5 text-[12px] text-muted">{k.sub}</div>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Revenue trend" subtitle={days === 365 ? "By month" : days === 90 ? "By week" : "By day"} action={<span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-muted"><IndianRupee className="size-3.5" /> incl. GST</span>} />
          <div className="px-3 pb-4">{revenue ? <RevenueArea data={series} height={260} /> : <EmptyState title="No sales in this period" />}</div>
        </Card>
        <Card>
          <CardHeader title="Sales by category" />
          <div className="px-5 pb-5">
            {catData.length ? (
              <>
                <Donut data={catData} height={190} centerLabel="Total" centerValue={compactINR(revenue)} />
                <ul className="mt-3 space-y-2">
                  {catData.slice(0, 6).map((c) => (
                    <li key={c.name} className="flex items-center gap-2.5 text-[13.5px]">
                      <span className="size-2.5 rounded-full" style={{ background: c.color }} />
                      <span className="font-medium">{c.name}</span>
                      <span className="ml-auto font-semibold tnum">{compactINR(c.value)}</span>
                      <span className="w-10 text-right text-[12px] text-muted">{Math.round((c.value / revenue) * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : <EmptyState title="No data yet" />}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top products" subtitle="By sales value" />
          <ul className="space-y-3 px-5 pb-5">
            {topProducts.length ? topProducts.map((p, i) => (
              <li key={p.name} className="flex items-center gap-3">
                <span className="w-4 text-[12px] font-bold text-faint">{i + 1}</span>
                <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={40} rounded="rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2"><span className="truncate text-[13.5px] font-semibold">{p.name}</span><span className="ml-auto shrink-0 text-[13.5px] font-bold tnum">{compactINR(p.value)}</span></div>
                  <div className="mt-1 flex items-center gap-2"><Meter value={p.value} max={maxProduct} tone="blue" className="flex-1" /><span className="w-20 shrink-0 text-right text-[11.5px] text-muted">{qty(p.qty)} {p.unit}</span></div>
                </div>
              </li>
            )) : <EmptyState title="No sales yet" />}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Top customers" subtitle="By billed value" />
          <div className="px-3 pb-4">{topCustomers.length ? <HBars data={topCustomers} height={Math.max(180, topCustomers.length * 42)} color="#8b5cf6" /> : <EmptyState title="No sales yet" />}</div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Busiest days" subtitle="Sales by weekday" />
          <div className="px-3 pb-4"><TrackBars data={weekday} height={190} /></div>
        </Card>
        <Card>
          <CardHeader title="Stock value by category" subtitle={`${compactINR(stockValue)} at purchase price`} />
          <div className="px-5 pb-5">
            {stockByCat.length ? (
              <ul className="space-y-2.5">
                {stockByCat.sort((a, b) => b.value - a.value).map((c) => (
                  <li key={c.name}>
                    <div className="mb-1 flex justify-between text-[13px]"><span className="font-medium">{c.name}</span><span className="font-semibold tnum">{compactINR(c.value)}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full" style={{ width: `${(c.value / stockValue) * 100}%`, background: c.color }} /></div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No stock" />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Not selling" subtitle="In stock, no sales this period" />
          <ul className="divide-y divide-line px-2 pb-2">
            {slow.length ? slow.map((p) => (
              <li key={p.id}><Link href={`/inventory/${p.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-subtle">
                <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={36} rounded="rounded-lg" />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{p.name}</span>
                <span className="text-[12.5px] font-semibold text-muted tnum">{compactINR(p.stock * p.cost)}</span>
              </Link></li>
            )) : <li className="px-3 py-6 text-center text-[13.5px] text-muted">Everything in stock sold at least once.</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="AI Order Desk" subtitle="Messages received by channel in this period" action={<Link href="/order-desk" className="text-[13px] font-bold text-brand-600">Open desk →</Link>} />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-[1fr_2fr]">
          <div className="flex items-center gap-4 rounded-2xl bg-brand-50 p-4">
            <IconTile tone="blue" size={48}><BarChart3 className="size-5" /></IconTile>
            <div><div className="text-[26px] font-bold tnum">{ms.length ? Math.round((aiConverted / ms.length) * 100) : 0}%</div><div className="text-[12.5px] text-muted">of messages became quotations</div></div>
          </div>
          <div className="flex flex-wrap gap-3">
            {channelCounts.length ? channelCounts.map((c) => (
              <div key={c.label} className="min-w-[120px] flex-1 rounded-2xl p-4 ring-1 ring-line"><div className="text-[12.5px] font-semibold text-muted">{c.label}</div><div className="text-[22px] font-bold tnum">{c.value}</div></div>
            )) : <p className="py-4 text-[13.5px] text-muted"><ShoppingCart className="mr-1.5 inline size-4" />No messages in this period.</p>}
          </div>
        </div>
      </Card>
    </div>
  );
}
