export type Business = {
  id: string;
  name: string;
  legal_name: string | null;
  gstin: string | null;
  state: string;
  state_code: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  upi_id: string | null;
  quote_prefix: string;
  order_prefix: string;
  quote_terms: string | null;
  is_demo: boolean;
};

export type Product = {
  id: string;
  business_id: string;
  sku: string | null;
  name: string;
  brand: string | null;
  category: string;
  unit: string;
  hsn: string | null;
  gst_rate: number;
  price: number;
  cost_price: number | null;
  stock: number;
  reorder_level: number;
  image_url: string | null;
  aliases: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Customer = {
  id: string;
  business_id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  city: string | null;
  state: string | null;
  state_code: string | null;
  address: string | null;
  credit_limit: number;
  opening_balance: number;
  notes: string | null;
  created_at: string;
};

export type DocItem = {
  id?: string;
  product_id: string | null;
  description: string;
  hsn: string | null;
  qty: number;
  unit: string;
  unit_price: number;
  discount_pct: number;
  gst_rate: number;
  taxable_amount: number;
  tax_amount: number;
  line_total: number;
  position: number;
};

export type DocTotals = {
  subtotal: number;
  discount_total: number;
  taxable_total: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax_total: number;
  total: number;
};

export type QuotationStatus = "draft" | "sent" | "approved" | "converted" | "rejected";
export type OrderStatus = "pending" | "confirmed" | "packed" | "dispatched" | "delivered" | "cancelled";

export type Quotation = DocTotals & {
  id: string;
  number: string;
  customer_id: string;
  status: QuotationStatus;
  valid_until: string | null;
  notes: string | null;
  place_of_supply: string | null;
  is_interstate: boolean;
  source_message_id: string | null;
  order_id: string | null;
  created_at: string;
};

export type Order = DocTotals & {
  id: string;
  number: string;
  customer_id: string;
  quotation_id: string | null;
  status: OrderStatus;
  stock_deducted: boolean;
  payment_status: "unpaid" | "partial" | "paid";
  amount_paid: number;
  expected_delivery: string | null;
  notes: string | null;
  place_of_supply: string | null;
  is_interstate: boolean;
  created_at: string;
};

export type InboundMessage = {
  id: string;
  channel: "whatsapp" | "text" | "voice" | "document" | "image";
  sender_name: string | null;
  sender_phone: string | null;
  customer_id: string | null;
  raw_text: string | null;
  file_path: string | null;
  file_name: string | null;
  file_mime: string | null;
  extraction: unknown;
  ai_mode: "live" | "demo" | null;
  status: "new" | "reviewed" | "converted" | "dismissed";
  quotation_id: string | null;
  is_sample: boolean;
  created_at: string;
};
