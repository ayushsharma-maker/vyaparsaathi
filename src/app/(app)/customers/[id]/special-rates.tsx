"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Check, Loader2, Plus, Search, X } from "lucide-react";
import { Button, ProductThumb } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { money } from "@/lib/format";
import { cn } from "@/lib/cn";
import { setCustomerPrice } from "../../actions";

type P = { id: string; name: string; brand: string | null; category: string; unit: string; price: number; image_url: string | null };

export function SpecialRates({ customerId, products, rates }: { customerId: string; products: P[]; rates: Record<string, number> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Record<string, string>>({});
  const withRate = products.filter((p) => rates[p.id] != null);
  const candidates = useMemo(() => {
    const s = q.toLowerCase().trim();
    return products.filter((p) => rates[p.id] == null && (!s || `${p.name} ${p.brand ?? ""} ${p.category}`.toLowerCase().includes(s))).slice(0, 8);
  }, [products, rates, q]);

  const save = (productId: string, value: number | null) =>
    start(async () => {
      const r = await setCustomerPrice(customerId, productId, value);
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Saved");
      setEdit((e) => { const n = { ...e }; delete n[productId]; return n; });
      router.refresh();
    });

  return (
    <div className="px-5 pb-5">
      {withRate.length === 0 && !adding && <p className="rounded-2xl bg-subtle px-4 py-5 text-center text-[13.5px] text-muted">No special rates. This customer pays the base price on every product.</p>}
      <ul className="space-y-2">
        {withRate.map((p) => {
          const val = edit[p.id] ?? String(rates[p.id]);
          const diff = ((Number(val) - p.price) / p.price) * 100;
          const dirty = edit[p.id] != null && Number(edit[p.id]) !== rates[p.id];
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl p-2 ring-1 ring-line">
              <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={40} rounded="rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold">{p.name}</div>
                <div className="text-[12px] text-muted">Base {money(p.price)}/{p.unit} · <span className={cn("font-semibold", diff < 0 ? "text-mint" : diff > 0 ? "text-amber" : "")}>{diff > 0 ? "+" : ""}{Number.isFinite(diff) ? diff.toFixed(1) : 0}%</span></div>
              </div>
              <div className="relative w-28">
                <span className="absolute top-1/2 left-2.5 -translate-y-1/2 text-[13px] text-muted">₹</span>
                <input type="number" min={0} step="0.01" value={val} onChange={(e) => setEdit((s) => ({ ...s, [p.id]: e.target.value }))} className="field h-9 pl-6 text-right font-bold tnum" aria-label={`Special rate for ${p.name}`} />
              </div>
              {dirty ? (
                <button disabled={pending} onClick={() => save(p.id, Number(val))} className="grid size-9 place-items-center rounded-xl bg-brand-500 text-white" aria-label="Save rate"><Check className="size-4" /></button>
              ) : (
                <button disabled={pending} onClick={() => save(p.id, null)} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-rose-soft hover:text-rose" aria-label="Remove rate"><X className="size-4" /></button>
              )}
            </li>
          );
        })}
      </ul>
      {adding ? (
        <div className="mt-3 rounded-2xl bg-subtle p-3">
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a product" className="field h-10 pl-9" />
          </div>
          <ul className="mt-2 max-h-72 overflow-y-auto">
            {candidates.map((p) => (
              <li key={p.id}>
                <button disabled={pending} onClick={() => { save(p.id, p.price); setAdding(false); setQ(""); }} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white">
                  <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={34} rounded="rounded-lg" />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{p.name}</span>
                  <span className="text-[12.5px] text-muted tnum">{money(p.price)}</span>
                </button>
              </li>
            ))}
            {!candidates.length && <li className="px-2 py-3 text-[13px] text-muted">No more products.</li>}
          </ul>
          <button onClick={() => setAdding(false)} className="mt-1 text-[12.5px] font-semibold text-muted">Close</button>
        </div>
      ) : (
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setAdding(true)} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add special rate
        </Button>
      )}
      <p className="mt-3 text-[12px] text-muted">Special rates are applied automatically on quotations and orders for this customer, including those created from the AI Order Desk.</p>
    </div>
  );
}
