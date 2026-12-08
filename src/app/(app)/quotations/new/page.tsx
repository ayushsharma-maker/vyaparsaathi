import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { loadEditorData } from "@/lib/editor-data";
import { DocEditor } from "@/components/doc-editor";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "New quotation" };

export default async function Page({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const data = await loadEditorData(supabase, business.id);
  const week = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  return (
    <div>
      <Link href="/quotations" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Quotations</Link>
      <PageHeader title="New quotation" subtitle="Pick a customer and products. GST and customer rates are applied automatically." />
      <DocEditor kind="quotation" businessStateCode={business.state_code} {...data} initial={{ customerId: sp.customer ?? "", notes: null, date: week, lines: [] }} />
    </div>
  );
}
