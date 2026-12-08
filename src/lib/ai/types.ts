/** What the AI (or the demo parser) is allowed to return: only what the customer said. No prices. */
export type ExtractedItem = {
  raw: string;
  product_query: string;
  quantity: number | null;
  unit: string | null;
};

export type ExtractedOrder = {
  customer_name: string | null;
  customer_phone: string | null;
  delivery_note: string | null;
  items: ExtractedItem[];
  transcript?: string | null;
  notes: string[];
};

export type ExtractInput = {
  text?: string | null;
  file?: { mime: string; base64: string; name: string } | null;
  channel: "whatsapp" | "text" | "voice" | "document" | "image";
};

export type ExtractResult = {
  mode: "live" | "demo";
  provider: string;
  order: ExtractedOrder;
};

export interface ExtractionProvider {
  name: string;
  mode: "live" | "demo";
  extract(input: ExtractInput): Promise<ExtractedOrder>;
}
