# VyaparSaathi

**An AI order desk for building-material distributors in India.**

Customers send orders as WhatsApp messages, voice notes, photos of handwritten lists or PDF purchase orders. VyaparSaathi reads the order, matches every line to your catalogue, checks stock and the customer's agreed rate, applies GST, and prepares a quotation. Nothing goes out until a person approves it.

It sits in front of your accounting software (Tally, BUSY, Zoho Books). It handles order intake and quotations; your books stay where they are.

**Live demo:** https://vyaparsaathi-psi.vercel.app (click "Try the live demo", no sign-up needed)

| | |
|---|---|
| Architecture map | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Evaluation and benchmarks | [docs/EVALUATION.md](docs/EVALUATION.md): 59-line Order Desk benchmark, **0 wrong products auto-approved**, live latency |
| Run the evaluation | `npm run eval` |

---

## What it does

| Area | Features |
|---|---|
| **AI Order Desk** | Paste text, upload a photo or PDF, or dictate by voice. Lines are extracted, matched to the catalogue with a confidence score, and sorted into *verified*, *please check* and *needs fixing*. It warns about short stock, unknown products, missing quantities and unmatched customers, and suggests alternatives. One click turns the reviewed order into a quotation. |
| **Quotations** | GST invoice-style document with CGST + SGST or IGST (decided by the customer's state). Customer-specific rates are applied automatically. Download as PDF, print, or share on WhatsApp. Statuses run draft → sent → approved → converted to order. |
| **Orders** | Gallery and list views, a status stepper (new → confirmed → packed → out for delivery → delivered) and payment recording. **Stock is deducted exactly once, when the order is confirmed, and returned if it is cancelled.** Items are locked once stock is deducted. |
| **Inventory** | Visual catalogue with categories, brands, SKU, HSN, GST rate, selling and purchase price, product photos, the names customers use for each item (used by the AI), low-stock alerts, and a full stock-movement history. |
| **Customers** | Profiles with GSTIN and state, credit limit, opening balance, outstanding dues, order history and special rates per product. |
| **Reports** | Sales trend, collection rate, gross margin, category mix, top products and customers, busiest weekdays, stock value by category, slow movers and AI desk conversion. |
| **Settings** | Business and GST profile, document prefixes, quotation terms, AI mode status and integration status. |

### Trust rules

- **The AI never sets prices, stock or customer data.** It only proposes *which product* and *how many*. Prices come from the catalogue or the customer's special rate, and every total is recalculated on the server (`src/lib/documents.ts`) before saving.
- **Stock changes are enforced in Postgres.** A trigger blocks direct updates to `products.stock`. Stock can only move through `adjust_stock()` or `set_order_status()`, and each change writes a `stock_movements` row.
- **Every business's data is isolated** with row-level security on every table (`is_member(business_id)`).
- **A person approves everything.** Uncertain matches are flagged and nothing is sent automatically.

---

## AI modes

| Mode | When | What it reads |
|---|---|---|
| **Live** | `GEMINI_API_KEY` is set on the server | Text, photos, PDFs and audio, via Google Gemini with a strict JSON schema at temperature 0. |
| **Demo** (labelled everywhere in the UI) | No key set | A built-in, rule-based parser for Hindi/Hinglish/English order text (for example "pachas bag", "sariya", "2x2 tile"). Files are listed but need live AI to be read. |

If the live AI fails on a text message, the app falls back to the demo parser and says so on the review screen.

---

## Tech stack

- **Next.js 15** (App Router, Server Actions), **React 19**, **TypeScript**
- **Tailwind CSS v4**, lucide icons, Recharts
- **Supabase**: Postgres, Auth, Storage, row-level security, PL/pgSQL business functions
- **Google Gemini** (`@google/genai`) for live extraction
- **pdf-lib** for server-side quotation PDFs
- **Vitest** for unit tests (GST maths, parser, matching, review)

```
src/
  app/(auth)/            login, signup, demo login
  app/onboarding/        business + GST profile, optional demo data
  app/(app)/             dashboard, order-desk, orders, quotations, inventory, customers, reports, settings
  app/api/quotations/[id]/pdf   PDF export
  app/api/webhooks/whatsapp     WhatsApp Cloud API webhook (scaffold, inactive)
  lib/ai/                provider interface, Gemini provider, demo parser
  lib/matching.ts        catalogue matching + confidence
  lib/order-review.ts    stock / price / customer checks → verified · check · problem
  lib/pricing.ts         GST line and document maths (CGST/SGST vs IGST)
  lib/documents.ts       server-side recalculation from DB prices
  lib/integrations/      connector interfaces for WhatsApp, Tally, BUSY, Zoho
supabase/migrations/     schema, RLS, functions, demo seed, storage, hardening
tests/                   unit tests
```

---

## Running locally

1. **Install**
   ```bash
   npm install
   ```
2. **Create a Supabase project** and apply the SQL files in `supabase/migrations/` in order (SQL editor, or `supabase db push` with the CLI).
3. **Configure the environment.** Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API)
   - `GEMINI_API_KEY` (optional, enables live AI)
   - `DEMO_EMAIL`, `DEMO_PASSWORD` (optional, the shared account used by the "Try the live demo" button; create it in Supabase Auth and onboard it with demo data)
4. **Run**
   ```bash
   npm run dev
   ```
5. **Test**
   ```bash
   npm test
   ```

In Supabase Auth, set the **Site URL** and **Redirect URLs** to your deployed domain plus `/auth/callback`. If you don't want email confirmation for sign-ups, turn off **Confirm email** under Auth → Providers → Email.

---

## Deploying to Vercel

1. Push this folder to a GitHub repository (private is fine) and import it in Vercel. The framework is detected as Next.js; no build settings need changing.
2. In **Project → Settings → Environment Variables**, add the same variables as `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `GEMINI_API_KEY`, `DEMO_EMAIL`, `DEMO_PASSWORD`). Never commit these values.
3. Optional: in **Settings → Functions**, set the region close to your Supabase project (for example `bom1` for Mumbai).
4. Deploy. Every push to `main` redeploys automatically.
5. In Supabase **Authentication → URL Configuration**, set **Site URL** to `https://<your-domain>` and add `https://<your-domain>/auth/callback` to **Redirect URLs**, so sign-up confirmation links return to the app.

Live deployment of this build: https://vyaparsaathi-psi.vercel.app

---

## Integrations

The interfaces live in `src/lib/integrations/`. **None are active in this build.** The Settings page shows each one as *Not connected*.

| Integration | Purpose | What it needs |
|---|---|---|
| WhatsApp Business (Cloud API) | Messages arrive straight in the Order Desk inbox; quotations go back to the customer | Meta business verification, a phone number, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, and a mapping from phone-number ID to business. The webhook at `/api/webhooks/whatsapp` verifies signatures and returns 503 until it is configured. |
| Tally Prime | Push confirmed orders as sales vouchers | Tally's XML server enabled, plus a small connector on the same network (`TALLY_CONNECTOR_URL`) |
| BUSY | Export confirmed orders as invoices | BUSY API or file import on the accountant's machine |
| Zoho Books | Create invoices when an order is confirmed | A Zoho OAuth client with the Books scope |

Today, quotations can already be shared on WhatsApp through a `wa.me` link, and PDFs can be downloaded for any system.

---

## Security notes

- Secrets are read only on the server. `.env*` files are git-ignored (except `.env.example`).
- Business functions are `SECURITY DEFINER`, use a pinned `search_path`, check membership, and are not executable by the `anon` role.
- Storage: `product-images` is public-read with per-business write paths. `order-documents` is private, with per-business access.
- The shared demo account is public by design. Anyone can change its data and reset it from Settings.
