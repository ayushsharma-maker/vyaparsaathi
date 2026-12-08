import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Card, EmptyState, LinkButton, PageHeader, TabLinks, buttonClass, Badge } from "@/components/ui";
import { DocCard, statusDate } from "@/components/order-card";
import { QUOTE_STATUS } from "@/lib/constants";
import { compactINR } from "@/lib/format";

export const metadata = { title: "Quotations" };

type Row = {
  id: string; number: string; status: string; total: number; created_at: string; valid_until: string | null; source_message_id: string | null;
  customer: { name: string; city: string | null } | null;
  quotation_items: { product: { name: string; category: string; image_url: string | null } | null }[];
};

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const { data } = await supabase
    .from("quotations")
    .select("id, number, status, total, created_at, valid_until, source_message_id, customer:customers(name, city), quotation_items(product:products(name, category, image_url))")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false });
  const all = (data ?? []) as unknown as Row[];
  const status = sp.status ?? "all";
  const q = (sp.q ?? "").toLowerCase();
  const list = all.filter((x) => (status === "all" ? true : status === "open" ? ["draft", "sent", "approved"].includes(x.status) : x.status === status)).filter((x) => !q || x.number.toLowerCase().includes(q) || (x.customer?.name ?? "").toLowerCase().includes(q));
  const count = (s: string) => all.filter((x) => (s === "all" ? true : s === "open" ? ["draft", "sent", "approved"].includes(x.status) : x.status === s)).length;
  const openValue = all.filter((x) => ["draft", "sent", "approved"].includes(x.status)).reduce((s, x) => s + Number(x.total), 0);
  const won = all.filter((x) => x.status === "converted").length;
  const decided = all.filter((x) => ["converted", "rejected"].includes(x.status)).length;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader title="Quotations" subtitle={`${count("open")} open worth ${compactINR(openValue)} · ${decided ? Math.round((won / decided) * 100) : 0}% converted to orders`} actions={<LinkButton href="/quotations/new"><Plus className="size-4" /> New quotation</LinkButton>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <TabLinks
            active={status}
            tabs={[
              { key: "all", label: "All", href: "/quotations", count: count("all") },
              { key: "open", label: "Open", href: "/quotations?status=open", count: count("open") },
              { key: "draft", label: "Draft", href: "/quotations?status=draft", count: count("draft") },
              { key: "sent", label: "Sent", href: "/quotations?status=sent", count: count("sent") },
              { key: "approved", label: "Approved", href: "/quotations?status=approved", count: count("approved") },
              { key: "converted", label: "Order created", href: "/quotations?status=converted", count: count("converted") },
            ]}
          />
        </div>
        <form action="/quotations" className="relative lg:w-72">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
          <input name="q" defaultValue={sp.q} placeholder="Search customer or number" className="field rounded-full pl-10" />
        </form>
      </div>
      {list.length === 0 ? (
        <Card><EmptyState title="No quotations yet" body="Create one from the AI Order Desk or start a blank quotation." action={<LinkButton href="/quotations/new">New quotation</LinkButton>} /></Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((x) => {
            const st = QUOTE_STATUS[x.status];
            const expired = x.valid_until && x.valid_until < today && ["draft", "sent"].includes(x.status);
            return (
              <DocCard
                key={x.id}
                href={`/quotations/${x.id}`}
                status={x.status}
                statusLabel={st.label}
                statusTone={st.tone}
                dateLabel={statusDate(x.created_at)}
                title={x.number}
                subtitle={x.customer?.name ?? ""}
                amount={Number(x.total)}
                itemCount={x.quotation_items.length}
                items={x.quotation_items.map((i) => ({ category: i.product?.category ?? "Hardware", image_url: i.product?.image_url ?? null, name: i.product?.name ?? "" }))}
                extraBadge={
                  <>
                    {x.source_message_id && <Badge tone="violet" dot={false}>From AI desk</Badge>}
                    {expired ? <Badge tone="red">Expired</Badge> : x.valid_until && ["draft", "sent"].includes(x.status) ? <Badge tone="slate">Valid till {statusDate(x.valid_until)}</Badge> : null}
                  </>
                }
                footer={
                  <>
                    <a href={`/api/quotations/${x.id}/pdf`} className={buttonClass("secondary", "md", "w-full")}><Download className="size-4" /> PDF</a>
                    <Link href={`/quotations/${x.id}`} className={buttonClass(["draft", "sent", "approved"].includes(x.status) ? "dark" : "secondary", "md", "w-full")}>{x.status === "approved" ? "Make order" : ["draft", "sent"].includes(x.status) ? "Review" : "Open"}</Link>
                  </>
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
