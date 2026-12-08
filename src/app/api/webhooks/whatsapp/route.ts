import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * WhatsApp Cloud API webhook (scaffold).
 * Not active: it answers 503 until WHATSAPP_VERIFY_TOKEN and WHATSAPP_APP_SECRET are set.
 * Routing a verified message into a business inbox additionally needs a mapping from the
 * WhatsApp phone-number id to a business and a server-side service key; see README.
 */
export async function GET(req: Request) {
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!token) return NextResponse.json({ error: "WhatsApp integration is not configured." }, { status: 503 });
  const u = new URL(req.url);
  if (u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === token) {
    return new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

export async function POST(req: Request) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return NextResponse.json({ error: "WhatsApp integration is not configured." }, { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get("x-hub-signature-256") ?? "";
  const expected = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }
  // Signature is valid. Message routing is not implemented in this build.
  return NextResponse.json({ received: true, routed: false }, { status: 202 });
}
