import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function loadEditorData(supabase: SupabaseClient, businessId: string) {
  const [{ data: products }, { data: customers }, { data: prices }] = await Promise.all([
    supabase.from("products").select("id, name, brand, category, unit, price, stock, gst_rate, image_url, sku").eq("business_id", businessId).eq("is_active", true).order("name"),
    supabase.from("customers").select("id, name, city, state_code").eq("business_id", businessId).order("name"),
    supabase.from("customer_prices").select("customer_id, product_id, price").eq("business_id", businessId),
  ]);
  return {
    products: (products ?? []).map((p) => ({ ...p, price: Number(p.price), stock: Number(p.stock), gst_rate: Number(p.gst_rate) })),
    customers: customers ?? [],
    prices: (prices ?? []).map((p) => ({ ...p, price: Number(p.price) })),
  };
}
