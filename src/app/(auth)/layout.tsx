import Image from "next/image";
import { Logo } from "@/components/layout/logo";
import { MessageCircle, FileCheck2, Boxes } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(140deg,#4f6bf6_0%,#6d5bf0_55%,#8b5cf6_100%)] p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -top-24 -right-24 size-80 rounded-full bg-white/10" />
        <div className="absolute bottom-10 -left-16 size-56 rounded-full bg-white/10" />
        <Logo light />
        <div className="relative mt-auto mb-8 max-w-lg">
          <h2 className="text-[34px] leading-tight font-bold tracking-tight">WhatsApp order aaya? Quotation 2 minute mein ready.</h2>
          <p className="mt-3 text-[16px] text-white/80">
            VyaparSaathi reads orders from WhatsApp, voice notes, photos and PDFs, matches them to your catalogue, checks stock and your customer’s rate, and prepares a GST quotation for you to approve.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              { icon: MessageCircle, t: "Read any order" },
              { icon: Boxes, t: "Match & check stock" },
              { icon: FileCheck2, t: "GST quotation" },
            ].map(({ icon: I, t }) => (
              <div key={t} className="rounded-2xl bg-white/12 p-4 ring-1 ring-white/20 backdrop-blur">
                <I className="size-5" />
                <div className="mt-3 text-[13px] font-semibold">{t}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative rounded-[28px] bg-white/95 p-4 shadow-2xl">
          <Image src="/illustrations/hero.svg" alt="" width={560} height={400} className="h-auto w-full" priority unoptimized />
        </div>
      </aside>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
