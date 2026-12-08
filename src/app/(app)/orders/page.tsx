import Link from "next/link";
import { LayoutGrid, List, Plus, Search } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { Badge, Card, EmptyState, LinkButton, PageHeader, TabLinks, buttonClass } from "@/components/ui";
import { DocCard, statusDate } from "@/components/order-card";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/lib/constants";
import { date, money0 } from "@/lib/format";
import { cn } from "@/lib/cn";
import { OrderQuickAction } from "./quick-action";

export const metadata = { title: "Orders" };

type Row = {
  id: string; number: string; status: string; total: number; amount_paid: number; payment_status: string; created_at: string; expected_delivery: string | null; stock_deducted: boolean;
  customer: { name: string; city: string | null } | null;
  order_items: { qty: number; product: { name: string; category: string; image_url: string | null } | null }[];
};

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; view?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const { data } = await supabase
    .from("orders")
    .select("id, number, status, total, amount_paid, payment_status, created_at, expected_delivery, stock_deducted, customer:customers(name, city), order_items(qty, product:products(name, category, image_url))")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false });
  const all = (data ?? []) as unknown as Row[];
  const status = sp.status ?? "all";
  const q = (sp.q ?? "").toLowerCase().trim();
  const view = sp.view === "list" ? "list" : "gallery";
  const active = ["pending", "confirmed", "packed", "dispatched"];
  const filtered = all
    .filter((o) => (status === "all" ? true : status === "active" ? active.includes(o.status) : o.status === status))
    .filter((o) => !q || o.number.toLowerCase().includes(q) || (o.customer?.name ?? "").toLowerCase().includes(q));
  const count = (s: string) => all.filter((o) => (s === "all" ? true : s === "active" ? active.includes(o.status) : o.status === s)).length;
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...(sp.status ? { status: sp.status } : {}), ...(sp.q ? { q: sp.q } : {}), ...(sp.view ? { view: sp.view } : {}), ...patch });
    return `/orders?${p.toString()}`;
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        subtitle="Confirm, pack, dispatch and collect payment. Stock is deducted once, when you confirm."
        actions={
          <>
            <div className="flex rounded-xl bg-white p-1 ring-1 ring-line">
              <Link href={qs({ view: "gallery" })} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold", view === "gallery" ? "bg-subtle text-ink" : "text-muted")}><LayoutGrid className="size-4" /> Gallery</Link>
              <Link href={qs({ view: "list" })} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold", view === "list" ? "bg-subtle text-ink" : "text-muted")}><List className="size-4" /> List</Link>
            </div>
            <LinkButton href="/orders/new"><Plus className="size-4" /> New order</LinkButton>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <TabLinks
            active={status}
            tabs={[
              { key: "all", label: "All", href: qs({ status: "all" }), count: count("all") },
              { key: "active", label: "In progress", href: qs({ status: "active" }), count: count("active") },
              { key: "pending", label: "New", href: qs({ status: "pending" }), count: count("pending") },
              { key: "dispatched", label: "Out for delivery", href: qs({ status: "dispatched" }), count: count("dispatched") },
              { key: "delivered", label: "Delivered", href: qs({ status: "delivered" }), count: count("delivered") },
              { key: "cancelled", label: "Cancelled", href: qs({ status: "cancelled" }), count: count("cancelled") },
            ]}
          />
        </div>
        <form action="/orders" className="relative lg:w-72">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
          <input name="q" defaultValue={sp.q} placeholder="Search customer or order no." className="field rounded-full pl-10" />
        </form>
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState title="No orders here" body="Orders you create or convert from quotations show up here." action={<LinkButton href="/order-desk">Open AI Order Desk</LinkButton>} /></Card>
      ) : view === "gallery" ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((o) => {
            const st = ORDER_STATUS[o.status];
            const pay = PAYMENT_STATUS[o.payment_status];
            return (
              <DocCard
                key={o.id}
                href={`/orders/${o.id}`}
                status={o.status}
                statusLabel={st.label}
                statusTone={st.tone}
                dateLabel={o.status === "dispatched" && o.expected_delivery ? `Expected ${statusDate(o.expected_delivery)}` : statusDate(o.created_at)}
                title={`Order #${o.number}`}
                subtitle={o.customer?.name ?? ""}
                amount={Number(o.total)}
                itemCount={o.order_items.length}
                items={o.order_items.map((i) => ({ category: i.product?.category ?? "Hardware", image_url: i.product?.image_url ?? null, name: i.product?.name ?? "" }))}
                extraBadge={o.status !== "cancelled" ? <Badge tone={pay.tone}>{pay.label}</Badge> : undefined}
                footer={<OrderQuickAction id={o.id} status={o.status} />}
              />
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead className="border-b border-line text-[12px] font-semibold text-muted">
              <tr>
                <th className="px-5 py-3.5">Order</th><th className="px-3">Customer</th><th className="px-3">Date</th><th className="px-3">Status</th><th className="px-3">Payment</th><th className="px-3 text-right">Items</th><th className="px-5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((o) => (
                <tr key={o.id} className="hover:bg-subtle">
                  <td className="px-5 py-3.5 font-bold"><Link href={`/orders/${o.id}`} className="hover:text-brand-600">{o.number}</Link></td>
                  <td className="px-3">{o.customer?.name}</td>
                  <td className="px-3 text-muted">{date(o.created_at)}</td>
                  <td className="px-3"><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
                  <td className="px-3">{o.status !== "cancelled" && <Badge tone={PAYMENT_STATUS[o.payment_status].tone}>{PAYMENT_STATUS[o.payment_status].label}</Badge>}</td>
                  <td className="px-3 text-right tnum">{o.order_items.length}</td>
                  <td className="px-5 text-right font-bold tnum">{money0(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <p className="mt-6 text-center text-[12.5px] text-muted">Showing {filtered.length} of {all.length} orders</p>
      <Link href="/order-desk" className={buttonClass("ghost", "sm", "mx-auto mt-2 flex w-fit")}>Got an order on WhatsApp? Use the AI Order Desk →</Link>
    </div>
  );
}
