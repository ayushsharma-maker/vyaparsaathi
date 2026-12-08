import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Badge, Card, CardHeader, ProductThumb } from "@/components/ui";
import { QUOTE_STATUS } from "@/lib/constants";
import { amountInWords, date, money, qty } from "@/lib/format";
import { taxBreakup } from "@/lib/pricing";
import { QuoteActions } from "./quote-actions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, business } = await requireBusiness();
  const { data: q } = await supabase
    .from("quotations")
    .select("*, customer:customers(*), quotation_items(*, product:products(id, category, image_url, stock, unit)), message:inbound_messages!quotations_source_message_id_fkey(id, channel, sender_name)")
    .eq("id", id)
    .eq("business_id", business.id)
    .single();
  if (!q) notFound();
  type Item = { id: string; description: string; hsn: string | null; qty: number; unit: string; unit_price: number; discount_pct: number; gst_rate: number; taxable_amount: number; tax_amount: number; line_total: number; position: number; product: { id: string; category: string; image_url: string | null; stock: number; unit: string } | null };
  const items = (q.quotation_items as Item[]).sort((a, b) => a.position - b.position);
  const st = QUOTE_STATUS[q.status];
  const breakup = taxBreakup(items.map((i) => ({ qty: Number(i.qty), unit_price: Number(i.unit_price), discount_pct: Number(i.discount_pct), gst_rate: Number(i.gst_rate) })));
  const short = items.filter((i) => i.product && Number(i.product.stock) < Number(i.qty));
  const waText = encodeURIComponent(`Namaste ${q.customer.contact_person ?? q.customer.name},\nQuotation ${q.number} from ${business.name}\nTotal: ${money(q.total)} (incl. GST)\nValid till ${date(q.valid_until, { day: "numeric", month: "short" })}.\nPlease confirm to place the order. 🙏`);
  const waPhone = (q.customer.phone ?? "").replace(/\D/g, "");

  return (
    <div>
      <Link href="/quotations" className="no-print mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Quotations</Link>
      <div className="no-print mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            {q.message && <Link href={`/order-desk?m=${q.message.id}&view=done`}><Badge tone="violet" dot={false}><Sparkles className="size-3" /> From AI desk · {q.message.sender_name}</Badge></Link>}
          </div>
          <h1 className="text-[28px] font-bold tracking-tight">Quotation {q.number}</h1>
          <p className="mt-1 text-[14px] text-muted">For {q.customer.name} · created {date(q.created_at, { day: "numeric", month: "long" })}</p>
        </div>
        <QuoteActions id={q.id} status={q.status} orderId={q.order_id} whatsappHref={waPhone ? `https://wa.me/${waPhone.length === 10 ? "91" + waPhone : waPhone}?text=${waText}` : null} />
      </div>

      {short.length > 0 && ["draft", "sent", "approved"].includes(q.status) && (
        <div className="no-print mb-6 rounded-2xl bg-amber-soft p-4 text-[13.5px] text-ink-2 ring-1 ring-[#fbe3a9]">
          <b>Stock check:</b> {short.map((i) => `${i.description} (have ${qty(i.product!.stock)}, need ${qty(i.qty)})`).join(", ")}. You can still send the quotation, but the order can only be confirmed when stock is available.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Paper document */}
        <Card className="overflow-hidden print:shadow-none print:ring-0">
          <div className="h-2 bg-[linear-gradient(90deg,#4f6bf6,#8b5cf6,#ff7a45)]" />
          <div className="p-6 sm:p-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row">
              <div>
                <div className="text-[22px] font-extrabold tracking-tight">{business.name}</div>
                {business.legal_name && <div className="text-[13px] text-muted">{business.legal_name}</div>}
                <div className="mt-2 max-w-xs text-[13px] leading-relaxed text-ink-2">{business.address}</div>
                <div className="text-[13px] text-ink-2">{business.phone}{business.email ? ` · ${business.email}` : ""}</div>
                {business.gstin && <div className="mt-1 text-[13px] font-semibold">GSTIN {business.gstin}</div>}
              </div>
              <div className="sm:text-right">
                <div className="eyebrow">Quotation</div>
                <div className="text-[24px] font-bold tracking-tight">{q.number}</div>
                <div className="mt-2 text-[13px] text-muted">Date: <span className="font-semibold text-ink">{date(q.created_at, { day: "numeric", month: "short", year: "numeric" })}</span></div>
                <div className="text-[13px] text-muted">Valid till: <span className="font-semibold text-ink">{date(q.valid_until, { day: "numeric", month: "short", year: "numeric" })}</span></div>
                <div className="text-[13px] text-muted">Place of supply: <span className="font-semibold text-ink">{q.place_of_supply}</span></div>
              </div>
            </div>

            <div className="mt-8 rounded-2xl bg-subtle p-4 ring-1 ring-line">
              <div className="eyebrow">Bill to</div>
              <div className="mt-1 text-[16px] font-bold">{q.customer.name}</div>
              <div className="text-[13px] text-ink-2">{q.customer.contact_person}{q.customer.phone ? ` · ${q.customer.phone}` : ""}</div>
              <div className="text-[13px] text-ink-2">{q.customer.address}</div>
              {q.customer.gstin && <div className="text-[13px] font-semibold">GSTIN {q.customer.gstin}</div>}
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13.5px]">
                <thead>
                  <tr className="border-b-2 border-ink text-left text-[12px] font-bold text-muted">
                    <th className="py-2.5 pr-2">#</th>
                    <th className="py-2.5">Item</th>
                    <th className="py-2.5 text-right">Qty</th>
                    <th className="py-2.5 text-right">Rate</th>
                    <th className="py-2.5 text-right">GST</th>
                    <th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((it, i) => (
                    <tr key={it.id}>
                      <td className="py-3 pr-2 align-top text-muted">{i + 1}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb category={it.product?.category ?? "Hardware"} imageUrl={it.product?.image_url} alt="" size={40} rounded="rounded-lg" className="print:hidden" />
                          <div>
                            <div className="font-semibold">{it.description}</div>
                            <div className="text-[12px] text-muted">HSN {it.hsn ?? "—"}{Number(it.discount_pct) > 0 ? ` · ${Number(it.discount_pct)}% discount` : ""}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right tnum">{qty(it.qty)} {it.unit}</td>
                      <td className="py-3 text-right tnum">{money(it.unit_price)}</td>
                      <td className="py-3 text-right tnum">{Number(it.gst_rate)}%</td>
                      <td className="py-3 text-right font-semibold tnum">{money(it.taxable_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-[1fr_300px]">
              <div className="text-[12.5px] text-muted">
                <div className="eyebrow mb-2">GST summary</div>
                <table className="w-full max-w-sm">
                  <tbody>
                    {breakup.map((b) => (
                      <tr key={b.rate}>
                        <td className="py-0.5">GST {b.rate}% on {money(b.taxable)}</td>
                        <td className="py-0.5 text-right tnum">{q.is_interstate ? `IGST ${money(b.tax)}` : `CGST ${money(b.tax / 2)} + SGST ${money(b.tax / 2)}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-4 font-semibold text-ink-2">Amount in words</div>
                <div className="text-ink">{amountInWords(Number(q.total))}</div>
              </div>
              <div className="space-y-1.5 text-[14px]">
                <R k="Taxable value" v={money(q.taxable_total)} />
                {Number(q.discount_total) > 0 && <R k="Discount included" v={money(q.discount_total)} />}
                {q.is_interstate ? <R k="IGST" v={money(q.igst)} /> : (<><R k="CGST" v={money(q.cgst)} /><R k="SGST" v={money(q.sgst)} /></>)}
                <div className="mt-2 flex justify-between rounded-xl bg-ink px-4 py-3 text-[18px] font-bold text-white"><span>Total</span><span className="tnum">{money(q.total)}</span></div>
              </div>
            </div>

            {(q.notes || business.quote_terms) && (
              <div className="mt-8 grid gap-4 border-t border-line pt-5 text-[13px] sm:grid-cols-2">
                {q.notes && <div><div className="eyebrow mb-1">Note</div><div className="text-ink-2">{q.notes}</div></div>}
                {business.quote_terms && <div><div className="eyebrow mb-1">Terms</div><div className="text-ink-2">{business.quote_terms}</div></div>}
              </div>
            )}
            <div className="mt-10 flex justify-between text-[12px] text-muted">
              <span>{business.upi_id ? `UPI: ${business.upi_id}` : ""}</span>
              <span>For {business.name}</span>
            </div>
          </div>
        </Card>

        <div className="no-print space-y-6">
          <Card className="card-pad">
            <CardHeader title="Customer" />
            <Link href={`/customers/${q.customer.id}`} className="text-[15px] font-bold hover:text-brand-600">{q.customer.name}</Link>
            <div className="text-[13px] text-muted">{q.customer.city}, {q.customer.state}</div>
            <div className="mt-3"><Badge tone={q.is_interstate ? "violet" : "teal"}>{q.is_interstate ? "IGST (inter-state)" : "CGST + SGST"}</Badge></div>
          </Card>
          <Card className="card-pad text-[13px] text-muted">
            <CardHeader title="How it works" />
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>Check items and rates. Edit if needed.</li>
              <li>Send PDF or WhatsApp to customer.</li>
              <li>When they agree, <b className="text-ink">Approve</b> and <b className="text-ink">Make order</b>.</li>
              <li>Confirm the order to deduct stock.</li>
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}

function R({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between text-muted"><span>{k}</span><span className="font-semibold text-ink tnum">{v}</span></div>;
}
