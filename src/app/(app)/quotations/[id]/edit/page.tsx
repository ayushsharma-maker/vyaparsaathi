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
  const { data: q } = await supabase.from("quotations").select("*, quotation_items(*)").eq("id", id).eq("business_id", business.id).single();
  if (!q) notFound();
  if (!["draft", "sent"].includes(q.status)) redirect(`/quotations/${id}`);
  const data = await loadEditorData(supabase, business.id);
  return (
    <div>
      <Link href={`/quotations/${id}`} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {q.number}</Link>
      <PageHeader title={`Edit ${q.number}`} subtitle="Change products, quantities or rates. Totals are recalculated." />
      <DocEditor
        kind="quotation"
        id={id}
        businessStateCode={business.state_code}
        {...data}
        initial={{
          customerId: q.customer_id,
          notes: q.notes,
          date: q.valid_until,
          lines: (q.quotation_items as { id: string; product_id: string | null; qty: number; unit_price: number; discount_pct: number; position: number }[])
            .sort((a, b) => a.position - b.position)
            .map((i) => ({ key: i.id, product_id: i.product_id, qty: Number(i.qty), price: Number(i.unit_price), discount_pct: Number(i.discount_pct) })),
        }}
      />
    </div>
  );
}
