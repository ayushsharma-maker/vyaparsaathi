"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Loader2, Minus, PackagePlus, Plus } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { adjustStock, deleteProduct, restoreProduct } from "../../actions";

export function StockButton({ productId, unit, stock }: { productId: string; unit: string; stock: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [dir, setDir] = useState<"in" | "out">("in");
  const [reason, setReason] = useState<"purchase" | "adjustment" | "return">("purchase");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const n = Number(amount) || 0;
  const after = stock + (dir === "in" ? n : -n);

  const save = () =>
    start(async () => {
      const r = await adjustStock(productId, dir === "in" ? n : -n, dir === "out" ? "adjustment" : reason, note);
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Stock updated");
      setOpen(false);
      setAmount("");
      setNote("");
      router.refresh();
    });

  return (
    <>
      <Button onClick={() => setOpen(true)}><PackagePlus className="size-4" /> Update stock</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Update stock" subtitle="Every change is recorded in the stock history.">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-subtle p-1">
            {(["in", "out"] as const).map((d) => (
              <button key={d} type="button" onClick={() => { setDir(d); setReason(d === "in" ? "purchase" : "adjustment"); }} className={cn("flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[14px] font-bold", dir === d ? "bg-white shadow-sm" : "text-muted")}>
                {d === "in" ? <Plus className="size-4 text-mint" /> : <Minus className="size-4 text-rose" />} {d === "in" ? "Add stock" : "Remove stock"}
              </button>
            ))}
          </div>
          {dir === "in" && (
            <Field label="Reason">
              <div className="flex gap-1.5">
                {([["purchase", "New purchase"], ["return", "Customer return"], ["adjustment", "Correction"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => setReason(k)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1", reason === k ? "bg-brand-50 text-brand-700 ring-brand-300" : "ring-line text-muted")}>{l}</button>
                ))}
              </div>
            </Field>
          )}
          <Field label={`Quantity (${unit})`}><input autoFocus type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="field text-[18px] font-bold" /></Field>
          <Field label="Note" hint="Optional: supplier bill no., reason for correction"><input value={note} onChange={(e) => setNote(e.target.value)} className="field" /></Field>
          <div className="flex items-center justify-between rounded-2xl bg-subtle px-4 py-3 text-[14px]">
            <span className="text-muted">Stock after this change</span>
            <span className={cn("text-[18px] font-bold tnum", after < 0 && "text-rose")}>{after} {unit}</span>
          </div>
          {after < 0 && <p className="text-[13px] font-semibold text-rose">You cannot remove more than you have.</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={pending || n <= 0 || after < 0} onClick={save}>{pending && <Loader2 className="size-4 animate-spin" />} Save</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function ArchiveButton({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() => {
        if (active && !confirm("Remove this product? If it was used in orders it will be archived, otherwise deleted.")) return;
        start(async () => {
          const r = active ? await deleteProduct(id) : await restoreProduct(id);
          if (!r.ok) return toast(r.error, "error");
          toast(r.message ?? "Done");
          if (active && r.message?.includes("deleted")) router.push("/inventory");
          else router.refresh();
        });
      }}
    >
      {active ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />} {active ? "Remove" : "Restore"}
    </Button>
  );
}
