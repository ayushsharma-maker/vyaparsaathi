# VyaparSaathi evaluation and benchmarks

Measured on 9 December 2026 on the production build (commit on `main`). Everything here can be re-run.

## 1. Order Desk accuracy and safety

**What is tested:** 59 labelled order lines, written the way distributors' customers actually message: English, Hinglish, trade slang (`sariya`, `bori`, `peti`, `pauna inch`), Hindi numbers (`bees`, `paanch`, `das`). Each line goes through the real parser and the real catalogue matcher against the 27-product demo catalogue, read directly from `supabase/migrations/0003_demo_seed.sql`.

**Run it:** `npm run eval` (source: [`evals/order-desk.eval.test.ts`](../evals/order-desk.eval.test.ts), raw output: [`evals/results.json`](../evals/results.json)).

| Metric | Result |
|---|---|
| Quantity read correctly | **100%** (59/59) |
| Unit read correctly (`bori` → bag, `peti` → box, …) | **100%** (59/59) |
| Correct product ranked first, on lines that name one product | **100%** (39/39) |
| Lines auto-verified with no human step | **97.4%** (38/39) |
| **Wrong product auto-verified** | **0** (0 of 38 auto-verified lines) |
| Auto-verify precision | **100%** |
| Risky lines sent to a human (ambiguous, unstocked variant, not in catalogue) | **100%** (20/20) |

**By type of line**

| Type | Lines | Auto-verified | Behaviour |
|---|---|---|---|
| Clear English (`100 bag ultratech cement`) | 27 | 27 | All matched to the right product |
| Hinglish and slang (`tata ka sariya 8mm 500 kg`) | 12 | 11 | All matched correctly; 1 sent for a check (see below) |
| Ambiguous (`50 bag ppc cement`: ACC or Ambuja?) | 7 | 0 | Always asks; best guess and alternatives shown |
| Variant not stocked (`20 bag white cement birla`, `tata 16mm sariya`) | 9 | 0 | Flags that the close product is not what was asked |
| Not in catalogue (`red bricks`, `river sand`) | 4 | 0 | Marked "Needs fixing" or "Please check" |

**Known limitation found by the evaluation:** `ultratech 50 bori chahiye` is matched to the right product but sent for a human check instead of auto-verified. This is the safe direction (one extra click), and it is left visible here rather than tuned away.

**Why the safety number matters most:** a wrong product slipping into a quotation costs the distributor money and trust. The system is built so that uncertainty always becomes a question for the person, never a silent guess. `npm test` runs this evaluation too and fails if any wrong product is ever auto-verified.

## 2. Business-rule tests

`npm test` runs 18 tests: 16 unit tests in [`tests/core.test.ts`](../tests/core.test.ts) and the 2 evaluation gates above.

| Area | Covered |
|---|---|
| GST maths | Line totals with discount, CGST + SGST within a state, IGST across states, odd-paise splits, input validation |
| Amount in words | Indian numbering (lakh) with paise |
| Parser | Hinglish WhatsApp message with delivery note, spoken order with Hindi numbers, numbered purchase order, trailing quantities |
| Matching | Brand and grade matching, unsure when the brand is missing, never invents products, never auto-verifies a product missing a requested word |
| Review | Customer found by phone, customer-specific rate applied, low stock flagged, unknown product flagged |

Database rules were checked against the live database: stock is deducted exactly once on confirm, restored exactly on cancel, direct stock edits are rejected, confirmed order lines are locked, and row-level security hides other businesses' data.

## 3. Live performance (production)

Server response time from a browser in India, signed in to the demo business. 10 requests per page after one warm-up, full response downloaded.

| Page | Median | 90th percentile |
|---|---|---|
| AI Order Desk | 192 ms | 233 ms |
| Orders | 203 ms | 250 ms |
| Quotations | 193 ms | 222 ms |
| Inventory | 196 ms | 307 ms |
| Customers | 183 ms | 271 ms |
| Reports | 215 ms | 331 ms |
| Dashboard (charts, 30-day aggregates) | 510 ms | 816 ms |
| Quotation PDF generation | 168 ms | 228 ms |

Functions run in Vercel's Mumbai region (`bom1`), next to the Supabase database (`ap-south-1`).

## 4. What is not measured yet

- **Photos, PDFs and voice notes** are read by Google Gemini when a `GEMINI_API_KEY` is configured. The live demo runs without a key, so those numbers are not included here. The matching, pricing and safety checks above apply to Gemini's output in exactly the same way, because Gemini only returns product words, quantities and units.
- The evaluation set is hand-labelled by the builder; it is a regression and safety benchmark, not a sample of real customer traffic.
