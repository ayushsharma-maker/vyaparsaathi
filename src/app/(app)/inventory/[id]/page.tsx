import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Avatar, Badge, Card, CardHeader, EmptyState, Meter, ProductThumb } from "@/components/ui";
import { date, money, qty, timeAgo } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Product } from "@/lib/types";
import { ProductFormButton } from "../product-form";
import { ArchiveButton, StockButton } from "./product-actions";

const REASON: Record<string, string> = { opening: "Opening stock", purchase: "Purchase", adjustment: "Correction", order: "Order confirmed", order_cancelled: "Order cancelled", return: "Customer return" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, business } = await requireBusiness();
  const { data: raw } = await supabase.from("products").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!raw) notFound();
  const p = { ...raw, price: Number(raw.price), stock: Number(raw.stock), reorder_level: Number(raw.reorder_level) } as Product;

  const [{ data: moves }, { data: rates }, { data: sold }] = await Promise.all([
    supabase.from("stock_movements").select("*").eq("product_id", id).order("created_at", { ascending: false }).limit(40),
    supabase.from("customer_prices").select("price, customer:customers(id, name, city)").eq("product_id", id),
    supabase.from("order_items").select("qty, line_total, order:orders!inner(id, number, status, created_at, customer:customers(name))").eq("product_id", id).order("id", { ascending: false }).limit(200),
  ]);
  const orderRefs = new Map<string, string>();
  for (const s of sold ?? []) {
    const o = s.order as unknown as { id: string; number: string };
    if (o) orderRefs.set(o.id, o.number);
  }
  const live = (sold ?? []).filter((s) => (s.order as unknown as { status: string }).status !== "cancelled");
  const unitsSold = live.reduce((a, s) => a + Number(s.qty), 0);
  const revenue = live.reduce((a, s) => a + Number(s.line_total), 0);
  const margin = p.cost_price ? ((p.price - Number(p.cost_price)) / p.price) * 100 : null;
  const tone = p.stock <= 0 ? "red" : p.stock <= p.reorder_level ? "amber" : "green";

  return (
    <div>
      <Link href="/inventory" className="mb-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Inventory</Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-6 sm:flex-row">
            <ProductThumb category={p.category} imageUrl={p.image_url} alt={p.name} size="fill" className="aspect-square w-full shrink-0 sm:w-56" rounded="rounded-3xl" />
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="slate" dot={false}>{p.category}</Badge>
                {!p.is_active && <Badge tone="red">Archived</Badge>}
                {p.sku && <span className="text-[12px] font-semibold text-muted">SKU {p.sku}</span>}
              </div>
              <h1 className="mt-2 text-[24px] leading-tight font-bold tracking-tight">{p.name}</h1>
              <p className="mt-1 text-[14px] text-muted">{p.brand ?? "No brand"} · HSN {p.hsn ?? "—"} · GST {Number(p.gst_rate)}%</p>
              <div className="mt-5 flex items-end gap-2">
                <span className="text-[32px] leading-none font-bold tracking-tight tnum">{money(p.price)}</span>
                <span className="pb-1 text-[14px] text-muted">per {p.unit}, before GST</span>
              </div>
              {p.cost_price != null && <p className="mt-1.5 text-[13px] text-muted">Purchase price {money(p.cost_price)}{margin != null && <> · margin <b className="text-ink">{margin.toFixed(1)}%</b></>}</p>}
              {p.aliases.length > 0 && (
                <div className="mt-4">
                  <div className="eyebrow mb-1.5">Customers also call it</div>
                  <div className="flex flex-wrap gap-1.5">{p.aliases.map((a) => <span key={a} className="rounded-full bg-subtle px-2.5 py-1 text-[12.5px] font-medium">{a}</span>)}</div>
                </div>
              )}
              <div className="mt-auto flex flex-wrap gap-2 pt-6">
                <StockButton productId={p.id} unit={p.unit} stock={p.stock} />
                <ProductFormButton product={p} variant="secondary" />
                <ArchiveButton id={p.id} active={p.is_active} />
              </div>
            </div>
          </div>
        </Card>

        <div className="grid gap-4">
          <Card className="p-5" style={{ background: tone === "green" ? "#e8f7ef" : tone === "amber" ? "#fff4dc" : "#fdecec" }}>
            <div className="eyebrow">Stock in hand</div>
            <div className="mt-1 flex items-end gap-2">
              <span className="text-[40px] leading-none font-bold tracking-tight tnum">{qty(p.stock)}</span>
              <span className="pb-1.5 text-[15px] font-semibold text-muted">{p.unit}</span>
            </div>
            <Meter value={p.stock} max={Math.max(p.reorder_level * 3, p.stock, 1)} tone={tone} className="mt-4 bg-white/70" />
            <p className="mt-2.5 text-[13px] text-muted">
              {tone === "red" ? "Out of stock. Orders for this item will be flagged on the Order Desk." : tone === "amber" ? `Below the alert level of ${p.reorder_level}. Time to reorder.` : `Alert when below ${p.reorder_level} ${p.unit}.`}
            </p>
          </Card>
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-5"><div className="eyebrow">Sold</div><div className="mt-1 text-[24px] font-bold tnum">{qty(unitsSold)} <span className="text-[13px] font-semibold text-muted">{p.unit}</span></div><div className="text-[12.5px] text-muted">in {live.length} orders</div></Card>
            <Card className="p-5"><div className="eyebrow">Revenue</div><div className="mt-1 text-[24px] font-bold tnum">{money(revenue).replace(/\.\d+$/, "")}</div><div className="text-[12.5px] text-muted">incl. GST</div></Card>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title="Stock history" subtitle="Every change, with the reason. Order deductions happen once, at confirmation." />
          {!moves?.length ? (
            <EmptyState title="No stock movements yet" />
          ) : (
            <ul className="divide-y divide-line px-2 pb-2">
              {moves.map((m) => {
                const up = Number(m.qty_change) > 0;
                const ref = m.ref_type === "order" && m.ref_id ? orderRefs.get(m.ref_id) : null;
                return (
                  <li key={m.id} className="flex items-center gap-3 px-3 py-3">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", up ? "bg-mint-soft text-mint" : "bg-rose-soft text-rose")}>{up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold">
                        {REASON[m.reason] ?? m.reason}
                        {m.ref_id && m.ref_type === "order" && <Link href={`/orders/${m.ref_id}`} className="ml-1.5 text-brand-600 hover:underline">{ref ?? "View order"}</Link>}
                      </div>
                      <div className="truncate text-[12.5px] text-muted">{m.note ?? date(m.created_at, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</div>
                    </div>
                    <div className="text-right">
                      <div className={cn("text-[14px] font-bold tnum", up ? "text-mint" : "text-rose")}>{up ? "+" : ""}{qty(m.qty_change)}</div>
                      <div className="text-[12px] text-muted tnum">bal {qty(m.balance_after)} · {timeAgo(m.created_at)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Special customer rates" subtitle={`Base price ${money(p.price)}. Edit rates from each customer's page.`} />
          {!rates?.length ? (
            <EmptyState title="No special rates" body="All customers get the base price." />
          ) : (
            <ul className="divide-y divide-line px-2 pb-2">
              {rates.map((r) => {
                const c = r.customer as unknown as { id: string; name: string; city: string | null };
                const diff = ((Number(r.price) - p.price) / p.price) * 100;
                return (
                  <li key={c.id}>
                    <Link href={`/customers/${c.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-subtle">
                      <Avatar name={c.name} size={36} />
                      <div className="min-w-0 flex-1"><div className="truncate text-[14px] font-semibold">{c.name}</div><div className="text-[12.5px] text-muted">{c.city}</div></div>
                      <div className="text-right"><div className="text-[14px] font-bold tnum">{money(r.price)}</div><div className={cn("text-[12px] font-semibold", diff < 0 ? "text-mint" : "text-amber")}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</div></div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
