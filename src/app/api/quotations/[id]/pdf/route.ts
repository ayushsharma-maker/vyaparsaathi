import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { createClient } from "@/lib/supabase/server";
import { amountInWords } from "@/lib/format";
import { taxBreakup } from "@/lib/pricing";

export const runtime = "nodejs";

const rs = (n: number | string) => "Rs. " + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "-");
// Standard PDF fonts only support WinAnsi characters
const clean = (s: string | null | undefined) => (s ?? "").replace(/[^\x20-\x7E]/g, "");

const INK = rgb(0.06, 0.09, 0.16);
const MUTED = rgb(0.39, 0.45, 0.55);
const BRAND = rgb(0.31, 0.42, 0.96);
const LINE = rgb(0.9, 0.91, 0.94);

function wrap(text: string, font: PDFFont, size: number, max: number) {
  const words = clean(text).split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data: q } = await supabase.from("quotations").select("*, customer:customers(*), business:businesses(*), quotation_items(*)").eq("id", id).single();
  if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = q.business;
  const c = q.customer;
  type Item = { description: string; hsn: string | null; qty: number; unit: string; unit_price: number; discount_pct: number; gst_rate: number; taxable_amount: number; position: number };
  const items = (q.quotation_items as Item[]).sort((a, z) => a.position - z.position);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Quotation ${q.number}`);
  pdf.setAuthor(clean(b.name));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28;
  const H = 841.89;
  const M = 40;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const text = (s: string, x: number, yy: number, o: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; right?: boolean } = {}) => {
    const size = o.size ?? 10;
    const f = o.f ?? font;
    const t = clean(s);
    const xx = o.right ? x - f.widthOfTextAtSize(t, size) : x;
    page.drawText(t, { x: xx, y: yy, size, font: f, color: o.color ?? INK });
  };

  // Header band
  page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: BRAND });
  text(b.name, M, y - 14, { size: 18, f: bold });
  y -= 30;
  for (const l of wrap(b.address ?? "", font, 9, 260)) {
    text(l, M, y, { size: 9, color: MUTED });
    y -= 12;
  }
  text([b.phone, b.email].filter(Boolean).join("  |  "), M, y, { size: 9, color: MUTED });
  y -= 12;
  if (b.gstin) text(`GSTIN: ${b.gstin}`, M, y, { size: 9, f: bold });

  let ry = H - M - 12;
  text("QUOTATION", W - M, ry, { size: 10, f: bold, color: BRAND, right: true });
  ry -= 20;
  text(q.number, W - M, ry, { size: 16, f: bold, right: true });
  ry -= 18;
  text(`Date: ${d(q.created_at)}`, W - M, ry, { size: 9, color: MUTED, right: true });
  ry -= 12;
  text(`Valid till: ${d(q.valid_until)}`, W - M, ry, { size: 9, color: MUTED, right: true });
  ry -= 12;
  text(`Place of supply: ${q.place_of_supply ?? ""}`, W - M, ry, { size: 9, color: MUTED, right: true });

  y = Math.min(y, ry) - 26;
  // Bill to
  page.drawRectangle({ x: M, y: y - 62, width: W - 2 * M, height: 70, color: rgb(0.97, 0.97, 0.98), borderColor: LINE, borderWidth: 1 });
  text("BILL TO", M + 12, y - 8, { size: 8, f: bold, color: MUTED });
  text(c.name, M + 12, y - 24, { size: 12, f: bold });
  text([c.contact_person, c.phone].filter(Boolean).join("  |  "), M + 12, y - 38, { size: 9, color: MUTED });
  text(c.address ?? "", M + 12, y - 50, { size: 9, color: MUTED });
  if (c.gstin) text(`GSTIN: ${c.gstin}`, W - M - 12, y - 24, { size: 9, f: bold, right: true });
  y -= 90;

  // Table
  const cols = { n: M, item: M + 20, hsn: M + 235, qty: M + 315, rate: M + 375, gst: M + 395, amt: W - M };
  const header = () => {
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: INK });
    text("#", cols.n + 4, y, { size: 8.5, f: bold, color: rgb(1, 1, 1) });
    text("Item", cols.item, y, { size: 8.5, f: bold, color: rgb(1, 1, 1) });
    text("HSN", cols.hsn, y, { size: 8.5, f: bold, color: rgb(1, 1, 1) });
    text("Qty", cols.qty, y, { size: 8.5, f: bold, color: rgb(1, 1, 1), right: true });
    text("Rate", cols.rate, y, { size: 8.5, f: bold, color: rgb(1, 1, 1), right: true });
    text("GST", cols.gst + 20, y, { size: 8.5, f: bold, color: rgb(1, 1, 1), right: true });
    text("Amount", cols.amt - 4, y, { size: 8.5, f: bold, color: rgb(1, 1, 1), right: true });
    y -= 24;
  };
  header();
  items.forEach((it, i) => {
    const lines = wrap(it.description + (Number(it.discount_pct) > 0 ? ` (${Number(it.discount_pct)}% off)` : ""), font, 9, 205);
    const rowH = Math.max(1, lines.length) * 12 + 8;
    if (y - rowH < 180) {
      page = pdf.addPage([W, H]);
      y = H - M;
      header();
    }
    text(String(i + 1), cols.n + 4, y, { size: 9, color: MUTED });
    lines.forEach((l, k) => text(l, cols.item, y - k * 12, { size: 9 }));
    text(it.hsn ?? "-", cols.hsn, y, { size: 9, color: MUTED });
    text(`${Number(it.qty).toLocaleString("en-IN")} ${it.unit}`, cols.qty, y, { size: 9, right: true });
    text(Number(it.unit_price).toLocaleString("en-IN", { minimumFractionDigits: 2 }), cols.rate, y, { size: 9, right: true });
    text(`${Number(it.gst_rate)}%`, cols.gst + 20, y, { size: 9, right: true });
    text(Number(it.taxable_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 }), cols.amt - 4, y, { size: 9, f: bold, right: true });
    y -= rowH;
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.6, color: LINE });
  });

  // Totals
  y -= 10;
  const tx = W - M - 200;
  const row = (k: string, v: string, b2 = false) => {
    text(k, tx, y, { size: 9.5, color: b2 ? INK : MUTED, f: b2 ? bold : font });
    text(v, W - M - 4, y, { size: 9.5, f: b2 ? bold : font, right: true });
    y -= 15;
  };
  const ty = y;
  row("Taxable value", rs(q.taxable_total));
  if (q.is_interstate) row("IGST", rs(q.igst));
  else {
    row("CGST", rs(q.cgst));
    row("SGST", rs(q.sgst));
  }
  y -= 8;
  page.drawRectangle({ x: tx - 8, y: y - 8, width: 208, height: 24, color: INK });
  text("TOTAL", tx, y, { size: 11, f: bold, color: rgb(1, 1, 1) });
  text(rs(q.total), W - M - 4, y, { size: 11, f: bold, color: rgb(1, 1, 1), right: true });

  // GST summary on left
  let ly = ty;
  text("GST SUMMARY", M, ly, { size: 8, f: bold, color: MUTED });
  ly -= 14;
  for (const br of taxBreakup(items.map((i) => ({ qty: Number(i.qty), unit_price: Number(i.unit_price), discount_pct: Number(i.discount_pct), gst_rate: Number(i.gst_rate) })))) {
    text(`${br.rate}% on ${rs(br.taxable)}: ${q.is_interstate ? `IGST ${rs(br.tax)}` : `CGST ${rs(br.tax / 2)} + SGST ${rs(br.tax / 2)}`}`, M, ly, { size: 8.5, color: MUTED });
    ly -= 12;
  }
  y = Math.min(y - 30, ly - 10);
  text("Amount in words:", M, y, { size: 9, f: bold });
  y -= 13;
  for (const l of wrap(amountInWords(Number(q.total)), font, 9, W - 2 * M)) {
    text(l, M, y, { size: 9 });
    y -= 12;
  }
  y -= 8;
  for (const [label, body] of [["Note", q.notes], ["Terms", b.quote_terms]] as const) {
    if (!body) continue;
    text(label, M, y, { size: 9, f: bold });
    y -= 13;
    for (const l of wrap(body, font, 9, W - 2 * M)) {
      text(l, M, y, { size: 9, color: MUTED });
      y -= 12;
    }
    y -= 6;
  }
  text(`For ${b.name}`, W - M, 70, { size: 10, f: bold, right: true });
  text("Authorised signatory", W - M, 40, { size: 8.5, color: MUTED, right: true });
  if (b.upi_id) text(`UPI: ${b.upi_id}`, M, 40, { size: 8.5, color: MUTED });
  text("Generated with VyaparSaathi", W / 2, 22, { size: 7.5, color: MUTED });

  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${q.number}-${clean(c.name).replace(/[^a-zA-Z0-9]+/g, "-")}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
