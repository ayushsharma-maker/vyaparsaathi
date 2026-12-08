"use client";
import { keepValues } from "@/lib/forms";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Pencil, Trash2, UserPlus } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { INDIAN_STATES } from "@/lib/constants";
import type { Customer } from "@/lib/types";
import { deleteCustomer, saveCustomer } from "../actions";

export function CustomerFormButton({ customer, defaultState, autoOpen }: { customer?: Customer; defaultState: string; autoOpen?: boolean }) {
  const [open, setOpen] = useState(!!autoOpen);
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const close = () => {
    setOpen(false);
    if (sp.get("new")) router.replace(path);
  };
  return (
    <>
      <Button variant={customer ? "secondary" : "primary"} onClick={() => setOpen(true)}>
        {customer ? <Pencil className="size-4" /> : <UserPlus className="size-4" />} {customer ? "Edit" : "Add customer"}
      </Button>
      {open && <CustomerForm customer={customer} defaultState={defaultState} onClose={close} />}
    </>
  );
}

function CustomerForm({ customer, defaultState, onClose }: { customer?: Customer; defaultState: string; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const submit = (fd: FormData) => {
    if (customer) fd.set("id", customer.id);
    start(async () => {
      const r = await saveCustomer(fd);
      if (!r.ok) return toast(r.error, "error");
      toast(r.message ?? "Saved");
      onClose();
      if (!customer) router.push(`/customers/${r.data!.id}`);
      else router.refresh();
    });
  };
  return (
    <Modal open onClose={onClose} title={customer ? "Edit customer" : "Add customer"} subtitle="The state decides whether GST is split as CGST + SGST or charged as IGST." wide>
      <form onSubmit={keepValues(submit)} className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name" className="sm:col-span-2"><input name="name" required defaultValue={customer?.name} className="field" placeholder="Sharma Constructions" /></Field>
        <Field label="Contact person"><input name="contact_person" defaultValue={customer?.contact_person ?? ""} className="field" /></Field>
        <Field label="Phone / WhatsApp"><input name="phone" type="tel" defaultValue={customer?.phone ?? ""} className="field" placeholder="+91 98xxxxxxxx" /></Field>
        <Field label="Email"><input name="email" type="email" defaultValue={customer?.email ?? ""} className="field" /></Field>
        <Field label="GSTIN" hint="Optional, 15 characters"><input name="gstin" defaultValue={customer?.gstin ?? ""} className="field uppercase" maxLength={15} /></Field>
        <Field label="City"><input name="city" defaultValue={customer?.city ?? ""} className="field" /></Field>
        <Field label="State">
          <select name="state" defaultValue={customer?.state ?? defaultState} className="field">{INDIAN_STATES.map((s) => <option key={s.code}>{s.name}</option>)}</select>
        </Field>
        <Field label="Address" className="sm:col-span-2"><textarea name="address" rows={2} defaultValue={customer?.address ?? ""} className="field" /></Field>
        <Field label="Credit limit ₹"><input name="credit_limit" type="number" min={0} defaultValue={customer?.credit_limit ?? 0} className="field" /></Field>
        <Field label="Opening balance ₹" hint="Amount already due before using VyaparSaathi"><input name="opening_balance" type="number" step="0.01" defaultValue={customer?.opening_balance ?? 0} className="field" /></Field>
        <Field label="Notes" className="sm:col-span-2"><input name="notes" defaultValue={customer?.notes ?? ""} className="field" placeholder="Prefers morning delivery, pays by cheque…" /></Field>
        <div className="flex justify-end gap-2 border-t border-line pt-5 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {customer ? "Save changes" : "Add customer"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function DeleteCustomerButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() => {
        if (!confirm("Delete this customer? This cannot be undone.")) return;
        start(async () => {
          const r = await deleteCustomer(id);
          if (!r.ok) return toast(r.error, "error");
          toast(r.message ?? "Deleted");
          router.push("/customers");
        });
      }}
    >
      <Trash2 className="size-4" /> Delete
    </Button>
  );
}
