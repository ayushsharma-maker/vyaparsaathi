import Link from "next/link";
import { CheckCircle2, Clock, PackageCheck, Truck, XCircle, BadgeCheck, FileText, Send, ThumbsUp } from "lucide-react";
import { Badge, ProductThumb } from "@/components/ui";
import { date, money0 } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Tone } from "@/lib/constants";

const STATUS_ICON: Record<string, typeof Clock> = {
  pending: Clock, confirmed: BadgeCheck, packed: PackageCheck, dispatched: Truck, delivered: CheckCircle2, cancelled: XCircle,
  draft: FileText, sent: Send, approved: ThumbsUp, converted: CheckCircle2, rejected: XCircle,
};

export type CardItem = { category: string; image_url: string | null; name: string };

/** Visual document card inspired by the order-gallery reference: status strip, image collage, number/value, two actions. */
export function DocCard({
  href, status, statusLabel, statusTone, dateLabel, title, subtitle, amount, items, itemCount, footer, extraBadge,
}: {
  href: string; status: string; statusLabel: string; statusTone: Tone; dateLabel: string; title: string; subtitle: string; amount: number;
  items: CardItem[]; itemCount: number; footer: React.ReactNode; extraBadge?: React.ReactNode;
}) {
  const Icon = STATUS_ICON[status] ?? Clock;
  const shown = items.slice(0, 3);
  return (
    <div className="card flex flex-col p-4">
      <Link href={href} className="flex items-center justify-between rounded-2xl bg-subtle px-3.5 py-2.5 ring-1 ring-line">
        <span className="flex items-center gap-2 text-[13px] font-bold"><Icon className={cn("size-4", statusTone === "green" ? "text-mint" : statusTone === "red" ? "text-rose" : statusTone === "amber" ? "text-amber" : statusTone === "orange" ? "text-orange" : statusTone === "violet" ? "text-violet" : statusTone === "blue" ? "text-brand-600" : "text-muted")} /> {statusLabel}</span>
        <span className="text-[12.5px] text-muted">{dateLabel}</span>
      </Link>
      <Link href={href} className="mt-3 block">
        <div className={cn("grid aspect-[4/3] gap-2", shown.length === 1 ? "grid-cols-1" : "grid-cols-2", shown.length === 3 && "grid-rows-2")}>
          {shown.map((it, i) => (
            <ProductThumb key={i} category={it.category} imageUrl={it.image_url} alt={it.name} size="fill" rounded="rounded-xl" className={cn("h-full w-full", shown.length === 3 && i === 2 && "col-start-2 row-span-2 row-start-1", shown.length === 3 && i === 0 && "")} />
          ))}
          {shown.length === 0 && <div className="rounded-xl bg-subtle" />}
        </div>
      </Link>
      <div className="mt-3.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={href} className="block truncate text-[15px] font-bold hover:text-brand-600">{title}</Link>
          <div className="truncate text-[12.5px] text-muted">{subtitle}</div>
        </div>
        <div className="text-right">
          <div className="text-[15px] font-bold tnum">{money0(amount)}</div>
          <div className="text-[12px] text-muted">{itemCount} item{itemCount === 1 ? "" : "s"}</div>
        </div>
      </div>
      {extraBadge && <div className="mt-2 flex flex-wrap gap-1.5">{extraBadge}</div>}
      <div className="mt-4 grid grid-cols-2 gap-2">{footer}</div>
    </div>
  );
}

export function statusDate(d: string | null) {
  return date(d, { day: "numeric", month: "short" });
}

export { Badge };
