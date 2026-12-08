"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, Download, Loader2, MessageCircle, Pencil, Printer, Send, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { Button, buttonClass } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { convertQuotation, deleteQuotation, setQuotationStatus } from "../../actions";

export function QuoteActions({ id, status, orderId, whatsappHref }: { id: string; status: string; orderId: string | null; whatsappHref: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const editable = ["draft", "sent"].includes(status);
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string; data?: unknown }>, after?: (d: unknown) => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast(r.error ?? "Failed", "error");
      toast(r.message ?? "Done");
      if (after) after(r.data);
      else router.refresh();
    });

  return (
    <div className="flex flex-wrap gap-2">
      <a href={`/api/quotations/${id}/pdf`} className={buttonClass("secondary")}><Download className="size-4" /> PDF</a>
      <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
      {whatsappHref && editable && (
        <a href={whatsappHref} target="_blank" rel="noreferrer" onClick={() => status === "draft" && setQuotationStatus(id, "sent").then(() => router.refresh())} className={buttonClass("secondary")}>
          <MessageCircle className="size-4 text-mint" /> WhatsApp
        </a>
      )}
      {editable && <Link href={`/quotations/${id}/edit`} className={buttonClass("secondary")}><Pencil className="size-4" /> Edit</Link>}
      {status === "draft" && <Button variant="soft" disabled={pending} onClick={() => run(() => setQuotationStatus(id, "sent"))}><Send className="size-4" /> Mark sent</Button>}
      {editable && <Button variant="danger" disabled={pending} onClick={() => run(() => setQuotationStatus(id, "rejected"))}><ThumbsDown className="size-4" /> Rejected</Button>}
      {editable && <Button disabled={pending} onClick={() => run(() => setQuotationStatus(id, "approved"))}>{pending ? <Loader2 className="size-4 animate-spin" /> : <ThumbsUp className="size-4" />} Approve</Button>}
      {status === "approved" && (
        <Button disabled={pending} onClick={() => run(() => convertQuotation(id), (d) => router.push(`/orders/${(d as { orderId: string }).orderId}`))}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />} Make order
        </Button>
      )}
      {status === "converted" && orderId && <Link href={`/orders/${orderId}`} className={buttonClass("dark")}>Open order <ArrowRight className="size-4" /></Link>}
      {status === "rejected" && <Button variant="secondary" disabled={pending} onClick={() => run(() => setQuotationStatus(id, "draft"))}>Reopen as draft</Button>}
      {status !== "converted" && (
        <button onClick={() => setConfirmDelete(true)} className="grid size-11 place-items-center rounded-xl text-muted ring-1 ring-line hover:bg-rose-soft hover:text-rose" aria-label="Delete quotation"><Trash2 className="size-4" /></button>
      )}
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this quotation?" subtitle="This cannot be undone.">
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(false)}>Keep it</Button>
          <Button variant="danger" className="flex-1" disabled={pending} onClick={() => run(() => deleteQuotation(id), () => router.push("/quotations"))}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
