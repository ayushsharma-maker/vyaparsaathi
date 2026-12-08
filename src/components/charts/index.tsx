"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactINR, money0 } from "@/lib/format";

const AXIS = { fontSize: 12, fill: "#94a3b8" };

function TipBox({ label, rows }: { label?: string; rows: { name: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-[12px] text-white shadow-lg">
      {label && <div className="mb-1 font-semibold text-white/70">{label}</div>}
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2">
          {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
          <span className="text-white/70">{r.name}</span>
          <span className="ml-auto pl-3 font-bold">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function RevenueArea({ data, height = 240 }: { data: { label: string; revenue: number; orders: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f6bf6" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#4f6bf6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#eceef4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} tick={AXIS} tickFormatter={(v) => compactINR(v)} width={60} />
        <Tooltip
          cursor={{ stroke: "#c7d2fe", strokeWidth: 2 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TipBox label={String(label)} rows={[{ name: "Sales", value: money0(payload[0].payload.revenue), color: "#4f6bf6" }, { name: "Orders", value: String(payload[0].payload.orders) }]} />
            ) : null
          }
        />
        <Area type="monotone" dataKey="revenue" stroke="#4f6bf6" strokeWidth={3} fill="url(#rev)" activeDot={{ r: 5, strokeWidth: 3, stroke: "#fff" }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Rounded track bars, like the finance chart in the reference */
export function TrackBars({ data, height = 180, color = "#1f9d8f" }: { data: { label: string; value: number }[]; height?: number; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-between gap-2" style={{ height }}>
      {data.map((d) => (
        <div key={d.label} className="group flex h-full flex-1 flex-col items-center gap-2">
          <div className="relative w-full max-w-[22px] flex-1 overflow-hidden rounded-full bg-subtle ring-1 ring-line">
            <div className="absolute inset-x-0 bottom-0 rounded-full transition-all" style={{ height: `${(d.value / max) * 100}%`, background: `linear-gradient(180deg, ${color}aa, ${color})` }} />
            <span className="pointer-events-none absolute -top-0 left-1/2 hidden -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap text-white group-hover:block">{compactINR(d.value)}</span>
          </div>
          <span className="text-[11px] font-semibold text-faint uppercase">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Donut({ data, height = 200, centerLabel, centerValue }: { data: { name: string; value: number; color: string }[]; height?: number; centerLabel?: string; centerValue?: string }) {
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="96%" paddingAngle={2} cornerRadius={6} stroke="none">
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip content={({ active, payload }) => (active && payload?.length ? <TipBox rows={[{ name: String(payload[0].name), value: money0(Number(payload[0].value)), color: payload[0].payload.color }]} /> : null)} />
        </PieChart>
      </ResponsiveContainer>
      {centerValue && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[20px] font-bold tracking-tight">{centerValue}</div>
            <div className="text-[12px] text-muted">{centerLabel}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export function HBars({ data, height = 260, color = "#4f6bf6", valueFormat = money0 }: { data: { name: string; value: number }[]; height?: number; color?: string; valueFormat?: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barCategoryGap={8}>
        <CartesianGrid horizontal={false} stroke="#eceef4" />
        <XAxis type="number" tickLine={false} axisLine={false} tick={AXIS} tickFormatter={(v) => compactINR(v)} />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fill: "#334155", fontWeight: 600 }} width={150} />
        <Tooltip cursor={{ fill: "#f7f8fb" }} content={({ active, payload }) => (active && payload?.length ? <TipBox label={String(payload[0].payload.name)} rows={[{ name: "Value", value: valueFormat(Number(payload[0].value)) }]} /> : null)} />
        <Bar dataKey="value" fill={color} radius={[0, 8, 8, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Semicircle gauge like "Popularity rate" in the reference */
export function Gauge({ value, color = "#ff7a45", size = 150, track = "#fde7d9" }: { value: number; color?: string; size?: number; track?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const r = 60;
  const c = Math.PI * r;
  const angle = Math.PI * (1 - v / 100);
  const nx = 75 + Math.cos(angle) * 46;
  const ny = 75 - Math.sin(angle) * 46;
  return (
    <svg viewBox="0 0 150 86" width={size} height={(size * 86) / 150}>
      <path d="M15 75 A60 60 0 0 1 135 75" fill="none" stroke={track} strokeWidth="12" strokeLinecap="round" />
      <path d="M15 75 A60 60 0 0 1 135 75" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} />
      <line x1="75" y1="75" x2={nx} y2={ny} stroke="#334155" strokeWidth="3" strokeLinecap="round" />
      <circle cx="75" cy="75" r="6" fill="#fff" stroke="#334155" strokeWidth="3" />
    </svg>
  );
}
