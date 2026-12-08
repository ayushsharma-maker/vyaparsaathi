import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, FileText, Mail, MapPin, MessageCircle, Phone, ShoppingCart } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Avatar, Badge, Card, CardHeader, EmptyState, LinkButton, Meter } from "@/components/ui";
import { ORDER_STATUS, PAYMENT_STATUS, QUOTE_STATUS } from "@/lib/constants";
import { date, money, money0 } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Customer } from "@/lib/types";
import { CustomerFormButton, DeleteCustomerButton } from "../customer-form";
import { SpecialRates } from "./special-rates";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, business } = await requireBusiness();
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!c) notFound();
  const customer = c as Customer;

  const [{ data: orders }, { data: quotes }, { data: products }, { data: rates }] = await Promise.all([
    supabase.from("orders").select("id, number, status, total, amount_paid, payment_status, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("quotations").select("id, number, status, total, created_at").eq("customer_id", id).order("created_at", { ascending: false }).limit(10),
    supabase.from("products").select("id, name, brand, category, unit, price, image_url").eq("business_id", business.id).eq("is_active", true).order("name"),
    supabase.from("customer_prices").select("product_id, price").eq("customer_id", id),
  ]);
  const live = (orders ?? []).filter((o) => o.status !== "cancelled");
  const billed = live.reduce((s, o) => s + Number(o.total), 0);
  const paid = live.reduce((s, o) => s + Number(o.amount_paid), 0);
  const outstanding = Number(customer.opening_balance) + billed - paid;
  const limit = Number(customer.credit_limit);
  const over = limit > 0 && outstanding > limit;
  const interstate = customer.state_code && customer.state_code !== business.state_code;
  const rateMap = Object.fromEntries((rates ?? []).map((r) => [r.product_id, Number(r.price)]));
  const waPhone = customer.phone?.replace(/\D/g, "");

  return (
    <div>
      <Link href="/customers" className="mb-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Customers</Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <div className="bg-[linear-gradient(120deg,#eef2ff,#f1edfe_60%,#fde7d9)] p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <Avatar name={customer.name} size={64} className="ring-4 ring-white" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[24px] leading-tight font-bold tracking-tight">{customer.name}</h1>
                  {interstate ? <Badge tone="violet" dot={false}>Other state · IGST</Badge> : <Badge tone="teal" dot={false}>Same state · CGST + SGST</Badge>}
                </div>
                <p className="mt-1 text-[14px] text-ink-2/80">{customer.contact_person ?? "No contact person"}{customer.gstin ? ` · GSTIN ${customer.gstin}` : " · No GSTIN"}</p>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2/80">
                  {customer.phone && <span className="flex items-center gap-1.5"><Phone className="size-3.5" />{customer.phone}</span>}
                  {customer.email && <span className="flex items-center gap-1.5"><Mail className="size-3.5" />{customer.email}</span>}
                  <span className="flex items-center gap-1.5"><MapPin className="size-3.5" />{[customer.city, customer.state].filter(Boolean).join(", ")}</span>
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <LinkButton href={`/quotations/new?customer=${customer.id}`}><FileText className="size-4" /> New quotation</LinkButton>
              <LinkButton href={`/orders/new?customer=${customer.id}`} variant="secondary"><ShoppingCart className="size-4" /> New order</LinkButton>
              {waPhone && <LinkButton href={`https://wa.me/${waPhone.length === 10 ? "91" + waPhone : waPhone}`} target="_blank" variant="secondary"><MessageCircle className="size-4" /> WhatsApp</LinkButton>}
              <Suspense><CustomerFormButton customer={customer} defaultState={business.state} /></Suspense>
              <DeleteCustomerButton id={customer.id} />
            </div>
          </div>
          {(customer.address || customer.notes) && (
            <div className="grid gap-4 border-t border-line p-5 text-[13.5px] sm:grid-cols-2 sm:p-6">
              {customer.address && <div><div className="eyebrow mb-1">Address</div>{customer.address}</div>}
              {customer.notes && <div><div className="eyebrow mb-1">Notes</div>{customer.notes}</div>}
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6" style={{ background: over ? "#fdecef" : "#fde7d9" }}>
          <div className="eyebrow">Outstanding</div>
          <div className={cn("mt-1 text-[38px] leading-none font-bold tracking-tight tnum", over && "text-rose")}>{money0(outstanding)}</div>
          {limit > 0 ? (
            <>
              <Meter value={Math.max(0, outstanding)} max={limit} tone={over ? "red" : "orange"} className="mt-4 bg-white/70" />
              <p className="mt-2 text-[13px] text-ink-2/80">{over ? `Over the credit limit of ${money0(limit)}.` : `${money0(limit - outstanding)} left of ${money0(limit)} credit.`}</p>
            </>
          ) : <p className="mt-2 text-[13px] text-ink-2/80">No credit limit set.</p>}
          <div className="mt-5 grid grid-cols-3 gap-2">
            {[["Billed", billed], ["Paid", paid], ["Opening", Number(customer.opening_balance)]].map(([l, v]) => (
              <div key={l as string} className="rounded-2xl bg-white/80 p-3"><div className="text-[11.5px] font-semibold text-muted">{l}</div><div className="text-[15px] font-bold tnum">{money0(v as number)}</div></div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Order history" subtitle={`${live.length} orders · ${money0(billed)} billed`} />
            {!orders?.length ? <EmptyState title="No orders yet" /> : (
              <div className="overflow-x-auto px-2 pb-2">
                <table className="w-full min-w-[520px] text-[14px]">
                  <thead className="text-left text-[12px] font-semibold text-muted"><tr><th className="px-3 py-2">Order</th><th className="px-3">Date</th><th className="px-3">Status</th><th className="px-3">Payment</th><th className="px-3 text-right">Amount</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-subtle">
                        <td className="px-3 py-2.5"><Link href={`/orders/${o.id}`} className="font-semibold text-brand-600 hover:underline">{o.number}</Link></td>
                        <td className="px-3 text-muted">{date(o.created_at)}</td>
                        <td className="px-3"><Badge tone={ORDER_STATUS[o.status]?.tone}>{ORDER_STATUS[o.status]?.label}</Badge></td>
                        <td className="px-3"><Badge tone={PAYMENT_STATUS[o.payment_status]?.tone} dot={false}>{PAYMENT_STATUS[o.payment_status]?.label}</Badge></td>
                        <td className="px-3 text-right font-semibold tnum">{money(o.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Recent quotations" />
            {!quotes?.length ? <EmptyState title="No quotations yet" /> : (
              <ul className="divide-y divide-line px-2 pb-2">
                {quotes.map((q) => (
                  <li key={q.id}><Link href={`/quotations/${q.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-subtle">
                    <span className="font-semibold text-brand-600">{q.number}</span>
                    <span className="text-[13px] text-muted">{date(q.created_at)}</span>
                    <Badge tone={QUOTE_STATUS[q.status]?.tone} className="ml-auto">{QUOTE_STATUS[q.status]?.label}</Badge>
                    <span className="w-28 text-right font-semibold tnum">{money(q.total)}</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card className="self-start">
          <CardHeader title="Special rates" subtitle="Prices before GST that override the base price for this customer." />
          <SpecialRates customerId={customer.id} products={(products ?? []).map((p) => ({ ...p, price: Number(p.price) }))} rates={rateMap} />
        </Card>
      </div>
    </div>
  );
}
