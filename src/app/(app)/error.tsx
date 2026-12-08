"use client";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

/** After a new deploy, an open tab can call server actions or chunks that no longer exist. Reload once to pick up the new build. */
const STALE = /Server Action .* was not found|UnrecognizedActionError|ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module/i;

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = STALE.test(`${error.name} ${error.message}`);
  useEffect(() => {
    if (!stale) return;
    const key = "vs-reloaded-for-update";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    window.location.reload();
  }, [stale]);
  useEffect(() => {
    const t = setTimeout(() => sessionStorage.removeItem("vs-reloaded-for-update"), 10000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <h2 className="text-[20px] font-bold tracking-tight">{stale ? "VyaparSaathi was just updated" : "Something went wrong"}</h2>
      <p className="mt-2 text-[14px] text-muted">
        {stale ? "Reloading to get the latest version. Your saved data is safe." : "Nothing was lost. Try again, and if it keeps happening, reload the page."}
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <button onClick={() => (stale ? window.location.reload() : reset())} className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-[14px] font-semibold text-white">
          <RotateCcw className="size-4" /> {stale ? "Reload now" : "Try again"}
        </button>
      </div>
    </div>
  );
}
