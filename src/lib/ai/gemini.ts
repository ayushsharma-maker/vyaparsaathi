import { GoogleGenAI } from "@google/genai";
import type { ExtractInput, ExtractedOrder, ExtractionProvider } from "./types";

const PROMPT = `You read purchase orders sent to an Indian building-material distributor.
Messages may be in English, Hindi or Hinglish, typed, photographed, handwritten, in a PDF, or a voice note.
Extract ONLY what the customer asked for. Rules:
- One entry per product line. Keep brand, size, grade and variant words in "product_query" (e.g. "UltraTech OPC 53 cement").
- "quantity" is a number. Convert Hindi number words (pachas = 50, sau = 100). Use null if unclear.
- "unit" is the unit the customer used (bag, kg, box, pc, coil, length, pair, bucket, ltr) or null.
- "raw" is the original words for that line.
- Never add prices, totals, discounts or stock information. Never invent products that were not asked for.
- If the input is audio, also return the full transcript in "transcript".
- Put anything unclear (illegible words, missing quantities) into "notes" in simple English.`;

const SCHEMA = {
  type: "object",
  properties: {
    customer_name: { type: ["string", "null"] },
    customer_phone: { type: ["string", "null"] },
    delivery_note: { type: ["string", "null"] },
    transcript: { type: ["string", "null"] },
    notes: { type: "array", items: { type: "string" } },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          raw: { type: "string" },
          product_query: { type: "string" },
          quantity: { type: ["number", "null"] },
          unit: { type: ["string", "null"] },
        },
        required: ["raw", "product_query", "quantity", "unit"],
      },
    },
  },
  required: ["items", "notes"],
};

export function geminiProvider(apiKey: string, model = process.env.GEMINI_MODEL || "gemini-2.5-flash"): ExtractionProvider {
  const ai = new GoogleGenAI({ apiKey });
  return {
    name: `Google Gemini (${model})`,
    mode: "live",
    async extract(input: ExtractInput): Promise<ExtractedOrder> {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: PROMPT }];
      parts.push({ text: `Channel: ${input.channel}` });
      if (input.text?.trim()) parts.push({ text: `Message:\n${input.text}` });
      if (input.file) parts.push({ inlineData: { mimeType: input.file.mime, data: input.file.base64 } });

      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: { responseMimeType: "application/json", responseJsonSchema: SCHEMA, temperature: 0 },
      });
      const parsed = JSON.parse(res.text ?? "{}") as Partial<ExtractedOrder>;
      return {
        customer_name: parsed.customer_name ?? null,
        customer_phone: parsed.customer_phone ?? null,
        delivery_note: parsed.delivery_note ?? null,
        transcript: parsed.transcript ?? null,
        notes: Array.isArray(parsed.notes) ? parsed.notes.map(String) : [],
        items: (parsed.items ?? [])
          .filter((i) => i && typeof i.product_query === "string" && i.product_query.trim())
          .map((i) => ({
            raw: String(i.raw ?? i.product_query),
            product_query: String(i.product_query),
            quantity: typeof i.quantity === "number" && Number.isFinite(i.quantity) && i.quantity > 0 ? i.quantity : null,
            unit: i.unit ? String(i.unit) : null,
          })),
      };
    },
  };
}
