import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { loadEditorData } from "@/lib/editor-data";
import { DocEditor } from "@/components/doc-editor";
import { PageHeader } from "@/components/ui";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, business } = await requireBusiness();
  const { data: o } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).eq("business_id", business.id).single();
  if (!o) notFound();
  if (o.status !== "pending" || o.stock_deducted) redirect(`/orders/${id}`);
  const data = await loadEditorData(supabase, business.id);
  return (
    <div>
      <Link href={`/orders/${id}`} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Order {o.number}</Link>
      <PageHeader title={`Edit order ${o.number}`} subtitle="You can edit an order until you confirm it." />
      <DocEditor
        kind="order"
        id={id}
        businessStateCode={business.state_code}
        {...data}
        initial={{
          customerId: o.customer_id,
          notes: o.notes,
          date: o.expected_delivery,
          lines: (o.order_items as { id: string; product_id: string | null; qty: number; unit_price: number; discount_pct: number; position: number }[])
            .sort((a, b) => a.position - b.position)
            .map((i) => ({ key: i.id, product_id: i.product_id, qty: Number(i.qty), price: Number(i.unit_price), discount_pct: Number(i.discount_pct) })),
        }}
      />
    </div>
  );
}
