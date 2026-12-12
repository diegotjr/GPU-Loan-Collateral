# GPU-Backed Loan Stress Tester

An interactive page that asks: a lender finances ~93,000 Nvidia H100 chips, and the borrower repays by renting them out. Can it pay, and if not, are the chips worth enough to cover what's owed?

- **Main page (report-style exhibits):** https://diegotjr.github.io/gpu-loan-stress-tester/
- **One-chart version ("the race"):** https://diegotjr.github.io/gpu-loan-stress-tester/race.html
- **Medium article:** _link to be added_

Pick a scenario (Bull / Base / Bear) and move the sliders for rent after contracts end, re-rent utilization, failure rate, advance rate, balloon and SOFR. The page shows quarterly DSCR for two loans, chip value against the amount owed, and summary results for each loan.

## How the model works

Quarterly, over 20 quarters (5 years). Two $2.6B loans differ only in contract length and spread:

- **Loan A:** customer contracts cover all 20 quarters, SOFR + 2.25%.
- **Loan B:** customer contracts cover the first 12 quarters only, SOFR + 5.50%.

Chip value at closing = loan ÷ advance rate. Fleet = chip value ÷ cost per GPU. Each quarter q:

- Working GPUs = fleet × (1 − failure rate)^(q/4)
- Revenue = working GPUs × 2,190 hours × rent × utilization (contract rate at 100% while contracts run, then the scenario's re-rent rate at the re-rent utilization)
- Operating costs = working GPUs × 2,190 × (operating cost ratio × contract rate), held fixed per working GPU-hour even when rent falls (deliberately conservative)
- DSCR = (revenue − operating costs) ÷ (interest on opening balance + scheduled principal)
- Scheduled principal = loan × (1 − balloon) ÷ 20; the balloon is what's owed after quarter 20
- Chip value = chip value at closing × (value kept each year)^(q/4) × (1 − failure rate)^(q/4)
- Loan-to-value = ending balance ÷ chip value; lender shortfall = max(0, ending balance − chip value)

The logic lives in `model.js`. `app.js` drives the page; charts use Chart.js from a CDN. No build step.

## Check

`node test.js` (or open `test.html`) confirms the default inputs reproduce the brief's results table:

| Scenario | Loan A lowest DSCR | Loan B lowest DSCR | Loan B quarters < 1.00x | Highest LTV | Chip value at maturity | Owed at maturity | Largest shortfall |
|---|---|---|---|---|---|---|---|
| Bull | 1.77x | 1.20x | 0 | 69% | $2,318M | $520M | $0 |
| Base | 1.77x | 0.64x | 8 | 132% | $469M | $520M | $280M |
| Bear | 1.77x | 0.29x | 8 | 181% | $318M | $520M | $503M |

## Sources

Every starting value is backed by a public source or marked as an assumption. Where we had to estimate, we chose cautious values, and the Bull case shows the upside.

| Input | Default | Source |
|---|---|---|
| Loan size | $2.6B | CoreWeave press release, DDTL 5.5, Aug 10 2026 |
| Loan term | 5 years | Same |
| Loan B contract length | 3 years | Same (contracts average ~3 years) |
| SOFR | 4.02% | NY Fed daily SOFR, Dec 1 2026 (held flat) |
| Loan A spread | 2.25% | CoreWeave press release, DDTL 4.0, Mar 31 2026 |
| Loan B spread | 5.50% | CoreWeave press release, DDTL 5.5, Aug 10 2026 |
| Advance rate | 70% | Wing VC analysis, Sep 2026 (secondary: weaker) |
| Cost per GPU | $40,000 | FT, Sep 29 2026 (Barkr: 8-GPU H100 system ≈ $320K) |
| Failure rate | 9% / year | WSJ, Aug 18 2026 (Meta Llama 3 report) |
| Contract rental rate | $2.35 / GPU-hr | SemiAnalysis H100 1-year index, Mar 2026 |
| Re-rent utilization | 80% | Assumption: no public source |
| Operating cost ratio | 32.3% of contract rent | CoreWeave Q3 2026 cost of revenue (to confirm in 10-Q) |
| Balloon at maturity | 20% | Assumption: DDTL 5.5 schedule not public |

| Scenario | Value kept each year | Rent after contracts end | Basis |
|---|---|---|---|
| Bull | 100% | $2.35 | FT/Barkr: 2022 H100 system worth about what it cost |
| Base | 0.45^(1/2.5) ≈ 72.7% | $1.70 | WSJ/Silicon Data: ~45% of new in third year; SemiAnalysis 2025 low |
| Bear | 67.2% | $1.29 | FT/Barkr "supply catches up" path; Silicon Data A100 rent today |

## Limitations

- Customer default risk isn't modeled.
- The loan is treated as standalone (no parent support).
- Failed chips aren't replaced.
- The contract rental rate is an estimate.

Full brief: [PROJECT_BRIEF.md](PROJECT_BRIEF.md). Illustrative model, not investment advice.
