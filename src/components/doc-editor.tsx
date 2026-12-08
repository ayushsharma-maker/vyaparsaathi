"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHeader, ProductThumb } from "@/components/ui";
import { ProductPicker, type PickerProduct } from "@/components/product-picker";
import { toast } from "@/components/ui/toast";
import { computeTotals, isInterstate } from "@/lib/pricing";
import { money } from "@/lib/format";
import { saveOrder, saveQuotation } from "@/app/(app)/actions";

type Product = PickerProduct & { gst_rate: number };
type Customer = { id: string; name: string; city: string | null; state_code: string | null };
export type EditorLine = { key: string; product_id: string | null; qty: number; price: number | null; discount_pct: number };

export function DocEditor({
  kind,
  id,
  businessStateCode,
  products,
  customers,
  prices,
  initial,
}: {
  kind: "quotation" | "order";
  id?: string;
  businessStateCode: string;
  products: Product[];
  customers: Customer[];
  prices: { customer_id: string; product_id: string; price: number }[];
  initial?: { customerId: string; notes: string | null; date: string | null; lines: EditorLine[] };
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [lines, setLines] = useState<EditorLine[]>(initial?.lines?.length ? initial.lines : [{ key: "n0", product_id: null, qty: 1, price: null, discount_pct: 0 }]);
  const [pending, start] = useTransition();

  const pmap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const cprice = useMemo(() => new Map(prices.filter((p) => p.customer_id === customerId).map((p) => [p.product_id, p.price])), [prices, customerId]);
  const customer = customers.find((c) => c.id === customerId);
  const inter = isInterstate(businessStateCode, customer?.state_code);
  const rows = lines.map((l) => {
    const p = l.product_id ? pmap.get(l.product_id) : undefined;
    const rate = l.price ?? (p ? (cprice.get(p.id) ?? p.price) : 0);
    return { l, p, rate, source: l.price != null ? "edited" : p && cprice.has(p.id) ? "customer" : "list" };
  });
  const valid = rows.filter((r) => r.p && r.l.qty > 0);
  const totals = computeTotals(valid.map((r) => ({ qty: r.l.qty, unit_price: r.rate, discount_pct: r.l.discount_pct, gst_rate: r.p!.gst_rate })), inter);
  const set = (key: string, patch: Partial<EditorLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const save = () => {
    if (!customerId) return toast("Please choose a customer.", "error");
    if (rows.some((r) => !r.p)) return toast("Choose a product on every line, or remove empty lines.", "error");
    start(async () => {
      const payload = { id: id ?? null, customerId, notes: notes || null, lines: rows.map((r) => ({ product_id: r.p!.id, qty: r.l.qty, unit_price: r.l.price, discount_pct: r.l.discount_pct })) };
      const r = kind === "quotation" ? await saveQuotation({ ...payload, validUntil: date || null }) : await saveOrder({ ...payload, expectedDelivery: date || null });
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Saved");
      router.push(`/${kind === "quotation" ? "quotations" : "orders"}/${r.data!.id}`);
      router.refresh();
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card className="card-pad">
          <CardHeader title="Customer" subtitle="Their special rates are applied automatically" />
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Customer</span>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="field">
                <option value="">Choose customer…</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.city ? ` · ${c.city}` : ""}</option>)}
              </select>
            </label>
            <label>
              <span className="label">{kind === "quotation" ? "Valid until" : "Expected delivery"}</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field" />
            </label>
          </div>
          {customer && <div className="mt-3"><Badge tone={inter ? "violet" : "teal"}>{inter ? "Inter-state supply · IGST" : "Same state · CGST + SGST"}</Badge></div>}
        </Card>

        <Card className="card-pad">
          <CardHeader title="Items" subtitle="Rates come from your catalogue. You can change a rate for this document." />
          <div className="space-y-3">
            {rows.map(({ l, p, rate, source }) => (
              <div key={l.key} className="rounded-2xl p-3 ring-1 ring-line">
                <div className="flex gap-3">
                  {p ? <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={52} rounded="rounded-xl" /> : <div className="size-[52px] shrink-0 rounded-xl bg-subtle" />}
                  <div className="min-w-0 flex-1">
                    <ProductPicker products={products} value={l.product_id} onChange={(pid) => set(l.key, { product_id: pid, price: null })} />
                    <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-[100px_120px_90px_1fr_auto] sm:items-end">
                      <label>
                        <span className="text-[11px] font-semibold text-muted">Qty {p ? `(${p.unit})` : ""}</span>
                        <input type="number" min={0} value={l.qty} onChange={(e) => set(l.key, { qty: Number(e.target.value) })} className="field h-9 text-[14px] font-bold tnum" />
                      </label>
                      <label>
                        <span className="text-[11px] font-semibold text-muted">Rate ₹</span>
                        <input type="number" min={0} step="0.01" disabled={!p} value={p ? rate : ""} onChange={(e) => set(l.key, { price: e.target.value === "" ? null : Number(e.target.value) })} className="field h-9 text-[14px] font-bold tnum" />
                      </label>
                      <label>
                        <span className="text-[11px] font-semibold text-muted">Disc %</span>
                        <input type="number" min={0} max={100} value={l.discount_pct} onChange={(e) => set(l.key, { discount_pct: Number(e.target.value) })} className="field h-9 text-[14px] tnum" />
                      </label>
                      <div className="col-span-3 flex flex-wrap gap-1.5 sm:col-span-1">
                        {p && <Badge tone={source === "customer" ? "violet" : source === "edited" ? "orange" : "slate"} dot={false}>{source === "customer" ? "Customer rate" : source === "edited" ? "Edited" : "List rate"}</Badge>}
                        {p && <Badge tone={p.stock >= l.qty ? "green" : "red"}>{p.stock} in stock</Badge>}
                        {p && <Badge tone="slate" dot={false}>GST {p.gst_rate}%</Badge>}
                      </div>
                      <button onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-rose-soft hover:text-rose" aria-label="Remove"><Trash2 className="size-4" /></button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <button onClick={() => setLines((ls) => [...ls, { key: `n${Date.now()}`, product_id: null, qty: 1, price: null, discount_pct: 0 }])} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong p-3 text-[13px] font-semibold text-muted hover:bg-subtle">
              <Plus className="size-4" /> Add product
            </button>
          </div>
          <label className="mt-5 block">
            <span className="label">Notes</span>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="field" placeholder="Delivery address, payment terms…" />
          </label>
        </Card>
      </div>

      <div className="xl:sticky xl:top-24 xl:h-fit">
        <Card className="card-pad">
          <CardHeader title="Summary" subtitle={`${valid.length} item${valid.length === 1 ? "" : "s"}`} />
          <div className="space-y-2 text-[14px]">
            <Line k="Amount" v={money(totals.subtotal)} />
            {totals.discount_total > 0 && <Line k="Discount" v={`− ${money(totals.discount_total)}`} />}
            <Line k="Taxable value" v={money(totals.taxable_total)} />
            {inter ? <Line k="IGST" v={money(totals.igst)} /> : (<><Line k="CGST" v={money(totals.cgst)} /><Line k="SGST" v={money(totals.sgst)} /></>)}
            <div className="flex justify-between border-t border-dashed border-line-strong pt-3 text-[20px] font-bold"><span>Total</span><span className="tnum">{money(totals.total)}</span></div>
          </div>
          <Button size="lg" className="mt-6 w-full" disabled={pending} onClick={save}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {id ? "Save changes" : kind === "quotation" ? "Create quotation" : "Create order"}
          </Button>
          <p className="mt-2.5 text-center text-[11.5px] text-muted">Final amounts are calculated on the server from your catalogue.</p>
        </Card>
      </div>
    </div>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-muted">
      <span>{k}</span>
      <span className="font-semibold text-ink tnum">{v}</span>
    </div>
  );
}
