import { requireBusiness } from "@/lib/session";
import { aiStatus } from "@/lib/ai";
import { OrderDesk } from "./order-desk";
import type { InboundMessage } from "@/lib/types";

export const metadata = { title: "AI Order Desk" };

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string; new?: string; view?: string }> }) {
  const sp = await searchParams;
  const { supabase, business } = await requireBusiness();
  const view = sp.view === "done" ? "done" : "open";
  const [{ data: messages }, { data: products }, { data: customers }, { data: prices }] = await Promise.all([
    supabase
      .from("inbound_messages")
      .select("*")
      .eq("business_id", business.id)
      .in("status", view === "done" ? ["converted", "dismissed"] : ["new", "reviewed"])
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("products").select("id, name, brand, category, unit, price, stock, gst_rate, hsn, image_url, sku").eq("business_id", business.id).eq("is_active", true).order("name"),
    supabase.from("customers").select("id, name, contact_person, phone, city, state, state_code").eq("business_id", business.id).order("name"),
    supabase.from("customer_prices").select("customer_id, product_id, price").eq("business_id", business.id),
  ]);
  const msgs = (messages ?? []) as InboundMessage[];
  const selectedId = sp.new ? null : (sp.m ?? msgs[0]?.id ?? null);
  return (
    <OrderDesk
      key={selectedId ?? "new"}
      business={{ name: business.name, gstin: business.gstin, state_code: business.state_code, city: business.city, is_demo: business.is_demo }}
      ai={aiStatus()}
      view={view}
      messages={msgs}
      selectedId={selectedId}
      startNew={!!sp.new}
      products={(products ?? []).map((p) => ({ ...p, price: Number(p.price), stock: Number(p.stock), gst_rate: Number(p.gst_rate) }))}
      customers={customers ?? []}
      prices={(prices ?? []).map((p) => ({ ...p, price: Number(p.price) }))}
    />
  );
}
