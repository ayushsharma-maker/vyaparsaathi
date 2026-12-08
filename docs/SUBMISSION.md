# Submission sheet: VyaparSaathi

Copy-paste text for project showcase forms.

## Links

| Field | Value |
|---|---|
| Project name | VyaparSaathi |
| Deployed project | https://vyaparsaathi-psi.vercel.app (click **Try the live demo**, no sign-up needed) |
| GitHub repository | https://github.com/ayushsharma-maker/vyaparsaathi |
| Demo video | *(link to the uploaded `vyaparsaathi-demo.mp4`)* |
| Architecture map | https://github.com/ayushsharma-maker/vyaparsaathi/blob/main/docs/ARCHITECTURE.md |
| Evaluation results | https://github.com/ayushsharma-maker/vyaparsaathi/blob/main/docs/EVALUATION.md |

## One-line description

An AI order desk for Indian building-material distributors that turns WhatsApp, voice, photo and PDF orders into GST-correct quotations, where the AI only reads the order and the business's own catalogue decides every product, price and stock level.

## Short description (about 100 words)

Building-material distributors in India receive most orders as messy WhatsApp messages in Hinglish ("50 bori ultratech, 2000 kg tata sariya 8mm"). Staff retype them into quotations by hand. VyaparSaathi reads the message, matches each line to the distributor's catalogue with a confidence score, applies the customer's special rates, checks stock, and produces a GST quotation (CGST/SGST or IGST) as a PDF. A person approves every quotation; approved quotations become orders, and confirming an order deducts stock exactly once. Built with Next.js 15, Supabase Postgres (row-level security), Google Gemini and Vercel.

## What makes it strong

- **Safe by design.** The AI may only return product words, quantities and units. Prices, products, stock and tax come from the database, and totals are recomputed on the server. On a 59-line labelled benchmark, **0 wrong products were auto-approved**; every ambiguous, unstocked or unknown item (20 of 20) was sent to a person.
- **Built for how Indian traders actually write.** Hinglish, trade slang (`sariya`, `bori`, `peti`, `pauna inch`) and Hindi numbers: 100% quantity and unit accuracy and 100% correct top product on the benchmark.
- **Real business rules in the database.** Exactly-once stock deduction, locked confirmed orders, a full stock-movement log and per-business data isolation are enforced by Postgres functions, triggers and row-level security.
- **Production deployment.** Live on Vercel in Mumbai next to the Supabase database; typical page responses around 200 ms.

## Results summary

| Metric | Result |
|---|---|
| Wrong product auto-approved | 0 of 38 auto-approved lines |
| Risky lines sent to a person | 100% (20/20) |
| Quantity and unit read correctly | 100% (59/59) |
| Correct product ranked first | 100% (39/39) |
| Lines auto-approved with no human step | 97.4% (38/39) |
| Automated tests | 18 passing (`npm test`) |
| Median page response (production) | about 190–215 ms; dashboard 510 ms |

## Tech stack

Next.js 15 (App Router, server actions), React 19, TypeScript, Tailwind CSS v4, Recharts, Supabase (Postgres, Auth, Storage, row-level security), Google Gemini 2.5 Flash, pdf-lib, Vitest, Vercel.

## Honest limits

- The public demo runs in demo mode (no AI key), so it reads typed and pasted orders. Photos, PDFs and voice notes need a Gemini key.
- WhatsApp Business, Tally, BUSY and Zoho Books connectors are designed but not connected.
