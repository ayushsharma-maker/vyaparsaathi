import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Outstanding = opening balance + unpaid part of every non-cancelled order */
export async function customerBalances(supabase: SupabaseClient, businessId: string) {
  const [{ data: customers }, { data: orders }] = await Promise.all([
    supabase.from("customers").select("*").eq("business_id", businessId).order("name"),
    supabase.from("orders").select("id, customer_id, total, amount_paid, status, created_at").eq("business_id", businessId).neq("status", "cancelled"),
  ]);
  const agg = new Map<string, { outstanding: number; orders: number; revenue: number; last: string | null }>();
  for (const o of orders ?? []) {
    const a = agg.get(o.customer_id) ?? { outstanding: 0, orders: 0, revenue: 0, last: null };
    a.orders += 1;
    a.revenue += Number(o.total);
    a.outstanding += Number(o.total) - Number(o.amount_paid);
    if (!a.last || o.created_at > a.last) a.last = o.created_at;
    agg.set(o.customer_id, a);
  }
  return (customers ?? []).map((c) => {
    const a = agg.get(c.id) ?? { outstanding: 0, orders: 0, revenue: 0, last: null };
    return { ...c, outstanding: Math.round((Number(c.opening_balance) + a.outstanding) * 100) / 100, order_count: a.orders, revenue: a.revenue, last_order_at: a.last };
  });
}
