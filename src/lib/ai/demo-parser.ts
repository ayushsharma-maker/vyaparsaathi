/**
 * Demo-mode extractor: a rule-based parser for typed or pasted order text (English + Hinglish).
 * Runs when no AI key is configured. It cannot read images, PDFs or audio — the UI says so.
 */
import { UNIT_WORDS } from "../matching";
import type { ExtractInput, ExtractedItem, ExtractedOrder, ExtractionProvider } from "./types";

const HINDI_NUMBERS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  barah: 12, pandrah: 15, bees: 20, pachees: 25, tees: 30, chalis: 40, chaalis: 40,
  pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, sau: 100,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, hundred: 100,
};

const SKIP = /\b(deliver|delivery|payment|baje|address|thank|namaste|namaskar|hello|regards|purchase order|bol raha|invoice|total)\b/i;
const UNIT_RE = [...UNIT_WORDS].sort((a, b) => b.length - a.length).join("|");
const HINDI_RE = Object.keys(HINDI_NUMBERS).sort((a, b) => b.length - a.length).join("|");

function parseSegment(seg: string): ExtractedItem | null {
  const raw = seg.trim();
  let s = raw.replace(/^\s*\d+\s*[.)]\s+/, "").trim();
  if (!s || SKIP.test(s)) return null;

  let quantity: number | null = null;
  let unit: string | null = null;
  let m: RegExpMatchArray | null;

  const unitMatch = s.match(new RegExp(`(?<![\\dx./])(\\d+(?:\\.\\d+)?)\\s*(${UNIT_RE})\\b`, "i"));
  if (unitMatch) {
    m = unitMatch;
    quantity = Number(m[1]);
    unit = m[2].toLowerCase();
    s = (s.slice(0, m.index) + " " + s.slice((m.index ?? 0) + m[0].length)).trim();
  } else if ((m = s.match(/[-–:=]\s*(\d+(?:\.\d+)?)\s*([a-z]+)?\s*$/i))) {
    quantity = Number(m[1]);
    unit = m[2]?.toLowerCase() ?? null;
    s = s.slice(0, m.index).trim();
  } else if ((m = s.match(/^(\d+(?:\.\d+)?)\s+(?!mm\b|x\b|inch\b)/i))) {
    quantity = Number(m[1]);
    s = s.slice(m[0].length).trim();
  } else if ((m = s.match(new RegExp(`\\b(${HINDI_RE})\\s+(${UNIT_RE})\\b`, "i")))) {
    quantity = HINDI_NUMBERS[m[1].toLowerCase()];
    unit = m[2].toLowerCase();
    s = (s.slice(0, m.index) + " " + s.slice((m.index ?? 0) + m[0].length)).trim();
  }
  if (quantity == null) return null;
  const product_query = s
    .replace(/\b(chahiye|bhi|bhej|dena|wali|wala|ke|ki|ka|please|pls|haan|aur)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!product_query) return null;
  return { raw, product_query, quantity, unit };
}

export function parseOrderText(text: string): ExtractedOrder {
  const notes: string[] = [];
  const segments = text
    .split(/\n|\.(?!\d)|;|,(?!\d)|\baur\b|\band\b/gi)
    .map((s) => s.trim())
    .filter(Boolean);
  const items: ExtractedItem[] = [];
  let delivery_note: string | null = null;
  const deliverySeg = segments.find((s) => /^deliver/i.test(s)) ?? segments.find((s) => /\b(baje|address)\b/i.test(s));
  if (deliverySeg) delivery_note = deliverySeg.replace(/^deliver(y)?\s*(to)?\s*:?\s*/i, "").trim();
  for (const seg of segments) {
    const it = parseSegment(seg);
    if (it) items.push(it);
  }
  const phone = text.match(/(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/)?.[0] ?? null;
  if (items.length === 0) notes.push("No product lines with a quantity were found. Try one product per line, like “50 bag UltraTech cement”.");
  return { customer_name: null, customer_phone: phone, delivery_note, items, notes };
}

export const demoProvider: ExtractionProvider = {
  name: "Demo parser (rule-based)",
  mode: "demo",
  async extract(input: ExtractInput) {
    if (!input.text?.trim()) {
      return {
        customer_name: null,
        customer_phone: null,
        delivery_note: null,
        items: [],
        notes: [
          "Demo mode reads typed or pasted text only. Reading photos, PDFs and voice notes needs a live AI key (Settings → AI & integrations). Please type the order in the message box.",
        ],
      };
    }
    return parseOrderText(input.text);
  },
};
