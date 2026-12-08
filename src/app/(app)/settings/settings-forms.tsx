"use client";
import { keepValues } from "@/lib/forms";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { INDIAN_STATES } from "@/lib/constants";
import type { Business } from "@/lib/types";
import { resetDemoData, updateBusiness } from "../actions";

export function BusinessForm({ business }: { business: Business }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={keepValues((fd) =>
        start(async () => {
          const r = await updateBusiness(fd);
          if (!r.ok) return toast(r.error, "error");
          toast(r.message ?? "Saved");
          router.refresh();
        })
      )}
      className="grid gap-4 px-5 pb-5 sm:grid-cols-2 sm:px-6 sm:pb-6"
    >
      <Field label="Business name"><input name="name" required defaultValue={business.name} className="field" /></Field>
      <Field label="Legal name" hint="As on GST certificate"><input name="legal_name" defaultValue={business.legal_name ?? ""} className="field" /></Field>
      <Field label="GSTIN"><input name="gstin" defaultValue={business.gstin ?? ""} maxLength={15} className="field uppercase" /></Field>
      <Field label="State" hint="Decides CGST + SGST vs IGST">
        <select name="state" defaultValue={business.state} className="field">{INDIAN_STATES.map((s) => <option key={s.code}>{s.name}</option>)}</select>
      </Field>
      <Field label="City"><input name="city" defaultValue={business.city ?? ""} className="field" /></Field>
      <Field label="Phone"><input name="phone" defaultValue={business.phone ?? ""} className="field" /></Field>
      <Field label="Address" className="sm:col-span-2"><textarea name="address" rows={2} defaultValue={business.address ?? ""} className="field" /></Field>
      <Field label="Email"><input name="email" type="email" defaultValue={business.email ?? ""} className="field" /></Field>
      <Field label="UPI ID" hint="Printed on quotations for payment"><input name="upi_id" defaultValue={business.upi_id ?? ""} className="field" placeholder="shop@upi" /></Field>
      <Field label="Quotation number prefix"><input name="quote_prefix" defaultValue={business.quote_prefix} maxLength={6} className="field uppercase" /></Field>
      <Field label="Order number prefix"><input name="order_prefix" defaultValue={business.order_prefix} maxLength={6} className="field uppercase" /></Field>
      <Field label="Terms printed on quotations" className="sm:col-span-2"><textarea name="quote_terms" rows={3} defaultValue={business.quote_terms ?? ""} className="field" /></Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save details</Button>
      </div>
    </form>
  );
}

export function ResetDemoButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() => {
        if (!confirm("Reset the demo business? All products, customers, orders and quotations in this demo will be replaced with the original sample data.")) return;
        start(async () => {
          const r = await resetDemoData();
          if (!r.ok) return toast(r.error, "error");
          toast(r.message ?? "Reset");
          router.push("/dashboard");
        });
      }}
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} Reset demo data
    </Button>
  );
}
