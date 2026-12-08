import "server-only";
import { demoProvider } from "./demo-parser";
import { geminiProvider } from "./gemini";
import type { ExtractInput, ExtractResult, ExtractionProvider } from "./types";

export function getProvider(): ExtractionProvider {
  const key = process.env.GEMINI_API_KEY;
  return key ? geminiProvider(key) : demoProvider;
}

export function aiStatus() {
  const p = getProvider();
  return { mode: p.mode, provider: p.name };
}

/** Runs the configured provider; if the live provider fails on plain text, falls back to the demo parser and says so. */
export async function extractOrder(input: ExtractInput): Promise<ExtractResult> {
  const provider = getProvider();
  try {
    const order = await provider.extract(input);
    return { mode: provider.mode, provider: provider.name, order };
  } catch (e) {
    if (provider.mode === "live" && input.text?.trim()) {
      const order = await demoProvider.extract(input);
      order.notes.unshift(`The AI service did not respond (${(e as Error).message.slice(0, 120)}). Used the offline demo parser instead.`);
      return { mode: "demo", provider: demoProvider.name, order };
    }
    throw e;
  }
}
