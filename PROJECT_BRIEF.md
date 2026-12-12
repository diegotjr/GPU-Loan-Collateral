# Project brief: GPU-backed loan stress tester

## What this is
An interactive web page for a Medium article by Diego Reyes (VCU finance student) on private credit loans backed by Nvidia GPUs. Readers adjust assumptions and watch whether a realistic GPU-backed loan can still be repaid, and whether the chips still cover what's owed.

The model logic is already built and checked in a spreadsheet. **Your job is to rebuild that exact logic as a web page, not to redesign it.** Every number must trace back to the sources below.

## Deliverables
1. A single static web page (HTML, CSS, JavaScript). No backend and no build step. Charting via Chart.js from a CDN is fine.
2. A GitHub repo containing the page, this brief, and a README.
3. Hosting on GitHub Pages.
4. A small test (a plain JS file or a test section) that confirms the model reproduces the "Results it must match" table below.

## The model (quarterly, 20 quarters = 5 years)

Two loans that differ only in contract length and interest spread:
- **Loan A:** customer contract covers all 20 quarters. Spread: SOFR + 2.25%.
- **Loan B:** customer contracts cover the first 12 quarters only. Spread: SOFR + 5.50%.

### Derived starting values
- Chip value at closing = loan size ÷ advance rate
- Fleet size (GPUs) = chip value at closing ÷ cost per GPU

### For each quarter q = 1…20
- Working GPUs = fleet × (1 − failure rate)^(q/4)
- If q ≤ contract quarters: rent = contract rate, utilization = 100%
- Otherwise: rent = scenario's "rent after contracts end", utilization = re-rent utilization input
- Revenue = working GPUs × 2,190 hours × rent × utilization
- Operating costs = working GPUs × 2,190 × (operating cost ratio × contract rate). This stays fixed per working GPU-hour even when rent falls, which is a deliberately conservative choice.
- Cash for debt service = revenue − operating costs
- Interest = starting balance × (SOFR + spread) ÷ 4
- Scheduled principal = loan size × (1 − balloon %) ÷ 20
- Debt service = interest + scheduled principal
- DSCR = cash for debt service ÷ debt service
- Ending balance = starting balance − scheduled principal (the balloon is what's left after quarter 20)
- Chip value = chip value at closing × (scenario "value kept each year")^(q/4) × (1 − failure rate)^(q/4)
- Loan-to-value = ending balance ÷ chip value
- Lender shortfall if default = max(0, ending balance − chip value)

### Summary outputs (per loan)
Lowest DSCR; number of quarters with DSCR below 1.00x; highest loan-to-value; chip value at maturity; amount still owed at maturity; largest lender shortfall.

## Inputs, defaults and sources
"Conservative" means the choice that makes the loan look riskier.

| Input | Default | Source |
|---|---|---|
| Loan size | $2.6B | CoreWeave press release, DDTL 5.5, Aug 10 2026 |
| Loan term | 5 years | Same |
| Loan B contract length | 3 years | Same (contracts average ~3 years) |
| SOFR | 4.02% | NY Fed daily SOFR, Dec 1 2026 (held flat) |
| Loan A spread | 2.25% | CoreWeave press release, DDTL 4.0, Mar 31 2026 |
| Loan B spread | 5.50% | CoreWeave press release, DDTL 5.5, Aug 10 2026 |
| Advance rate | 70% | Wing VC analysis, Sep 2026 (secondary: flag as weaker) |
| Cost per GPU | $40,000 | FT, Sep 29 2026 (Barkr: 8-GPU H100 system ≈ $320K) |
| Failure rate | 9% / year | WSJ, Aug 18 2026 (Meta Llama 3 report) |
| Contract rental rate | $2.35 / GPU-hr | SemiAnalysis H100 1-year index, Mar 2026 |
| Re-rent utilization | 80% | Assumption: no public source |
| Operating cost ratio | 32.3% of revenue | CoreWeave Q3 2026 cost of revenue (to confirm in 10-Q) |
| Balloon at maturity | 20% | Assumption: DDTL 5.5 schedule not public |

### Scenarios
| Scenario | Value kept each year | Rent after contracts end | Basis |
|---|---|---|---|
| Bull | 100% | $2.35 | FT/Barkr: 2022 H100 system worth about what it cost |
| Base | 0.45^(1/2.5) ≈ 72.7% | $1.70 | WSJ/Silicon Data: ~45% of new in third year; SemiAnalysis 2025 low |
| Bear | 67.2% | $1.29 | FT/Barkr "supply catches up" path; Silicon Data A100 rent today |

## Results it must match (default inputs)
| Scenario | Loan A lowest DSCR | Loan B lowest DSCR | Loan B quarters < 1.00x | Highest LTV | Chip value at maturity | Owed at maturity | Largest shortfall |
|---|---|---|---|---|---|---|---|
| Bull | 1.77x | 1.20x | 0 | 69% | $2,318M | $520M | $0 |
| Base | 1.77x | 0.64x | 8 | 132% | $469M | $520M | $280M |
| Bear | 1.77x | 0.29x | 8 | 181% | $318M | $520M | $503M |

## The page
- **Top:** a one-paragraph plain-English explanation: "A lender finances ~93,000 Nvidia H100 chips. The borrower repays by renting them out. Can it pay, and if not, are the chips worth enough?"
- **Scenario buttons:** Bull / Base / Bear (Base selected by default).
- **Sliders:** rent after contracts end ($1.00–$3.00), re-rent utilization (60–100%), failure rate (5–20%), advance rate (60–85%), balloon (0–40%), SOFR (2–6%). Each slider shows its value and a small "source" note or "assumption" tag.
- **Chart 1:** DSCR by quarter for Loan A and Loan B, with a dashed line at 1.00x.
- **Chart 2:** chip value against amount owed by quarter.
- **Results cards:** the summary outputs for both loans.
- **Sources section** at the bottom listing every source above, plus a "Limitations" note: customer default risk isn't modeled; the loan is treated as standalone (no parent support); failed chips aren't replaced; contract rental rate is an estimate.
- Works on mobile. Clean, readable design. No logos or branding of real companies.

## README should include
What the tool does, how the model works (short), the sources table, the limitations, and a link to the live page and the Medium article.
