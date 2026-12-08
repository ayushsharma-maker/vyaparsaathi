import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Business } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: member } = await supabase
    .from("business_members")
    .select("role, full_name, business:businesses(*)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  const business = (member?.business as unknown as Business) ?? null;
  return { supabase, user, business, role: member?.role ?? null, fullName: member?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? null };
});

/** For pages inside the app: guarantees a signed-in user with a business. */
export async function requireBusiness() {
  const s = await getSession();
  if (!s.business) redirect("/onboarding");
  return s as typeof s & { business: Business };
}
