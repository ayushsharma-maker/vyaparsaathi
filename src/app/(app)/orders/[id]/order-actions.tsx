"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BadgeCheck, CheckCircle2, IndianRupee, Loader2, PackageCheck, Pencil, Truck, XCircle, Copy } from "lucide-react";
import { Button, buttonClass } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { recordPayment, setOrderStatus } from "../../actions";

const NEXT: Record<string, { to: string; label: string; icon: typeof BadgeCheck }> = {
  pending: { to: "confirmed", label: "Confirm & deduct stock", icon: BadgeCheck },
  confirmed: { to: "packed", label: "Mark as packed", icon: PackageCheck },
  packed: { to: "dispatched", label: "Send for delivery", icon: Truck },
  dispatched: { to: "delivered", label: "Mark delivered", icon: CheckCircle2 },
};

export function OrderActions({ id, status, due }: { id: string; status: string; due: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [amount, setAmount] = useState(due > 0 ? due.toFixed(2) : "");
  const next = NEXT[status];

  const go = (to: string) =>
    start(async () => {
      const r = await setOrderStatus(id, to);
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Updated");
      setCancelOpen(false);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" && <Link href={`/orders/${id}/edit`} className={buttonClass("secondary")}><Pencil className="size-4" /> Edit</Link>}
      {status !== "cancelled" && due > 0.009 && <Button variant="secondary" onClick={() => setPayOpen(true)}><IndianRupee className="size-4" /> Record payment</Button>}
      {["delivered", "cancelled"].includes(status) && <Link href={`/orders/new?from=${id}`} className={buttonClass("secondary")}><Copy className="size-4" /> Order again</Link>}
      {status !== "cancelled" && status !== "delivered" && <Button variant="danger" onClick={() => setCancelOpen(true)}><XCircle className="size-4" /> Cancel</Button>}
      {next && (
        <Button disabled={pending} onClick={() => go(next.to)}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <next.icon className="size-4" />} {next.label}
        </Button>
      )}

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record payment" subtitle={`Balance due: ₹${due.toFixed(2)}`}>
        <label className="block">
          <span className="label">Amount received (₹)</span>
          <input autoFocus type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="field text-[18px] font-bold" />
        </label>
        <Button
          size="lg"
          className="mt-5 w-full"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await recordPayment(id, Number(amount));
              if (!r.ok) return toast(r.error, "error");
              toast(r.message ?? "Saved");
              setPayOpen(false);
              router.refresh();
            })
          }
        >
          {pending && <Loader2 className="size-4 animate-spin" />} Save payment
        </Button>
      </Modal>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?" subtitle={status === "pending" ? "No stock was deducted yet." : "Deducted stock will be added back to inventory."}>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setCancelOpen(false)}>Keep order</Button>
          <Button variant="danger" className="flex-1" disabled={pending} onClick={() => go("cancelled")}>{pending && <Loader2 className="size-4 animate-spin" />} Yes, cancel</Button>
        </div>
      </Modal>
    </div>
  );
}
