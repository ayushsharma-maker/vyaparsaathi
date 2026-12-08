import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { loadEditorData } from "@/lib/editor-data";
import { DocEditor } from "@/components/doc-editor";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "New order" };

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string; customer?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const data = await loadEditorData(supabase, business.id);
  let initial;
  if (sp.from) {
    const { data: o } = await supabase.from("orders").select("customer_id, order_items(product_id, qty, discount_pct)").eq("id", sp.from).single();
    if (o)
      initial = {
        customerId: o.customer_id,
        notes: null,
        date: null,
        lines: (o.order_items ?? []).filter((i) => i.product_id).map((i, n) => ({ key: `r${n}`, product_id: i.product_id, qty: Number(i.qty), price: null, discount_pct: Number(i.discount_pct) })),
      };
  } else if (sp.customer) initial = { customerId: sp.customer, notes: null, date: null, lines: [] };
  return (
    <div>
      <Link href="/orders" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Orders</Link>
      <PageHeader title={sp.from ? "Order again" : "New order"} subtitle="For orders you take over the phone or at the counter. Current rates are used." />
      <DocEditor kind="order" businessStateCode={business.state_code} {...data} initial={initial} />
    </div>
  );
}
