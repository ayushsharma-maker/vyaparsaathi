"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { ProductThumb } from "@/components/ui";
import { money } from "@/lib/format";
import { cn } from "@/lib/cn";

export type PickerProduct = { id: string; name: string; brand: string | null; category: string; unit: string; price: number; stock: number; image_url: string | null; sku?: string | null };

export function ProductPicker({ products, value, onChange, placeholder = "Choose product", className }: { products: PickerProduct[]; value: string | null; onChange: (id: string) => void; placeholder?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const selected = products.find((p) => p.id === value);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const list = useMemo(() => {
    const t = q.toLowerCase().trim();
    return (t ? products.filter((p) => `${p.name} ${p.brand ?? ""} ${p.category} ${p.sku ?? ""}`.toLowerCase().includes(t)) : products).slice(0, 40);
  }, [q, products]);
  return (
    <div ref={ref} className={cn("relative", className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-[14px] ring-1 ring-line-strong hover:ring-brand-200">
        <span className={cn("flex-1 truncate font-semibold", !selected && "text-faint")}>{selected?.name ?? placeholder}</span>
        <ChevronDown className="size-4 shrink-0 text-muted" />
      </button>
      {open && (
        <div className="absolute top-full left-0 z-40 mt-2 w-full min-w-[300px] rounded-2xl bg-white p-2 shadow-[var(--shadow-pop)] ring-1 ring-line">
          <div className="relative mb-2">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, brand, SKU" className="field h-10 pl-9 text-[14px]" />
          </div>
          <div className="max-h-72 overflow-y-auto">
            {list.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  onChange(p.id);
                  setOpen(false);
                  setQ("");
                }}
                className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-subtle", p.id === value && "bg-brand-50")}
              >
                <ProductThumb category={p.category} imageUrl={p.image_url} alt="" size={36} rounded="rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                  <span className="block text-[11.5px] text-muted">
                    {money(p.price)}/{p.unit} · {p.stock} in stock
                  </span>
                </span>
              </button>
            ))}
            {list.length === 0 && <p className="p-3 text-center text-[13px] text-muted">No product found</p>}
          </div>
        </div>
      )}
    </div>
  );
}
