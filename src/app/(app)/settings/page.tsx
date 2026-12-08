import { BookOpen, Building2, CheckCircle2, CircleDashed, FileSpreadsheet, KeyRound, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { requireBusiness } from "@/lib/session";
import { aiStatus } from "@/lib/ai";
import { Badge, Card, CardHeader, IconTile, PageHeader } from "@/components/ui";
import { BusinessForm, ResetDemoButton } from "./settings-forms";

export const metadata = { title: "Settings" };

const INTEGRATIONS = [
  { name: "WhatsApp Business", icon: MessageCircle, tone: "green" as const, body: "Receive customer orders directly into the AI Order Desk inbox and send quotations back.", needs: "Meta WhatsApp Cloud API account, verified business number and a webhook pointing at /api/webhooks/whatsapp." },
  { name: "Tally Prime", icon: FileSpreadsheet, tone: "blue" as const, body: "Push confirmed orders as sales vouchers and pull ledger balances.", needs: "Tally running with the XML/ODBC server enabled and a local connector on the same network." },
  { name: "BUSY Accounting", icon: BookOpen, tone: "violet" as const, body: "Export confirmed orders as sales invoices for BUSY.", needs: "BUSY API access or file-based import on the accountant's machine." },
  { name: "Zoho Books", icon: Building2, tone: "orange" as const, body: "Create invoices in Zoho Books when an order is confirmed.", needs: "Zoho OAuth client for your organisation (Books API scope)." },
];

export default async function Page() {
  const { business, user } = await requireBusiness();
  const ai = aiStatus();
  const live = ai.mode === "live";

  return (
    <div>
      <PageHeader title="Settings" subtitle="Business profile, GST details, AI and integrations." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Business profile" subtitle="Printed on quotations and used to calculate GST." />
          <BusinessForm business={business} />
        </Card>

        <div className="space-y-6">
          <Card id="ai" className={live ? "bg-mint-soft ring-[#c9efd7]" : "bg-amber-soft ring-[#fbe3a9]"}>
            <div className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <IconTile tone={live ? "green" : "amber"} size={44}><Sparkles className="size-5" /></IconTile>
                <div>
                  <div className="text-[16px] font-bold">AI Order Desk</div>
                  <div className="text-[13px] text-ink-2/80">{live ? `Live · ${ai.provider}` : "Demo mode · offline parser"}</div>
                </div>
                <Badge tone={live ? "green" : "amber"} className="ml-auto">{live ? "Live" : "Demo"}</Badge>
              </div>
              <p className="mt-4 text-[13.5px] leading-relaxed text-ink-2">
                {live
                  ? "Orders are read by Google Gemini. It only extracts product names, quantities and the customer. Prices, stock and GST always come from your catalogue and are recalculated on the server."
                  : "No AI key is configured, so orders are read by a built-in rule-based parser that understands common Hindi and English order messages. It works for typed text and the sample messages. Photos, PDFs and voice files need the live AI."}
              </p>
              {!live && (
                <div className="mt-4 flex gap-2.5 rounded-2xl bg-white/70 p-3.5 text-[13px]">
                  <KeyRound className="mt-0.5 size-4 shrink-0 text-amber" />
                  <span>To switch on live AI, the app owner adds a <code className="rounded bg-subtle px-1 font-semibold">GEMINI_API_KEY</code> environment variable on the server and redeploys. The key is never sent to the browser.</span>
                </div>
              )}
              <ul className="mt-4 space-y-1.5 text-[13px] text-ink-2">
                {["Never invents prices, stock or customers", "Uncertain matches are flagged for you to check", "Nothing becomes a quotation without your approval"].map((t) => (
                  <li key={t} className="flex items-center gap-2"><ShieldCheck className="size-4 text-mint" />{t}</li>
                ))}
              </ul>
            </div>
          </Card>

          <Card>
            <CardHeader title="Account" />
            <div className="space-y-3 px-5 pb-5 text-[13.5px] sm:px-6 sm:pb-6">
              <div className="flex justify-between"><span className="text-muted">Signed in as</span><span className="font-semibold">{user.email}</span></div>
              <div className="flex justify-between"><span className="text-muted">Business type</span><span className="font-semibold">{business.is_demo ? "Demo business" : "Live business"}</span></div>
              {business.is_demo && (
                <div className="border-t border-line pt-4">
                  <p className="mb-3 text-muted">This is a demo business with sample data. Reset it any time to start the walkthrough again.</p>
                  <ResetDemoButton />
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader title="Integrations" subtitle="Planned connections. None of these are active yet; they need accounts and approvals on your side." />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2 sm:px-6 sm:pb-6 xl:grid-cols-4">
          {INTEGRATIONS.map((i) => (
            <div key={i.name} className="flex flex-col rounded-2xl p-4 ring-1 ring-line">
              <div className="flex items-center gap-3">
                <IconTile tone={i.tone} size={40}><i.icon className="size-[18px]" /></IconTile>
                <span className="text-[14.5px] font-bold">{i.name}</span>
              </div>
              <p className="mt-3 text-[13px] text-ink-2">{i.body}</p>
              <p className="mt-2 text-[12px] text-muted"><b>Needs:</b> {i.needs}</p>
              <div className="mt-auto flex items-center gap-1.5 pt-4 text-[12.5px] font-semibold text-muted"><CircleDashed className="size-4" /> Not connected</div>
            </div>
          ))}
        </div>
        <div className="mx-5 mb-5 flex gap-2.5 rounded-2xl bg-subtle p-4 text-[13px] text-ink-2 sm:mx-6 sm:mb-6">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-500" />
          VyaparSaathi works alongside your accounting software. It handles order intake and quotations; your accountant keeps using Tally, BUSY or Zoho for books and returns.
        </div>
      </Card>
    </div>
  );
}
