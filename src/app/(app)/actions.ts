"use server";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/session";
import { buildDocument, type LineDraft } from "@/lib/documents";
import { extractOrder } from "@/lib/ai";
import { reviewExtraction, type ReviewedDraft } from "@/lib/order-review";
import { GST_RATES } from "@/lib/pricing";
import { INDIAN_STATES } from "@/lib/constants";

export type Result<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "Something went wrong." });
const refresh = () => revalidatePath("/", "layout");
const num = (v: FormDataEntryValue | null, d = 0) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : d;
};
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;

/* ============================================================ Inventory */

export async function saveProduct(form: FormData): Promise<Result<{ id: string }>> {
  try {
    const { supabase, business } = await requireBusiness();
    const id = str(form.get("id"));
    const name = str(form.get("name"));
    if (!name) throw new Error("Product name is required.");
    const price = num(form.get("price"), -1);
    if (price < 0) throw new Error("Enter a valid selling price.");
    const gst = num(form.get("gst_rate"), 18);
    if (!GST_RATES.includes(gst as (typeof GST_RATES)[number])) throw new Error("GST must be 0, 5, 12, 18 or 28%.");
    const row: Record<string, unknown> = {
      name,
      sku: str(form.get("sku")),
      brand: str(form.get("brand")),
      category: str(form.get("category")) ?? "Hardware",
      unit: str(form.get("unit")) ?? "pc",
      hsn: str(form.get("hsn")),
      gst_rate: gst,
      price,
      cost_price: str(form.get("cost_price")) ? num(form.get("cost_price")) : null,
      reorder_level: num(form.get("reorder_level")),
      aliases: String(form.get("aliases") ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    };

    const file = form.get("image");
    if (file instanceof File && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) throw new Error("Image must be under 5 MB.");
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${business.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(`Image upload failed: ${error.message}`);
      row.image_url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    } else if (form.get("remove_image") === "1") {
      row.image_url = null;
    }

    if (id) {
      const { error } = await supabase.from("products").update(row).eq("id", id).eq("business_id", business.id);
      if (error) throw error;
      refresh();
      return { ok: true, data: { id }, message: "Product updated" };
    }
    const opening = num(form.get("stock"));
    if (opening < 0) throw new Error("Opening stock cannot be negative.");
    const { data, error } = await supabase.from("products").insert({ ...row, stock: opening, business_id: business.id }).select("id").single();
    if (error) throw error.code === "23505" ? new Error("Another product already uses this SKU.") : error;
    refresh();
    return { ok: true, data: { id: data.id }, message: "Product added" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteProduct(id: string): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const { count } = await supabase.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
    if ((count ?? 0) > 0) {
      const { error } = await supabase.from("products").update({ is_active: false }).eq("id", id).eq("business_id", business.id);
      if (error) throw error;
      refresh();
      return { ok: true, message: "Product is used in past orders, so it was archived instead of deleted." };
    }
    const { error } = await supabase.from("products").delete().eq("id", id).eq("business_id", business.id);
    if (error) throw error;
    refresh();
    return { ok: true, message: "Product deleted" };
  } catch (e) {
    return fail(e);
  }
}

export async function restoreProduct(id: string): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const { error } = await supabase.from("products").update({ is_active: true }).eq("id", id).eq("business_id", business.id);
    if (error) throw error;
    refresh();
    return { ok: true, message: "Product restored" };
  } catch (e) {
    return fail(e);
  }
}

export async function adjustStock(productId: string, change: number, reason: "purchase" | "adjustment" | "return", note: string): Promise<Result<{ balance: number }>> {
  try {
    const { supabase } = await requireBusiness();
    if (!Number.isFinite(change) || change === 0) throw new Error("Enter how much stock to add or remove.");
    const { data, error } = await supabase.rpc("adjust_stock", { p_product: productId, p_change: change, p_reason: reason, p_note: note || null });
    if (error) throw error;
    refresh();
    return { ok: true, data: { balance: Number(data) }, message: `Stock updated. New balance: ${Number(data)}` };
  } catch (e) {
    return fail(e);
  }
}

/* ============================================================ Customers */

export async function saveCustomer(form: FormData): Promise<Result<{ id: string }>> {
  try {
    const { supabase, business } = await requireBusiness();
    const id = str(form.get("id"));
    const name = str(form.get("name"));
    if (!name) throw new Error("Business name is required.");
    const stateName = str(form.get("state"));
    const st = INDIAN_STATES.find((s) => s.name === stateName);
    const gstin = str(form.get("gstin"))?.toUpperCase() ?? null;
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) throw new Error("GSTIN looks incorrect (15 characters).");
    const row = {
      name,
      contact_person: str(form.get("contact_person")),
      phone: str(form.get("phone")),
      email: str(form.get("email")),
      gstin,
      city: str(form.get("city")),
      state: st?.name ?? business.state,
      state_code: st?.code ?? business.state_code,
      address: str(form.get("address")),
      credit_limit: num(form.get("credit_limit")),
      opening_balance: num(form.get("opening_balance")),
      notes: str(form.get("notes")),
    };
    if (id) {
      const { error } = await supabase.from("customers").update(row).eq("id", id).eq("business_id", business.id);
      if (error) throw error;
      refresh();
      return { ok: true, data: { id }, message: "Customer updated" };
    }
    const { data, error } = await supabase.from("customers").insert({ ...row, business_id: business.id }).select("id").single();
    if (error) throw error;
    refresh();
    return { ok: true, data: { id: data.id }, message: "Customer added" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCustomer(id: string): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const [{ count: o }, { count: q }] = await Promise.all([
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("customer_id", id),
      supabase.from("quotations").select("id", { count: "exact", head: true }).eq("customer_id", id),
    ]);
    if ((o ?? 0) + (q ?? 0) > 0) throw new Error("This customer has orders or quotations, so it cannot be deleted.");
    const { error } = await supabase.from("customers").delete().eq("id", id).eq("business_id", business.id);
    if (error) throw error;
    refresh();
    return { ok: true, message: "Customer deleted" };
  } catch (e) {
    return fail(e);
  }
}

export async function setCustomerPrice(customerId: string, productId: string, price: number | null): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    if (price == null) {
      const { error } = await supabase.from("customer_prices").delete().eq("customer_id", customerId).eq("product_id", productId);
      if (error) throw error;
    } else {
      if (!Number.isFinite(price) || price < 0) throw new Error("Enter a valid price.");
      const { error } = await supabase.from("customer_prices").upsert({ business_id: business.id, customer_id: customerId, product_id: productId, price }, { onConflict: "customer_id,product_id" });
      if (error) throw error;
    }
    refresh();
    return { ok: true, message: price == null ? "Special rate removed" : "Special rate saved" };
  } catch (e) {
    return fail(e);
  }
}

/* ============================================================ AI Order Desk */

async function runReview(messageId: string): Promise<ReviewedDraft & { mode: "live" | "demo"; provider: string }> {
  const { supabase, business } = await requireBusiness();
  const { data: msg, error } = await supabase.from("inbound_messages").select("*").eq("id", messageId).eq("business_id", business.id).single();
  if (error || !msg) throw new Error("Message not found.");

  let file: { mime: string; base64: string; name: string } | null = null;
  if (msg.file_path) {
    const { data: blob } = await supabase.storage.from("order-documents").download(msg.file_path);
    if (blob) file = { mime: msg.file_mime ?? blob.type, base64: Buffer.from(await blob.arrayBuffer()).toString("base64"), name: msg.file_name ?? "file" };
  }
  const result = await extractOrder({ text: msg.raw_text, file, channel: msg.channel });

  const [{ data: products }, { data: customers }, { data: prices }] = await Promise.all([
    supabase.from("products").select("id, name, brand, category, unit, aliases, sku, price, stock, gst_rate, hsn, image_url").eq("business_id", business.id).eq("is_active", true),
    supabase.from("customers").select("id, name, contact_person, phone").eq("business_id", business.id),
    supabase.from("customer_prices").select("customer_id, product_id, price").eq("business_id", business.id),
  ]);
  const byCustomer = new Map<string, Map<string, number>>();
  for (const p of prices ?? []) {
    if (!byCustomer.has(p.customer_id)) byCustomer.set(p.customer_id, new Map());
    byCustomer.get(p.customer_id)!.set(p.product_id, Number(p.price));
  }
  const catalogue = (products ?? []).map((p) => ({ ...p, price: Number(p.price), stock: Number(p.stock), gst_rate: Number(p.gst_rate), aliases: p.aliases ?? [] }));
  const reviewed = reviewExtraction(result.order, catalogue, customers ?? [], byCustomer, {
    customer_id: msg.customer_id,
    sender_name: msg.sender_name,
    sender_phone: msg.sender_phone,
  });
  const payload = { ...reviewed, mode: result.mode, provider: result.provider, transcript: result.order.transcript ?? null };
  await supabase.from("inbound_messages").update({ extraction: payload, ai_mode: result.mode, status: msg.status === "new" ? "reviewed" : msg.status }).eq("id", messageId);
  return payload;
}

export async function createInboundMessage(form: FormData): Promise<Result<{ id: string }>> {
  try {
    const { supabase, business } = await requireBusiness();
    const channel = String(form.get("channel") ?? "text") as "whatsapp" | "text" | "voice" | "document" | "image";
    const text = str(form.get("text"));
    const file = form.get("file");
    const hasFile = file instanceof File && file.size > 0;
    if (!text && !hasFile) throw new Error("Paste the order text or attach a file.");
    let file_path: string | null = null;
    let file_name: string | null = null;
    let file_mime: string | null = null;
    if (hasFile) {
      const f = file as File;
      if (f.size > 10 * 1024 * 1024) throw new Error("File must be under 10 MB.");
      file_name = f.name;
      file_mime = f.type || "application/octet-stream";
      file_path = `${business.id}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("order-documents").upload(file_path, f, { contentType: file_mime });
      if (error) throw new Error(`Upload failed: ${error.message}`);
    }
    const customerId = str(form.get("customer_id"));
    const { data, error } = await supabase
      .from("inbound_messages")
      .insert({
        business_id: business.id,
        channel: hasFile && channel === "text" ? (file_mime?.startsWith("image/") ? "image" : file_mime?.startsWith("audio/") ? "voice" : "document") : channel,
        raw_text: text,
        file_path,
        file_name,
        file_mime,
        sender_name: str(form.get("sender_name")),
        sender_phone: str(form.get("sender_phone")),
        customer_id: customerId,
      })
      .select("id")
      .single();
    if (error) throw error;
    await runReview(data.id);
    refresh();
    return { ok: true, data: { id: data.id }, message: "Order read. Please review the items." };
  } catch (e) {
    return fail(e);
  }
}

export async function processMessage(id: string): Promise<Result> {
  try {
    await runReview(id);
    refresh();
    return { ok: true, message: "Order read again" };
  } catch (e) {
    return fail(e);
  }
}

export async function dismissMessage(id: string): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const { error } = await supabase.from("inbound_messages").update({ status: "dismissed" }).eq("id", id).eq("business_id", business.id);
    if (error) throw error;
    refresh();
    return { ok: true, message: "Message archived" };
  } catch (e) {
    return fail(e);
  }
}

export async function getFileUrl(path: string): Promise<Result<{ url: string }>> {
  try {
    const { supabase } = await requireBusiness();
    const { data, error } = await supabase.storage.from("order-documents").createSignedUrl(path, 300);
    if (error) throw error;
    return { ok: true, data: { url: data.signedUrl } };
  } catch (e) {
    return fail(e);
  }
}

/** Preview totals for the desk/editor without saving — still computed on the server. */
export async function previewDocument(customerId: string, lines: LineDraft[]): Promise<Result<Awaited<ReturnType<typeof buildDocument>>>> {
  try {
    const { supabase, business } = await requireBusiness();
    return { ok: true, data: await buildDocument(supabase, business, customerId, lines) };
  } catch (e) {
    return fail(e);
  }
}

/* ============================================================ Quotations */

export async function saveQuotation(input: { id?: string | null; customerId: string; lines: LineDraft[]; notes?: string | null; validUntil?: string | null; messageId?: string | null }): Promise<Result<{ id: string }>> {
  try {
    const { supabase, business, user } = await requireBusiness();
    const doc = await buildDocument(supabase, business, input.customerId, input.lines);
    const head = {
      customer_id: input.customerId,
      notes: input.notes ?? null,
      valid_until: input.validUntil || new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
      place_of_supply: doc.placeOfSupply,
      is_interstate: doc.isInterstate,
      ...doc.totals,
    };
    let id = input.id ?? null;
    if (id) {
      const { data: q } = await supabase.from("quotations").select("status").eq("id", id).single();
      if (!q || !["draft", "sent"].includes(q.status)) throw new Error("Only draft or sent quotations can be edited.");
      const { error } = await supabase.from("quotations").update(head).eq("id", id);
      if (error) throw error;
      await supabase.from("quotation_items").delete().eq("quotation_id", id);
    } else {
      const { data: number, error: nErr } = await supabase.rpc("next_doc_number", { p_business: business.id, p_kind: "quotation" });
      if (nErr) throw nErr;
      const { data, error } = await supabase
        .from("quotations")
        .insert({ ...head, business_id: business.id, number, status: "draft", created_by: user.id, source_message_id: input.messageId ?? null })
        .select("id")
        .single();
      if (error) throw error;
      id = data.id as string;
    }
    const { error: iErr } = await supabase.from("quotation_items").insert(doc.items.map((it) => ({ ...it, business_id: business.id, quotation_id: id })));
    if (iErr) throw iErr;
    if (input.messageId) await supabase.from("inbound_messages").update({ status: "converted", quotation_id: id }).eq("id", input.messageId);
    refresh();
    return { ok: true, data: { id: id! }, message: input.id ? "Quotation updated" : "Quotation created" };
  } catch (e) {
    return fail(e);
  }
}

export async function setQuotationStatus(id: string, status: "draft" | "sent" | "approved" | "rejected"): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const { data: q } = await supabase.from("quotations").select("status").eq("id", id).eq("business_id", business.id).single();
    if (!q) throw new Error("Quotation not found.");
    if (q.status === "converted") throw new Error("This quotation is already an order.");
    const { error } = await supabase.from("quotations").update({ status }).eq("id", id);
    if (error) throw error;
    refresh();
    return { ok: true, message: `Marked as ${status}` };
  } catch (e) {
    return fail(e);
  }
}

export async function convertQuotation(id: string): Promise<Result<{ orderId: string }>> {
  try {
    const { supabase } = await requireBusiness();
    const { data, error } = await supabase.rpc("convert_quotation", { p_quote: id });
    if (error) throw error;
    refresh();
    return { ok: true, data: { orderId: data as string }, message: "Order created from quotation" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteQuotation(id: string): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const { data: q } = await supabase.from("quotations").select("status").eq("id", id).eq("business_id", business.id).single();
    if (!q) throw new Error("Quotation not found.");
    if (q.status === "converted") throw new Error("This quotation already became an order and cannot be deleted.");
    await supabase.from("inbound_messages").update({ status: "reviewed", quotation_id: null }).eq("quotation_id", id);
    const { error } = await supabase.from("quotations").delete().eq("id", id);
    if (error) throw error;
    refresh();
    return { ok: true, message: "Quotation deleted" };
  } catch (e) {
    return fail(e);
  }
}

/* ============================================================ Orders */

export async function saveOrder(input: { id?: string | null; customerId: string; lines: LineDraft[]; notes?: string | null; expectedDelivery?: string | null }): Promise<Result<{ id: string }>> {
  try {
    const { supabase, business, user } = await requireBusiness();
    const doc = await buildDocument(supabase, business, input.customerId, input.lines);
    const head = {
      customer_id: input.customerId,
      notes: input.notes ?? null,
      expected_delivery: input.expectedDelivery || null,
      place_of_supply: doc.placeOfSupply,
      is_interstate: doc.isInterstate,
      ...doc.totals,
    };
    let id = input.id ?? null;
    if (id) {
      const { data: o } = await supabase.from("orders").select("status, stock_deducted").eq("id", id).single();
      if (!o || o.status !== "pending" || o.stock_deducted) throw new Error("Only new (unconfirmed) orders can be edited.");
      const { error } = await supabase.from("orders").update(head).eq("id", id);
      if (error) throw error;
      const { error: dErr } = await supabase.from("order_items").delete().eq("order_id", id);
      if (dErr) throw dErr;
    } else {
      const { data: number, error: nErr } = await supabase.rpc("next_doc_number", { p_business: business.id, p_kind: "order" });
      if (nErr) throw nErr;
      const { data, error } = await supabase.from("orders").insert({ ...head, business_id: business.id, number, status: "pending", created_by: user.id }).select("id").single();
      if (error) throw error;
      id = data.id as string;
    }
    const { error: iErr } = await supabase.from("order_items").insert(doc.items.map((it) => ({ ...it, business_id: business.id, order_id: id })));
    if (iErr) throw iErr;
    refresh();
    return { ok: true, data: { id: id! }, message: input.id ? "Order updated" : "Order created" };
  } catch (e) {
    return fail(e);
  }
}

export async function setOrderStatus(id: string, status: string): Promise<Result> {
  try {
    const { supabase } = await requireBusiness();
    const { error } = await supabase.rpc("set_order_status", { p_order: id, p_status: status });
    if (error) throw error;
    refresh();
    return { ok: true, message: status === "confirmed" ? "Order confirmed and stock deducted" : status === "cancelled" ? "Order cancelled" : "Status updated" };
  } catch (e) {
    return fail(e);
  }
}

export async function recordPayment(id: string, amount: number): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter the amount received.");
    const { data: o } = await supabase.from("orders").select("total, amount_paid, status").eq("id", id).eq("business_id", business.id).single();
    if (!o) throw new Error("Order not found.");
    if (o.status === "cancelled") throw new Error("This order is cancelled.");
    const paid = Math.round((Number(o.amount_paid) + amount) * 100) / 100;
    if (paid > Number(o.total) + 0.009) throw new Error(`That is more than the balance due (₹${(Number(o.total) - Number(o.amount_paid)).toFixed(2)}).`);
    const payment_status = paid >= Number(o.total) - 0.009 ? "paid" : "partial";
    const { error } = await supabase.from("orders").update({ amount_paid: paid, payment_status }).eq("id", id);
    if (error) throw error;
    refresh();
    return { ok: true, message: payment_status === "paid" ? "Fully paid" : "Payment recorded" };
  } catch (e) {
    return fail(e);
  }
}

/* ============================================================ Settings */

export async function updateBusiness(form: FormData): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    const st = INDIAN_STATES.find((s) => s.name === form.get("state"));
    const gstin = str(form.get("gstin"))?.toUpperCase() ?? null;
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) throw new Error("GSTIN looks incorrect (15 characters).");
    const name = str(form.get("name"));
    if (!name) throw new Error("Business name is required.");
    const { error } = await supabase
      .from("businesses")
      .update({
        name,
        legal_name: str(form.get("legal_name")),
        gstin,
        state: st?.name ?? business.state,
        state_code: st?.code ?? business.state_code,
        city: str(form.get("city")),
        address: str(form.get("address")),
        phone: str(form.get("phone")),
        email: str(form.get("email")),
        upi_id: str(form.get("upi_id")),
        quote_prefix: str(form.get("quote_prefix")) ?? "QT",
        order_prefix: str(form.get("order_prefix")) ?? "SO",
        quote_terms: str(form.get("quote_terms")),
      })
      .eq("id", business.id);
    if (error) throw error;
    refresh();
    return { ok: true, message: "Business details saved" };
  } catch (e) {
    return fail(e);
  }
}

export async function resetDemoData(): Promise<Result> {
  try {
    const { supabase, business } = await requireBusiness();
    if (!business.is_demo) throw new Error("Only demo businesses can be reset.");
    const { error } = await supabase.rpc("reset_demo_data", { bid: business.id });
    if (error) throw error;
    refresh();
    return { ok: true, message: "Demo data reset to the original sample" };
  } catch (e) {
    return fail(e);
  }
}
