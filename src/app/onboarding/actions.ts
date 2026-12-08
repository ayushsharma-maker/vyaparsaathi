"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { INDIAN_STATES } from "@/lib/constants";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export async function createBusiness(_: { error?: string } | undefined, form: FormData) {
  const name = String(form.get("name") ?? "").trim();
  const owner = String(form.get("owner") ?? "").trim();
  const gstin = String(form.get("gstin") ?? "").trim().toUpperCase();
  const stateName = String(form.get("state") ?? "");
  const state = INDIAN_STATES.find((s) => s.name === stateName);
  if (!name) return { error: "Please enter your business name." };
  if (!state) return { error: "Please choose your state." };
  if (gstin && !GSTIN_RE.test(gstin)) return { error: "GSTIN looks incorrect. It should be 15 characters, like 08AAACA1234A1Z5." };
  if (gstin && gstin.slice(0, 2) !== state.code) return { error: `GSTIN starts with ${gstin.slice(0, 2)} but ${state.name} is ${state.code}. Please check.` };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_business", {
    p_name: name,
    p_gstin: gstin,
    p_state: state.name,
    p_state_code: state.code,
    p_city: String(form.get("city") ?? "").trim(),
    p_address: String(form.get("address") ?? "").trim(),
    p_phone: String(form.get("phone") ?? "").trim(),
    p_owner_name: owner,
    p_with_demo: form.get("start") === "demo",
  });
  if (error) return { error: error.message };
  redirect("/dashboard");
}
