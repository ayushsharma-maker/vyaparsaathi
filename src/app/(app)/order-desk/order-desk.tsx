"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  AlertTriangle, ArrowRight, Check, CheckCircle2, CircleHelp, FileText, FileUp, Image as ImageIcon, Loader2, MessageCircle, Mic, MicOff,
  Paperclip, Plus, RefreshCw, Sparkles, Trash2, User, X, XCircle, Zap, Archive, Wand2,
} from "lucide-react";
import { Badge, Button, Card, IconTile, ProductThumb, buttonClass } from "@/components/ui";
import { ProductPicker, type PickerProduct } from "@/components/product-picker";
import { toast } from "@/components/ui/toast";
import { CHANNELS } from "@/lib/constants";
import { computeTotals, isInterstate } from "@/lib/pricing";
import { money, money0, timeAgo } from "@/lib/format";
import { normaliseUnit } from "@/lib/matching";
import type { InboundMessage } from "@/lib/types";
import type { ReviewedDraft, ReviewLine } from "@/lib/order-review";
import { cn } from "@/lib/cn";
import { createInboundMessage, dismissMessage, getFileUrl, processMessage, saveQuotation } from "../actions";

type Product = PickerProduct & { gst_rate: number; hsn: string | null };
type Customer = { id: string; name: string; contact_person: string | null; phone: string | null; city: string | null; state: string | null; state_code: string | null };
type Extraction = ReviewedDraft & { mode: "live" | "demo"; provider: string; transcript?: string | null };

type Line = {
  key: string;
  raw: string | null;
  query: string | null;
  product_id: string | null;
  qty: number | null;
  asked_unit: string | null;
  price: number | null; // null => use resolved price
  aiStatus: ReviewLine["status"] | "manual";
  aiWarnings: string[];
  confidence: number | null;
  alternatives: ReviewLine["alternatives"];
  confirmed: boolean;
};

const channelIcon = { whatsapp: MessageCircle, voice: Mic, document: FileText, image: ImageIcon, text: MessageCircle } as const;

const SAMPLES = [
  { label: "WhatsApp (Hinglish)", channel: "whatsapp", text: "Bhai kal tak bhej dena:\n50 bag ACC cement\n300 kg 8mm Tata sariya\n15 box Somany wall tile\n2 coil polycab 1.5mm wire" },
  { label: "Voice transcript", channel: "voice", text: "Hello ji, Gupta Hardware se Manoj bol raha hoon. Bees box Kajaria 2x2 glossy chahiye, aur das Cera wash basin. Saath mein 30 pair hinges 4 inch bhi." },
];

export function OrderDesk(props: {
  business: { name: string; gstin: string | null; state_code: string; city: string | null; is_demo: boolean };
  ai: { mode: "live" | "demo"; provider: string };
  view: "open" | "done";
  messages: InboundMessage[];
  selectedId: string | null;
  startNew: boolean;
  products: Product[];
  customers: Customer[];
  prices: { customer_id: string; product_id: string; price: number }[];
}) {
  const { messages, selectedId, customers } = props;
  const selected = messages.find((m) => m.id === selectedId) ?? null;
  const showComposer = props.startNew || (!selected && props.view === "open");

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone="violet" dot={false}><Sparkles className="size-3" /> AI Order Desk</Badge>
            {props.ai.mode === "live" ? <Badge tone="green">Live AI · {props.ai.provider}</Badge> : <Badge tone="amber">Demo mode · rule-based reader</Badge>}
          </div>
          <h1 className="text-[26px] font-bold tracking-tight sm:text-[30px]">Turn messages into quotations</h1>
          <p className="mt-1 text-[14px] text-muted">AI reads the order. Your catalogue decides product, price and stock. You approve.</p>
        </div>
        <Link href="/order-desk?new=1" className={buttonClass("primary", "md", "rounded-full")}>
          <Plus className="size-4" /> New order
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Inbox */}
        <Card className="h-fit p-3 lg:sticky lg:top-24">
          <div className="mb-2 flex gap-1 rounded-2xl bg-subtle p-1">
            {(["open", "done"] as const).map((v) => (
              <Link key={v} href={v === "open" ? "/order-desk" : "/order-desk?view=done"} className={cn("flex-1 rounded-xl py-2 text-center text-[13px] font-bold", props.view === v ? "bg-white shadow-sm" : "text-muted")}>
                {v === "open" ? "To review" : "Done"}
              </Link>
            ))}
          </div>
          <div className="max-h-[calc(100dvh-260px)] space-y-1.5 overflow-y-auto">
            {props.view === "open" && (
              <Link href="/order-desk?new=1" className={cn("flex items-center gap-3 rounded-2xl border-2 border-dashed p-3 text-[13.5px] font-semibold", showComposer ? "border-brand-500 bg-brand-50 text-brand-600" : "border-line-strong text-muted hover:bg-subtle")}>
                <span className="grid size-10 place-items-center rounded-xl bg-white"><Plus className="size-5" /></span> Paste or upload an order
              </Link>
            )}
            {messages.map((m) => {
              const I = channelIcon[m.channel];
              const ch = CHANNELS[m.channel];
              const ex = m.extraction as Extraction | null;
              const active = m.id === selected?.id && !showComposer;
              return (
                <Link key={m.id} href={`/order-desk?m=${m.id}${props.view === "done" ? "&view=done" : ""}`} className={cn("block rounded-2xl p-3 transition", active ? "bg-brand-50 ring-2 ring-brand-500" : "hover:bg-subtle")}>
                  <div className="flex items-center gap-3">
                    <IconTile tone={ch.tone} size={40}><I className="size-[18px]" /></IconTile>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[14px] font-bold">{m.sender_name ?? "Unknown"}</span>
                        <span className="shrink-0 text-[11px] text-faint">{timeAgo(m.created_at)}</span>
                      </div>
                      <div className="truncate text-[12px] text-muted">{ch.label}{m.file_name ? ` · ${m.file_name}` : ""}</div>
                    </div>
                  </div>
                  {ex && (
                    <div className="mt-2 flex flex-wrap gap-1.5 pl-[52px]">
                      {ex.summary.verified > 0 && <Badge tone="green">{ex.summary.verified} ok</Badge>}
                      {ex.summary.check > 0 && <Badge tone="amber">{ex.summary.check} check</Badge>}
                      {ex.summary.problem > 0 && <Badge tone="red">{ex.summary.problem} fix</Badge>}
                    </div>
                  )}
                  {!ex && m.status === "new" && <div className="mt-2 pl-[52px]"><Badge tone="blue">Not read yet</Badge></div>}
                  {m.status === "converted" && <div className="mt-2 pl-[52px]"><Badge tone="violet">Quotation made</Badge></div>}
                  {m.status === "dismissed" && <div className="mt-2 pl-[52px]"><Badge tone="slate">Archived</Badge></div>}
                </Link>
              );
            })}
            {messages.length === 0 && props.view === "done" && <p className="p-4 text-center text-[13px] text-muted">Nothing here yet.</p>}
          </div>
        </Card>

        {/* Workspace */}
        <div className="min-w-0">
          {showComposer ? (
            <Composer customers={customers} aiMode={props.ai.mode} />
          ) : selected ? (
            <Review key={selected.id + (selected.extraction ? "x" : "")} msg={selected} {...props} />
          ) : (
            <Card className="card-pad text-center">
              <Image src="/illustrations/ai-desk.svg" alt="" width={220} height={160} className="mx-auto" unoptimized />
              <p className="mt-4 text-[14px] text-muted">Select a message from the list.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================================== Composer */

type SpeechRec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: (e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => void; onend: () => void; onerror: (e: { error: string }) => void };

function Composer({ customers, aiMode }: { customers: Customer[]; aiMode: "live" | "demo" }) {
  const router = useRouter();
  const [channel, setChannel] = useState<"whatsapp" | "voice" | "image" | "document">("whatsapp");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [listening, setListening] = useState(false);
  const [pending, start] = useTransition();
  const recRef = useRef<SpeechRec | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) {
      toast("Voice typing is not supported in this browser. Try Chrome, or paste the transcript.", "error");
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let t = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript + " ";
      if (t) setText((s) => (s ? s + " " : "") + t.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = (e) => {
      setListening(false);
      if (e.error !== "aborted") toast(`Microphone: ${e.error}`, "error");
    };
    recRef.current = rec;
    setChannel("voice");
    setListening(true);
    rec.start();
  };

  const submit = () => {
    const fd = new FormData();
    fd.set("channel", channel);
    fd.set("text", text);
    if (file) fd.set("file", file);
    if (customerId) fd.set("customer_id", customerId);
    if (senderName) fd.set("sender_name", senderName);
    if (senderPhone) fd.set("sender_phone", senderPhone);
    if (!senderName && customerId) fd.set("sender_name", customers.find((c) => c.id === customerId)?.name ?? "");
    start(async () => {
      const r = await createInboundMessage(fd);
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Done");
      router.push(`/order-desk?m=${r.data!.id}`);
    });
  };

  const chans = [
    { k: "whatsapp" as const, label: "WhatsApp / text", icon: MessageCircle, tone: "green" as const },
    { k: "voice" as const, label: "Voice note", icon: Mic, tone: "violet" as const },
    { k: "image" as const, label: "Photo of list", icon: ImageIcon, tone: "orange" as const },
    { k: "document" as const, label: "PDF / PO", icon: FileUp, tone: "blue" as const },
  ];
  const needsFile = channel === "image" || channel === "document";

  return (
    <Card className="card-pad">
      <div className="flex items-start gap-4">
        <Image src="/illustrations/ai-desk.svg" alt="" width={120} height={88} className="hidden sm:block" unoptimized />
        <div>
          <h2 className="text-[20px] font-bold tracking-tight">New order</h2>
          <p className="mt-1 text-[14px] text-muted">Paste a WhatsApp message, speak, or upload a photo or PDF. We’ll match every line to your catalogue.</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {chans.map((c) => (
          <button
            key={c.k}
            type="button"
            onClick={() => {
              setChannel(c.k);
              if (c.k === "image" || c.k === "document") fileRef.current?.click();
            }}
            className={cn("flex flex-col items-start gap-2 rounded-2xl p-3.5 text-left ring-1 transition", channel === c.k ? "bg-brand-50 ring-2 ring-brand-500" : "bg-white ring-line-strong hover:bg-subtle")}
          >
            <IconTile tone={c.tone} size={36}><c.icon className="size-[17px]" /></IconTile>
            <span className="text-[13px] font-bold">{c.label}</span>
          </button>
        ))}
      </div>

      {aiMode === "demo" && (
        <div className="mt-4 flex gap-3 rounded-2xl bg-amber-soft p-3.5 text-[13px] text-ink-2">
          <Zap className="mt-0.5 size-4 shrink-0 text-amber" />
          <span>
            <b>Demo mode:</b> orders are read by a built-in rule-based reader that understands typed English and Hinglish. Photos, PDFs and audio files are saved, but reading them needs a live AI key — type what the file says in the message box.
          </span>
        </div>
      )}

      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="label mb-0">{channel === "voice" ? "Voice transcript" : "Order message"}</span>
          <button type="button" onClick={toggleMic} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-bold", listening ? "animate-pulse bg-rose text-white" : "bg-violet-soft text-violet")}>
            {listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />} {listening ? "Stop listening" : "Speak the order"}
          </button>
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} className="field font-medium" placeholder={"e.g.\n100 bag UltraTech OPC 53\n600 kg 12mm JSW sariya\n10 tin Dr Fixit"} />
        <div className="mt-2 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s.label} type="button" onClick={() => { setText(s.text); setChannel(s.channel as "whatsapp" | "voice"); }} className="flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-[12px] font-semibold text-ink-2 ring-1 ring-line hover:bg-white">
              <Wand2 className="size-3.5 text-violet" /> Try: {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <input ref={fileRef} type="file" className="hidden" accept="image/*,application/pdf,audio/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {file ? (
          <div className="flex items-center gap-3 rounded-2xl bg-subtle p-3 ring-1 ring-line">
            <Paperclip className="size-4 text-muted" />
            <span className="flex-1 truncate text-[13px] font-semibold">{file.name}</span>
            <span className="text-[12px] text-muted">{(file.size / 1024).toFixed(0)} KB</span>
            <button onClick={() => setFile(null)} className="text-muted hover:text-rose" aria-label="Remove file"><X className="size-4" /></button>
          </div>
        ) : (
          <button type="button" onClick={() => fileRef.current?.click()} className={cn("flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-[13px] font-semibold", needsFile ? "border-brand-500 text-brand-600" : "border-line-strong text-muted hover:bg-subtle")}>
            <Paperclip className="size-4" /> Attach photo, PDF or voice file (optional)
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <label>
          <span className="label">Customer (optional)</span>
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="field">
            <option value="">Detect automatically</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>
          <span className="label">Sender name</span>
          <input value={senderName} onChange={(e) => setSenderName(e.target.value)} className="field" placeholder="Rakesh Sharma" />
        </label>
        <label>
          <span className="label">Sender phone</span>
          <input value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} className="field" placeholder="+91 98290 11223" inputMode="tel" />
        </label>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12.5px] text-muted">AI only reads products and quantities. Prices and stock always come from your own catalogue.</p>
        <Button size="lg" onClick={submit} disabled={pending || (!text.trim() && !file)}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {pending ? "Reading order…" : "Read order with AI"}
        </Button>
      </div>
    </Card>
  );
}

/* =========================================================================================== Review */

function toLines(ex: Extraction | null): Line[] {
  if (!ex) return [];
  return ex.lines.map((l) => ({
    key: l.key,
    raw: l.raw,
    query: l.query,
    product_id: l.product_id,
    qty: l.quantity,
    asked_unit: l.asked_unit,
    price: null,
    aiStatus: l.status,
    aiWarnings: l.warnings,
    confidence: l.confidence,
    alternatives: l.alternatives,
    confirmed: false,
  }));
}

function Review({ msg, products, customers, prices, business, view }: { msg: InboundMessage } & Parameters<typeof OrderDesk>[0]) {
  const router = useRouter();
  const ex = msg.extraction as Extraction | null;
  const [lines, setLines] = useState<Line[]>(() => toLines(ex));
  const [customerId, setCustomerId] = useState<string>(ex?.customer.id ?? msg.customer_id ?? "");
  const [notes, setNotes] = useState(ex?.delivery_note ? `Delivery: ${ex.delivery_note}` : "");
  const [pending, start] = useTransition();
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const autoRan = useRef(false);

  useEffect(() => {
    if (!ex && msg.status === "new" && !autoRan.current) {
      autoRan.current = true;
      start(async () => {
        const r = await processMessage(msg.id);
        if (!r.ok) toast(r.error, "error");
        router.refresh();
      });
    }
  }, [ex, msg.id, msg.status, router]);

  useEffect(() => {
    if (msg.file_path) getFileUrl(msg.file_path).then((r) => r.ok && setFileUrl(r.data!.url));
  }, [msg.file_path]);

  const pmap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const cprice = useMemo(() => new Map(prices.filter((p) => p.customer_id === customerId).map((p) => [p.product_id, p.price])), [prices, customerId]);
  const customer = customers.find((c) => c.id === customerId) ?? null;
  const inter = isInterstate(business.state_code, customer?.state_code);

  const evaluated = lines.map((l) => {
    const p = l.product_id ? pmap.get(l.product_id) : undefined;
    const resolved = p ? (cprice.get(p.id) ?? p.price) : null;
    const unitPrice = l.price ?? resolved;
    const warnings: string[] = [];
    let status: "verified" | "check" | "problem" = "verified";
    if (!p) {
      warnings.push(l.query ? `“${l.query}” is not in your catalogue. Pick a product or remove the line.` : "Pick a product.");
      status = "problem";
    } else if (!l.confirmed && l.aiStatus === "check") {
      // Match doubts from the server review: low confidence, or customer words this product lacks (e.g. "white").
      const doubt = l.aiWarnings.find((w) => w.startsWith("Customer asked for"));
      if (doubt) {
        warnings.push(doubt);
        status = "check";
      } else if (l.aiWarnings.some((w) => w.startsWith("Not fully sure"))) {
        warnings.push("AI is not fully sure about this match. Please confirm.");
        status = "check";
      }
    }
    if (!l.qty || l.qty <= 0) {
      warnings.push("Quantity is not clear.");
      status = "problem";
    }
    if (p && l.asked_unit && normaliseUnit(l.asked_unit) !== p.unit && !l.confirmed) {
      warnings.push(`Customer said “${l.asked_unit}”, you sell per ${p.unit}.`);
      if (status === "verified") status = "check";
    }
    if (p && l.qty && l.qty > p.stock) {
      warnings.push(p.stock <= 0 ? "Out of stock." : `Only ${p.stock} ${p.unit} in stock.`);
      if (status === "verified") status = "check";
    }
    return { line: l, product: p, unitPrice, priceSource: l.price != null ? "edited" : p && cprice.has(p.id) ? "customer" : "catalogue", warnings, status };
  });

  const valid = evaluated.filter((e) => e.product && e.line.qty && e.line.qty > 0 && e.unitPrice != null);
  const totals = computeTotals(valid.map((e) => ({ qty: e.line.qty!, unit_price: e.unitPrice!, gst_rate: e.product!.gst_rate })), inter);
  const counts = { verified: evaluated.filter((e) => e.status === "verified").length, check: evaluated.filter((e) => e.status === "check").length, problem: evaluated.filter((e) => e.status === "problem").length };
  const canCreate = !!customerId && evaluated.length > 0 && counts.problem === 0 && msg.status !== "converted";

  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const create = () => {
    start(async () => {
      const r = await saveQuotation({
        customerId,
        notes: notes || null,
        messageId: msg.id,
        lines: evaluated.map((e) => ({ product_id: e.product!.id, qty: e.line.qty!, unit_price: e.line.price })),
      });
      if (!r.ok) return toast(r.error, "error");
      toast("Quotation created. Check it and send to the customer.");
      router.push(`/quotations/${r.data!.id}`);
    });
  };

  const ch = CHANNELS[msg.channel];
  const I = channelIcon[msg.channel];

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        {/* Original message */}
        <Card className="card-pad">
          <div className="flex flex-wrap items-center gap-3">
            <IconTile tone={ch.tone} size={44}><I className="size-5" /></IconTile>
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-bold">{msg.sender_name ?? "Unknown sender"}</div>
              <div className="text-[12.5px] text-muted">{ch.label} · {msg.sender_phone ?? "no phone"} · {timeAgo(msg.created_at)}</div>
            </div>
            {msg.is_sample && <Badge tone="amber">Sample message</Badge>}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className={cn("relative rounded-2xl rounded-tl-md p-4 text-[14px] leading-relaxed whitespace-pre-wrap", msg.channel === "whatsapp" ? "bg-[#e7fbe9]" : msg.channel === "voice" ? "bg-violet-soft" : "bg-subtle ring-1 ring-line")}>
              {msg.channel === "voice" && <div className="mb-2 flex items-center gap-2 text-[11px] font-bold tracking-wide text-violet uppercase"><Mic className="size-3.5" /> Transcript</div>}
              {msg.raw_text || ex?.transcript || <span className="text-muted italic">No text — file only.</span>}
            </div>
            {msg.file_name && (
              <a href={fileUrl ?? undefined} target="_blank" rel="noreferrer" className={cn("flex w-full items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line md:w-56", fileUrl ? "hover:bg-subtle" : "pointer-events-none")}>
                <IconTile tone={msg.channel === "image" ? "orange" : "blue"} size={40}>{msg.channel === "image" ? <ImageIcon className="size-[18px]" /> : <FileText className="size-[18px]" />}</IconTile>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">{msg.file_name}</span>
                  <span className="block text-[11.5px] text-muted">{fileUrl ? "Open file" : msg.file_path ? "Loading…" : "Sample (no file stored)"}</span>
                </span>
              </a>
            )}
          </div>
        </Card>

        {/* AI result */}
        <Card className="card-pad">
          {!ex ? (
            <div className="flex items-center gap-3 py-8 text-[14px] text-muted">
              <Loader2 className="size-5 animate-spin text-brand-500" /> Reading the order and matching your catalogue…
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-tight"><Sparkles className="size-5 text-violet" /> What the customer wants</h2>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Read by {ex.provider}. {ex.mode === "demo" ? "Demo mode." : ""} Prices and stock checked against your catalogue.
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="secondary" size="sm" disabled={pending} onClick={() => start(async () => { const r = await processMessage(msg.id); if (!r.ok) toast(r.error, "error"); else { toast("Read again"); router.refresh(); } })}>
                    <RefreshCw className={cn("size-3.5", pending && "animate-spin")} /> Read again
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { n: counts.verified, label: "Verified", tone: "bg-mint-soft text-mint", icon: CheckCircle2 },
                  { n: counts.check, label: "Please check", tone: "bg-amber-soft text-amber", icon: CircleHelp },
                  { n: counts.problem, label: "Needs fixing", tone: "bg-rose-soft text-rose", icon: XCircle },
                ].map((s) => (
                  <div key={s.label} className={cn("flex items-center gap-2.5 rounded-2xl p-3", s.tone)}>
                    <s.icon className="size-5" />
                    <div>
                      <div className="text-[20px] leading-none font-bold">{s.n}</div>
                      <div className="mt-0.5 text-[11.5px] font-semibold">{s.label}</div>
                    </div>
                  </div>
                ))}
              </div>

              {ex.notes.length > 0 && (
                <div className="mt-4 space-y-2">
                  {ex.notes.map((n, i) => (
                    <div key={i} className="flex gap-2.5 rounded-xl bg-amber-soft p-3 text-[13px] text-ink-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" />{n}</div>
                  ))}
                </div>
              )}

              {/* Customer */}
              <div className="mt-5 rounded-2xl bg-subtle p-4 ring-1 ring-line">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <IconTile tone={customerId ? "green" : "amber"} size={40}><User className="size-[18px]" /></IconTile>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-semibold text-muted">
                      Customer {ex.customer.confidence === "matched" && customerId === ex.customer.id ? "· matched by phone/contact" : ex.customer.confidence === "check" ? "· please confirm" : !customerId ? "· not found, please choose" : ""}
                    </div>
                    <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="mt-1 w-full bg-transparent text-[15px] font-bold outline-none">
                      <option value="">Choose customer…</option>
                      {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.city ? ` · ${c.city}` : ""}</option>)}
                    </select>
                  </div>
                  {customer && <Badge tone={inter ? "violet" : "teal"}>{inter ? "Inter-state · IGST" : "Same state · CGST + SGST"}</Badge>}
                  <Link href="/customers?new=1" className="text-[12.5px] font-bold text-brand-600 hover:underline">+ New customer</Link>
                </div>
              </div>

              {/* Lines */}
              <div className="mt-5 space-y-3">
                {evaluated.map(({ line, product, unitPrice, priceSource, warnings, status }) => (
                  <div key={line.key} className={cn("rounded-2xl p-3.5 ring-1 sm:p-4", status === "verified" ? "ring-[#c9efd7]" : status === "check" ? "bg-[#fffdf5] ring-[#fbe3a9]" : "bg-[#fffafa] ring-[#f8c9cc]")}>
                    <div className="flex gap-3.5">
                      {product ? (
                        <ProductThumb category={product.category} imageUrl={product.image_url} alt={product.name} size={64} />
                      ) : (
                        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-rose-soft text-rose"><CircleHelp className="size-7" /></div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            {line.raw && <div className="mb-1.5 truncate text-[12px] text-muted">Customer wrote: <span className="font-semibold text-ink-2">“{line.raw}”</span></div>}
                            <ProductPicker products={products} value={line.product_id} onChange={(id) => update(line.key, { product_id: id, confirmed: true, price: null })} placeholder="Choose matching product" />
                          </div>
                          <span title={status} className="mt-6 shrink-0">
                            {status === "verified" ? <CheckCircle2 className="size-6 text-mint" /> : status === "check" ? <CircleHelp className="size-6 text-amber" /> : <XCircle className="size-6 text-rose" />}
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[110px_130px_1fr_auto] sm:items-end">
                          <label>
                            <span className="text-[11px] font-semibold text-muted">Quantity</span>
                            <div className="flex items-center rounded-xl bg-white ring-1 ring-line-strong">
                              <input type="number" min={0} value={line.qty ?? ""} onChange={(e) => update(line.key, { qty: e.target.value === "" ? null : Number(e.target.value) })} className="h-9 w-full rounded-xl bg-transparent px-2.5 text-[14px] font-bold outline-none tnum" />
                              <span className="pr-2.5 text-[12px] text-muted">{product?.unit ?? line.asked_unit ?? ""}</span>
                            </div>
                          </label>
                          <label>
                            <span className="text-[11px] font-semibold text-muted">Rate (₹/{product?.unit ?? "unit"})</span>
                            <input type="number" min={0} step="0.01" disabled={!product} value={unitPrice ?? ""} onChange={(e) => update(line.key, { price: e.target.value === "" ? null : Number(e.target.value) })} className="h-9 w-full rounded-xl bg-white px-2.5 text-[14px] font-bold ring-1 ring-line-strong outline-none tnum disabled:bg-subtle" />
                          </label>
                          <div className="col-span-2 flex flex-wrap items-center gap-1.5 sm:col-span-1">
                            {product && (
                              <>
                                <Badge tone={priceSource === "customer" ? "violet" : priceSource === "edited" ? "orange" : "slate"} dot={false}>
                                  {priceSource === "customer" ? "Customer rate" : priceSource === "edited" ? "Rate edited" : "List rate"}
                                </Badge>
                                <Badge tone={product.stock >= (line.qty ?? 0) ? "green" : "red"}>{product.stock} {product.unit} in stock</Badge>
                                <Badge tone="slate" dot={false}>GST {product.gst_rate}%</Badge>
                              </>
                            )}
                          </div>
                          <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
                            <span className="text-[15px] font-bold tnum">{product && line.qty && unitPrice != null ? money(line.qty * unitPrice) : "—"}</span>
                            <button onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-rose-soft hover:text-rose" aria-label="Remove line"><Trash2 className="size-4" /></button>
                          </div>
                        </div>

                        {warnings.length > 0 && (
                          <div className="mt-3 space-y-1">
                            {warnings.map((w) => (
                              <div key={w} className={cn("flex items-center gap-1.5 text-[12.5px] font-medium", status === "problem" ? "text-rose" : "text-amber")}><AlertTriangle className="size-3.5 shrink-0" /> {w}</div>
                            ))}
                          </div>
                        )}
                        {status === "check" && line.product_id && !line.confirmed && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <button onClick={() => update(line.key, { confirmed: true })} className="flex items-center gap-1 rounded-full bg-mint px-3 py-1 text-[12px] font-bold text-white"><Check className="size-3.5" /> Looks right</button>
                            {line.alternatives.slice(0, 3).map((a) => (
                              <button key={a.product_id} onClick={() => update(line.key, { product_id: a.product_id, confirmed: true, price: null })} className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold ring-1 ring-line-strong hover:ring-brand-500">
                                {pmap.get(a.product_id)?.name ?? a.name}
                              </button>
                            ))}
                          </div>
                        )}
                        {!product && line.alternatives.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-[12px] text-muted">Closest:</span>
                            {line.alternatives.slice(0, 3).map((a) => (
                              <button key={a.product_id} onClick={() => update(line.key, { product_id: a.product_id, confirmed: true })} className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold ring-1 ring-line-strong hover:ring-brand-500">{a.name}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => setLines((ls) => [...ls, { key: `m${Date.now()}`, raw: null, query: null, product_id: null, qty: 1, asked_unit: null, price: null, aiStatus: "manual", aiWarnings: [], confidence: null, alternatives: [], confirmed: true }])}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong p-3 text-[13px] font-semibold text-muted hover:bg-subtle"
                >
                  <Plus className="size-4" /> Add another product
                </button>
              </div>

              <label className="mt-5 block">
                <span className="label">Note on quotation</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="field" placeholder="Delivery details, payment terms…" />
              </label>
            </>
          )}
        </Card>
      </div>

      {/* Quotation preview */}
      <div className="2xl:sticky 2xl:top-24 2xl:h-fit">
        <Card className="overflow-hidden">
          <div className="bg-[linear-gradient(135deg,#0f172a,#334155)] p-5 text-white">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-white/60">Quotation preview</span>
              <FileText className="size-5 text-white/60" />
            </div>
            <div className="mt-3 text-[13px] text-white/70">{business.name}</div>
            <div className="text-[18px] font-bold">{customer?.name ?? "Choose a customer"}</div>
            <div className="text-[12px] text-white/60">{customer?.city ?? ""}{customer?.state ? `, ${customer.state}` : ""}</div>
          </div>
          <div className="p-5">
            <div className="space-y-3">
              {evaluated.filter((e) => e.product).map((e) => (
                <div key={e.line.key} className="flex items-center gap-3">
                  <ProductThumb category={e.product!.category} imageUrl={e.product!.image_url} alt="" size={38} rounded="rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">{e.product!.name}</div>
                    <div className="text-[11.5px] text-muted tnum">{e.line.qty ?? 0} × {money(e.unitPrice)}</div>
                  </div>
                  <div className="text-[13px] font-bold tnum">{money0((e.line.qty ?? 0) * (e.unitPrice ?? 0))}</div>
                </div>
              ))}
              {evaluated.filter((e) => e.product).length === 0 && <p className="py-4 text-center text-[13px] text-muted">Matched items will appear here.</p>}
            </div>
            <div className="mt-5 space-y-1.5 border-t border-dashed border-line-strong pt-4 text-[13px]">
              <Row k="Taxable value" v={money(totals.taxable_total)} />
              {inter ? <Row k="IGST" v={money(totals.igst)} /> : (<><Row k="CGST" v={money(totals.cgst)} /><Row k="SGST" v={money(totals.sgst)} /></>)}
              <div className="flex items-center justify-between pt-2 text-[18px] font-bold"><span>Total</span><span className="tnum">{money(totals.total)}</span></div>
            </div>
            {counts.problem > 0 && <p className="mt-4 rounded-xl bg-rose-soft p-3 text-[12.5px] font-medium text-rose">Fix {counts.problem} item{counts.problem > 1 ? "s" : ""} marked red before creating the quotation.</p>}
            {!customerId && ex && <p className="mt-4 rounded-xl bg-amber-soft p-3 text-[12.5px] font-medium text-amber">Choose the customer to apply their rates.</p>}
            {msg.status === "converted" && msg.quotation_id ? (
              <Link href={`/quotations/${msg.quotation_id}`} className={buttonClass("dark", "lg", "mt-5 w-full")}>Open quotation <ArrowRight className="size-4" /></Link>
            ) : (
              <Button size="lg" className="mt-5 w-full" disabled={!canCreate || pending} onClick={create}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-5" />} Review &amp; Create Quotation
              </Button>
            )}
            <p className="mt-2.5 text-center text-[11.5px] text-muted">Totals are checked again on the server. Nothing is sent to the customer yet.</p>
            {view === "open" && msg.status !== "converted" && (
              <button disabled={pending} onClick={() => start(async () => { const r = await dismissMessage(msg.id); if (!r.ok) return toast(r.error, "error"); toast(r.message!); router.push("/order-desk"); })} className="mx-auto mt-3 flex items-center gap-1.5 text-[12.5px] font-semibold text-muted hover:text-rose">
                <Archive className="size-3.5" /> Not an order — archive
              </button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between text-muted">
      <span>{k}</span>
      <span className="font-semibold text-ink tnum">{v}</span>
    </div>
  );
}
