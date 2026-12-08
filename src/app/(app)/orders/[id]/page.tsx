import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CheckCircle2, Clock, FileText, MapPin, PackageCheck, Phone, ShieldCheck, Truck } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Avatar, Badge, Card, CardHeader, Meter, ProductThumb } from "@/components/ui";
import { ORDER_FLOW, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/constants";
import { date, money, qty } from "@/lib/format";
import { cn } from "@/lib/cn";
import { OrderActions } from "./order-actions";

const STEP_ICON = [Clock, BadgeCheck, PackageCheck, Truck, CheckCircle2];

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, business } = await requireBusiness();
  const { data: o } = await supabase
    .from("orders")
    .select("*, customer:customers(*), quotation:quotations!orders_quotation_id_fkey(id, number), order_items(*, product:products(id, name, category, image_url, stock, unit))")
    .eq("id", id)
    .eq("business_id", business.id)
    .single();
  if (!o) notFound();
  type Item = { id: string; description: string; hsn: string | null; qty: number; unit: string; unit_price: number; discount_pct: number; gst_rate: number; taxable_amount: number; tax_amount: number; line_total: number; position: number; product: { id: string; name: string; category: string; image_url: string | null; stock: number; unit: string } | null };
  const items = (o.order_items as Item[]).sort((a, b) => a.position - b.position);
  const st = ORDER_STATUS[o.status];
  const step = ORDER_FLOW.indexOf(o.status);
  const due = Number(o.total) - Number(o.amount_paid);
  const { data: moves } = await supabase.from("stock_movements").select("id, qty_change, reason, created_at, product_id").eq("ref_id", id).order("created_at");

  return (
    <div>
      <Link href="/orders" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Orders</Link>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            {o.status !== "cancelled" && <Badge tone={PAYMENT_STATUS[o.payment_status].tone}>{PAYMENT_STATUS[o.payment_status].label}</Badge>}
            {o.stock_deducted ? <Badge tone="teal"><ShieldCheck className="size-3" /> Stock deducted</Badge> : o.status !== "cancelled" && <Badge tone="slate">Stock not deducted yet</Badge>}
          </div>
          <h1 className="text-[28px] font-bold tracking-tight">Order {o.number}</h1>
          <p className="mt-1 text-[14px] text-muted">Placed {date(o.created_at, { day: "numeric", month: "long", year: "numeric" })}{o.quotation ? <> · from quotation <Link className="font-semibold text-brand-600" href={`/quotations/${o.quotation.id}`}>{o.quotation.number}</Link></> : null}</p>
        </div>
        <OrderActions id={o.id} status={o.status} due={due} />
      </div>

      {/* Stepper */}
      {o.status !== "cancelled" ? (
        <Card className="card-pad mb-6">
          <div className="grid grid-cols-5 gap-2">
            {ORDER_FLOW.map((s, i) => {
              const I = STEP_ICON[i];
              const done = i <= step;
              return (
                <div key={s} className="flex flex-col items-center text-center">
                  <div className="flex w-full items-center">
                    <span className={cn("h-1 flex-1 rounded-full", i === 0 ? "opacity-0" : i <= step ? "bg-brand-500" : "bg-line-strong")} />
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", done ? "bg-brand-500 text-white shadow-[var(--shadow-brand)]" : "bg-subtle text-faint ring-1 ring-line")}><I className="size-5" /></span>
                    <span className={cn("h-1 flex-1 rounded-full", i === 4 ? "opacity-0" : i < step ? "bg-brand-500" : "bg-line-strong")} />
                  </div>
                  <span className={cn("mt-2 text-[12px] font-semibold sm:text-[13px]", done ? "text-ink" : "text-faint")}>{ORDER_STATUS[s].label}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[13px] text-muted">{st.hint}</p>
        </Card>
      ) : (
        <Card className="card-pad mb-6 bg-subtle text-[14px] text-muted">{st.hint}</Card>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="card-pad">
          <CardHeader title="Items" subtitle={`${items.length} products`} />
          <div className="divide-y divide-line">
            {items.map((it) => (
              <div key={it.id} className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <ProductThumb category={it.product?.category ?? "Hardware"} imageUrl={it.product?.image_url} alt={it.description} size={56} />
                  <div className="min-w-0">
                    {it.product ? <Link href={`/inventory/${it.product.id}`} className="block truncate text-[14px] font-semibold hover:text-brand-600">{it.description}</Link> : <div className="truncate text-[14px] font-semibold">{it.description}</div>}
                    <div className="text-[12.5px] text-muted">HSN {it.hsn ?? "—"} · GST {Number(it.gst_rate)}%{Number(it.discount_pct) > 0 ? ` · ${Number(it.discount_pct)}% off` : ""}</div>
                    {!o.stock_deducted && o.status === "pending" && it.product && (
                      <div className={cn("mt-0.5 text-[12px] font-semibold", it.product.stock >= it.qty ? "text-mint" : "text-rose")}>{qty(it.product.stock)} {it.product.unit} in stock{it.product.stock < it.qty ? " — not enough to confirm" : ""}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-6 pl-[68px] sm:pl-0">
                  <div className="text-[13px] text-muted tnum">{qty(it.qty)} {it.unit} × {money(it.unit_price)}</div>
                  <div className="w-28 text-right text-[15px] font-bold tnum">{money(it.line_total)}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 ml-auto max-w-sm space-y-1.5 border-t border-dashed border-line-strong pt-4 text-[14px]">
            <R k="Taxable value" v={money(o.taxable_total)} />
            {Number(o.discount_total) > 0 && <R k="Discount given" v={money(o.discount_total)} />}
            {o.is_interstate ? <R k="IGST" v={money(o.igst)} /> : (<><R k="CGST" v={money(o.cgst)} /><R k="SGST" v={money(o.sgst)} /></>)}
            <div className="flex justify-between pt-2 text-[20px] font-bold"><span>Total</span><span className="tnum">{money(o.total)}</span></div>
          </div>
          {o.notes && <p className="mt-5 rounded-2xl bg-subtle p-3.5 text-[13.5px] text-ink-2"><b>Note:</b> {o.notes}</p>}
        </Card>

        <div className="space-y-6">
          <Card className="card-pad">
            <div className="flex items-center gap-3">
              <Avatar name={o.customer.name} size={48} />
              <div className="min-w-0">
                <Link href={`/customers/${o.customer.id}`} className="block truncate text-[16px] font-bold hover:text-brand-600">{o.customer.name}</Link>
                <div className="text-[13px] text-muted">{o.customer.contact_person}</div>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-[13.5px] text-ink-2">
              {o.customer.phone && <div className="flex items-center gap-2"><Phone className="size-4 text-muted" /> {o.customer.phone}</div>}
              <div className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-muted" /> {o.customer.address ?? o.customer.city}</div>
              {o.customer.gstin && <div className="flex items-center gap-2"><FileText className="size-4 text-muted" /> GSTIN {o.customer.gstin}</div>}
              <div className="flex items-center gap-2"><Truck className="size-4 text-muted" /> Delivery {o.expected_delivery ? date(o.expected_delivery, { day: "numeric", month: "short", weekday: "short" }) : "not set"}</div>
            </div>
          </Card>

          {o.status !== "cancelled" && (
            <Card className="card-pad">
              <CardHeader title="Payment" subtitle={due > 0.009 ? `${money(due)} still due` : "Fully paid"} />
              <Meter value={Number(o.amount_paid)} max={Number(o.total)} tone={due > 0.009 ? "amber" : "green"} />
              <div className="mt-3 flex justify-between text-[13px]"><span className="text-muted">Received</span><span className="font-bold tnum">{money(o.amount_paid)}</span></div>
              <div className="flex justify-between text-[13px]"><span className="text-muted">Order total</span><span className="font-bold tnum">{money(o.total)}</span></div>
            </Card>
          )}

          {moves && moves.length > 0 && (
            <Card className="card-pad">
              <CardHeader title="Stock history" subtitle="Recorded when this order changed" />
              <div className="space-y-2 text-[13px]">
                {moves.map((m) => (
                  <div key={m.id} className="flex justify-between">
                    <span className="text-muted">{items.find((i) => i.product?.id === m.product_id)?.description.slice(0, 28) ?? "Product"}…</span>
                    <span className={cn("font-bold tnum", Number(m.qty_change) < 0 ? "text-rose" : "text-mint")}>{Number(m.qty_change) > 0 ? "+" : ""}{qty(m.qty_change)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function R({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between text-muted"><span>{k}</span><span className="font-semibold text-ink tnum">{v}</span></div>;
}
