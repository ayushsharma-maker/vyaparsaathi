"use client";
import { keepValues } from "@/lib/forms";
import { useActionState, useState } from "react";
import { Loader2, PackageOpen, Sparkles } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { INDIAN_STATES } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { createBusiness } from "./actions";

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState(createBusiness, undefined);
  const [start, setStart] = useState<"fresh" | "demo">("fresh");
  return (
    <form onSubmit={keepValues(action)} className="card card-pad mt-8 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name" className="sm:col-span-2">
          <input name="name" required className="field" placeholder="e.g. Agarwal Building Solutions" />
        </Field>
        <Field label="Your name">
          <input name="owner" className="field" defaultValue={defaultName} />
        </Field>
        <Field label="Phone">
          <input name="phone" className="field" placeholder="+91 98xxx xxxxx" inputMode="tel" />
        </Field>
        <Field label="GSTIN" hint="Optional. Needed for GST quotations.">
          <input name="gstin" className="field uppercase" placeholder="08AAACA1234A1Z5" maxLength={15} />
        </Field>
        <Field label="State" hint="Decides CGST + SGST or IGST">
          <select name="state" className="field" defaultValue="Rajasthan">
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="City">
          <input name="city" className="field" placeholder="Jaipur" />
        </Field>
        <Field label="Address">
          <input name="address" className="field" placeholder="Shop / godown address" />
        </Field>
      </div>

      <div>
        <span className="label">How do you want to start?</span>
        <input type="hidden" name="start" value={start} />
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { k: "fresh" as const, icon: PackageOpen, t: "Start fresh", d: "Empty catalogue. Add your own products and customers." },
            { k: "demo" as const, icon: Sparkles, t: "Explore with sample data", d: "27 building-material products, customers and orders, clearly marked as demo." },
          ].map(({ k, icon: I, t, d }) => (
            <button
              type="button"
              key={k}
              onClick={() => setStart(k)}
              className={cn("rounded-2xl p-4 text-left ring-1 transition", start === k ? "bg-brand-50 ring-2 ring-brand-500" : "bg-white ring-line-strong hover:bg-subtle")}
            >
              <I className={cn("size-6", start === k ? "text-brand-600" : "text-muted")} />
              <div className="mt-3 text-[15px] font-bold">{t}</div>
              <div className="mt-0.5 text-[13px] text-muted">{d}</div>
            </button>
          ))}
        </div>
      </div>

      {state?.error && <p className="rounded-xl bg-rose-soft px-3.5 py-2.5 text-[14px] font-medium text-rose">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Continue to dashboard
      </Button>
    </form>
  );
}
