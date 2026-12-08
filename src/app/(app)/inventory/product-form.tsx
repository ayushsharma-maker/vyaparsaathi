"use client";
import { keepValues } from "@/lib/forms";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Pencil, Plus } from "lucide-react";
import Image from "next/image";
import { Button, Field } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { CATEGORIES, UNITS, categoryStyle } from "@/lib/constants";
import { GST_RATES } from "@/lib/pricing";
import type { Product } from "@/lib/types";
import { saveProduct } from "../actions";

export function ProductFormButton({ product, variant = "primary", label }: { product?: Product; variant?: "primary" | "secondary"; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {product ? <Pencil className="size-4" /> : <Plus className="size-4" />} {label ?? (product ? "Edit" : "Add product")}
      </Button>
      {open && <ProductForm product={product} onClose={() => setOpen(false)} />}
    </>
  );
}

function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [category, setCategory] = useState(product?.category ?? "Cement");
  const [preview, setPreview] = useState<string | null>(product?.image_url ?? null);
  const [removeImage, setRemoveImage] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = (fd: FormData) => {
    if (product) fd.set("id", product.id);
    fd.set("category", category);
    if (removeImage) fd.set("remove_image", "1");
    start(async () => {
      const r = await saveProduct(fd);
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Saved");
      onClose();
      if (!product) router.push(`/inventory/${r.data!.id}`);
      else router.refresh();
    });
  };

  const st = categoryStyle(category);
  return (
    <Modal open onClose={onClose} title={product ? "Edit product" : "Add product"} subtitle="Prices here are used for quotations. The AI never sets prices." wide>
      <form onSubmit={keepValues(submit)} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-[170px_1fr]">
          <div>
            <button type="button" onClick={() => fileRef.current?.click()} className="group relative block aspect-square w-full overflow-hidden rounded-2xl ring-1 ring-line" style={{ background: st.bg }}>
              <Image src={(!removeImage && preview) || st.image} alt="" fill className="object-cover" unoptimized />
              <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-xl bg-white/90 py-1.5 text-[12px] font-bold opacity-90 group-hover:opacity-100"><ImagePlus className="size-3.5" /> {preview && !removeImage ? "Change photo" : "Add photo"}</span>
            </button>
            <input ref={fileRef} name="image" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPreview(URL.createObjectURL(f)); setRemoveImage(false); } }} />
            {preview && !removeImage && <button type="button" onClick={() => setRemoveImage(true)} className="mt-2 w-full text-center text-[12px] font-semibold text-muted hover:text-rose">Use category picture</button>}
            {!preview && <p className="mt-2 text-center text-[11.5px] text-muted">Without a photo, the category picture is used.</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product name" className="sm:col-span-2"><input name="name" required defaultValue={product?.name} className="field" placeholder="UltraTech OPC 53 Grade Cement 50kg" /></Field>
            <Field label="Brand"><input name="brand" defaultValue={product?.brand ?? ""} className="field" placeholder="UltraTech" /></Field>
            <Field label="SKU / code"><input name="sku" defaultValue={product?.sku ?? ""} className="field" placeholder="CEM-UT-53" /></Field>
            <div className="sm:col-span-2">
              <span className="label">Category</span>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button type="button" key={c.name} onClick={() => setCategory(c.name)} className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold ring-1 transition" style={category === c.name ? { background: c.bg, color: c.fg, boxShadow: `inset 0 0 0 2px ${c.fg}` } : { background: "#fff", color: "#334155", boxShadow: "inset 0 0 0 1px #dfe3ec" }}>
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Selling price ₹"><input name="price" required type="number" step="0.01" min={0} defaultValue={product?.price} className="field font-bold" /></Field>
          <Field label="Unit">
            <select name="unit" defaultValue={product?.unit ?? "bag"} className="field">{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          </Field>
          <Field label="GST %">
            <select name="gst_rate" defaultValue={String(product?.gst_rate ?? 18)} className="field">{GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}</select>
          </Field>
          <Field label="HSN code"><input name="hsn" defaultValue={product?.hsn ?? ""} className="field" placeholder="2523" /></Field>
          <Field label="Purchase price ₹" hint="Optional, for margin"><input name="cost_price" type="number" step="0.01" min={0} defaultValue={product?.cost_price ?? ""} className="field" /></Field>
          {!product && <Field label="Opening stock"><input name="stock" type="number" step="0.01" min={0} defaultValue={0} className="field" /></Field>}
          <Field label="Alert when below" hint="Low-stock warning"><input name="reorder_level" type="number" min={0} defaultValue={product?.reorder_level ?? 0} className="field" /></Field>
          <Field label="Other names customers use" hint="Comma separated. Helps the AI match." className={product ? "sm:col-span-2" : "sm:col-span-1"}>
            <input name="aliases" defaultValue={(product?.aliases ?? []).join(", ")} className="field" placeholder="opc, ultra tech, cement" />
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-line pt-5">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {product ? "Save changes" : "Add product"}</Button>
        </div>
      </form>
    </Modal>
  );
}
