# VyaparSaathi architecture

VyaparSaathi is an AI order desk for Indian building-material distributors. Customers send orders the way they already do (WhatsApp text, voice notes, photos of handwritten lists, PDF purchase orders). VyaparSaathi turns each one into a GST-correct quotation that a person approves.

The core design rule: **the AI only reads the order. Products, prices, stock and tax always come from the business's own database, and a person approves before anything is committed.**

---

## 1. System overview

```mermaid
flowchart LR
  subgraph Customer side
    WA[WhatsApp text / voice / photo / PDF]
  end

  subgraph Vercel["Vercel (Next.js 15, region bom1, Mumbai)"]
    UI[Web app<br/>React 19 server components]
    SA[Server actions<br/>validation and business rules]
    AI[Extraction layer<br/>Gemini or rule-based parser]
    MR[Catalogue matcher<br/>deterministic scoring]
    RV[Order review<br/>price, stock, GST checks]
    PDF[PDF route<br/>pdf-lib quotation]
    WH[WhatsApp webhook<br/>HMAC verified, off until configured]
  end

  subgraph Supabase["Supabase (ap-south-1, Mumbai)"]
    AUTH[Auth]
    DB[(Postgres<br/>row-level security)]
    FN[SECURITY DEFINER functions<br/>stock, orders, numbering]
    ST[Storage<br/>product images, order files]
  end

  WA -->|paste or upload today| UI
  WA -.->|webhook when connected| WH
  UI --> SA
  SA --> AI
  AI -->|items: text, qty, unit only| MR
  MR --> RV
  RV -->|reviewed draft| UI
  SA <--> DB
  SA --> FN
  SA <--> ST
  UI --> AUTH
  PDF --> DB
```

| Layer | Technology | Why |
|---|---|---|
| Web app | Next.js 15 App Router, React 19, Tailwind v4, Recharts | Server-rendered pages and server actions keep business logic and secrets off the browser |
| AI extraction | Google Gemini (`gemini-2.5-flash`) with JSON schema output; rule-based Hinglish parser when no key is set | Gemini reads images, PDFs and audio; the offline parser keeps typed orders working with no AI cost |
| Matching | `src/lib/matching.ts` | Deterministic, testable, explainable confidence scores; no model can invent a product |
| Database | Supabase Postgres with row-level security | Each business sees only its own data, enforced by the database rather than the app |
| Documents | `pdf-lib` on the server | Quotation PDFs with CGST/SGST or IGST and the amount in words |
| Hosting | Vercel functions in Mumbai, next to the database | Low latency for Indian users |

---

## 2. Order Desk pipeline

```mermaid
sequenceDiagram
  autonumber
  actor Staff as Shop staff
  participant App as Order Desk (browser)
  participant SA as Server action
  participant AI as Gemini / demo parser
  participant M as Matcher + review
  participant DB as Postgres

  Staff->>App: Paste message or upload photo / PDF / voice
  App->>SA: processMessage(id)
  SA->>AI: Extract lines (raw text, product words, qty, unit)
  Note over AI: AI returns words and numbers only.<br/>No prices, no product IDs, no stock.
  AI-->>SA: Extracted items
  SA->>DB: Load catalogue, stock, customer-specific rates
  SA->>M: Match each line, apply price, check stock and units
  M-->>SA: Lines marked Verified / Please check / Needs fixing
  SA->>DB: Save reviewed draft
  SA-->>App: Show draft with warnings and alternatives
  Staff->>App: Confirm doubtful lines, edit, pick customer
  App->>SA: saveQuotation(lines)
  SA->>DB: Re-read prices and recompute every total on the server
  DB-->>Staff: Quotation QT-xxxx with GST PDF
  Staff->>SA: convertQuotation(), then setOrderStatus("confirmed")
  SA->>DB: set_order_status(): stock deducted exactly once
```

**Line statuses**

| Status | Meaning | Example |
|---|---|---|
| Verified | One clear catalogue match, units agree, enough stock | `50 bag ambuja cement` |
| Please check | Plausible match that a person must confirm | `50 bag ppc cement` (ACC or Ambuja?), `20 bag white cement birla` (only grey Birla stocked), low stock, unit mismatch |
| Needs fixing | No product, or quantity unclear | `5000 pc red bricks` |

---

## 3. Trust and safety guarantees

| Guarantee | Where it is enforced |
|---|---|
| AI never sets a price, product, stock level or customer | Extraction schema has no such fields (`src/lib/ai/types.ts`); matcher and pricing run on database rows |
| Totals cannot be tampered with from the browser | `src/lib/documents.ts` recomputes every line from database prices before saving |
| Stock is deducted exactly once per order, and restored on cancel | `set_order_status()` with a `stock_deducted` flag, in one transaction |
| Stock cannot be edited directly | Database trigger blocks direct updates; all changes go through `adjust_stock()` with a movement log |
| One business can never read another's data | Row-level security on every table through `is_member()` |
| Confirmed order lines are locked | `guard_locked_order_items` trigger rejects edits once stock is deducted |
| Doubtful matches are never auto-approved | Matcher caps any line with unmatched descriptive words or a close second candidate at "Please check" (see [EVALUATION.md](EVALUATION.md)) |

---

## 4. Data model

```mermaid
erDiagram
  businesses ||--o{ business_members : has
  businesses ||--o{ products : sells
  businesses ||--o{ customers : serves
  businesses ||--o{ inbound_messages : receives
  businesses ||--o{ quotations : issues
  businesses ||--o{ orders : books
  products ||--o{ stock_movements : logs
  customers ||--o{ customer_prices : "special rates"
  products ||--o{ customer_prices : priced
  inbound_messages |o--o| quotations : "becomes"
  quotations ||--o{ quotation_items : contains
  quotations |o--o| orders : "converts to"
  orders ||--o{ order_items : contains
  customers ||--o{ quotations : receives
  customers ||--o{ orders : places
```

Schema and functions: `supabase/migrations/0001_schema.sql` to `0005_hardening.sql`.

---

## 5. Code map

```
src/app/(auth)/            login, sign-up, demo login
src/app/(app)/             dashboard, order-desk, orders, quotations, inventory, customers, reports, settings
src/app/api/               quotation PDF, WhatsApp webhook
src/lib/ai/                Gemini provider, rule-based Hinglish parser, provider switch with fallback
src/lib/matching.ts        catalogue matching and confidence
src/lib/order-review.ts    per-line checks: match, price source, stock, units
src/lib/pricing.ts         GST maths (CGST/SGST vs IGST)
src/lib/documents.ts       server-side recalculation from database prices
supabase/migrations/       schema, RLS, functions, demo seed, storage, hardening
tests/, evals/             unit tests and the Order Desk evaluation
```
