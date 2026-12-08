"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";

type T = { id: number; kind: "success" | "error"; text: string };
let push: (t: Omit<T, "id">) => void = () => {};

export function toast(text: string, kind: T["kind"] = "success") {
  push({ text, kind });
}

export function Toaster() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    push = (t) => {
      const id = Date.now() + Math.random();
      setItems((s) => [...s, { ...t, id }]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), t.kind === "error" ? 6500 : 3500);
    };
  }, []);
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-[14px] text-white shadow-[var(--shadow-pop)]"
        >
          {t.kind === "success" ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-400" /> : <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-400" />}
          <span className="flex-1">{t.text}</span>
          <button onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} aria-label="Close" className="opacity-60 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
