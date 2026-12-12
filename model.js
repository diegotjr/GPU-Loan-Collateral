const DEFAULTS = { loanSize: 2.6e9, quarters: 20, sofr: 0.0402, advanceRate: 0.70, costPerGpu: 40000,
  failureRate: 0.09, contractRate: 2.35, reRentUtil: 0.80, opCostRatio: 0.323, balloon: 0.20 };
const LOANS = { A: { contractQuarters: 20, spread: 0.0225 }, B: { contractQuarters: 12, spread: 0.055 } };
const SCENARIOS = { bull: { valueKept: 1.0, rentAfter: 2.35 }, base: { valueKept: Math.pow(0.45, 1/2.5), rentAfter: 1.70 },
  bear: { valueKept: 0.672, rentAfter: 1.29 } };
const HOURS = 2190;
function runLoan(inp, loan, scen) {
  const chip0 = inp.loanSize / inp.advanceRate, fleet = chip0 / inp.costPerGpu;
  const sched = inp.loanSize * (1 - inp.balloon) / inp.quarters;
  let bal = inp.loanSize; const rows = [];
  for (let q = 1; q <= inp.quarters; q++) {
    const surv = Math.pow(1 - inp.failureRate, q / 4), working = fleet * surv;
    const inC = q <= loan.contractQuarters;
    const rent = inC ? inp.contractRate : scen.rentAfter, util = inC ? 1 : inp.reRentUtil;
    const revenue = working * HOURS * rent * util;
    const opex = working * HOURS * inp.opCostRatio * inp.contractRate;
    const cfads = revenue - opex;
    const interest = bal * (inp.sofr + loan.spread) / 4;
    const ds = interest + sched, dscr = cfads / ds;
    const end = bal - sched;
    const chip = chip0 * Math.pow(scen.valueKept, q / 4) * surv;
    rows.push({ q, working, rent, util, revenue, opex, cfads, interest, principal: sched, ds, dscr, startBal: bal, endBal: end, chip, ltv: end / chip, shortfall: Math.max(0, end - chip) });
    bal = end;
  }
  const last = rows[rows.length - 1];
  return { fleet, chip0, rows, summary: {
    minDscr: Math.min(...rows.map(r => r.dscr)), qBelow1: rows.filter(r => r.dscr < 1).length,
    maxLtv: Math.max(...rows.map(r => r.ltv)), chipAtMaturity: last.chip, owedAtMaturity: last.endBal,
    maxShortfall: Math.max(...rows.map(r => r.shortfall)) } };
}
if (typeof module !== "undefined") module.exports = { DEFAULTS, LOANS, SCENARIOS, HOURS, runLoan };
if (typeof window !== "undefined") Object.assign(window, { DEFAULTS, LOANS, SCENARIOS, HOURS, runLoan });
