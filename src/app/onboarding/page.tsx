import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Logo } from "@/components/layout/logo";
import { OnboardingForm } from "./form";

export const metadata = { title: "Set up your business" };

export default async function Page() {
  const s = await getSession();
  if (s.business) redirect("/dashboard");
  return (
    <div className="min-h-dvh px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <Logo />
        <div className="mt-10">
          <span className="eyebrow">Step 1 of 1</span>
          <h1 className="mt-2 text-[30px] font-bold tracking-tight">Tell us about your business</h1>
          <p className="mt-1 text-[15px] text-muted">This appears on your quotations. You can change it later in Settings.</p>
        </div>
        <OnboardingForm defaultName={s.fullName ?? ""} />
      </div>
    </div>
  );
}
