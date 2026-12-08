"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { setOrderStatus } from "../actions";

const NEXT: Record<string, { to: string; label: string }> = {
  pending: { to: "confirmed", label: "Confirm" },
  confirmed: { to: "packed", label: "Mark packed" },
  packed: { to: "dispatched", label: "Dispatch" },
  dispatched: { to: "delivered", label: "Delivered" },
};

export function OrderQuickAction({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = NEXT[status];
  return (
    <>
      <Link href={`/orders/${id}`} className={buttonClass("secondary", "md", "w-full")}>View</Link>
      {next ? (
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await setOrderStatus(id, next.to);
              if (!r.ok) toast(r.error, "error");
              else {
                toast(r.message ?? "Updated");
                router.refresh();
              }
            })
          }
          className={buttonClass(status === "pending" ? "dark" : "primary", "md", "w-full")}
        >
          {pending && <Loader2 className="size-4 animate-spin" />} {next.label}
        </button>
      ) : (
        <Link href={`/orders/new?from=${id}`} className={buttonClass("secondary", "md", "w-full")}>Order again</Link>
      )}
    </>
  );
}
