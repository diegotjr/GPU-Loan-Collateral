// Run: node test.js   (also loaded by test.html in the browser)
(function (root) {
  const m = typeof require !== 'undefined' ? require('./model.js') : root;
  const EXPECTED = {
    bull: { aMin: '1.77x', bMin: '1.20x', bBelow: 0, ltv: '69%', chip: '$2,318M', owed: '$520M', short: '$0' },
    base: { aMin: '1.77x', bMin: '0.64x', bBelow: 8, ltv: '132%', chip: '$469M', owed: '$520M', short: '$280M' },
    bear: { aMin: '1.77x', bMin: '0.29x', bBelow: 8, ltv: '181%', chip: '$318M', owed: '$520M', short: '$503M' },
  };
  const x = v => v.toFixed(2) + 'x', pct = v => Math.round(v * 100) + '%';
  const usd = v => v < 0.5e6 ? '$0' : '$' + Math.round(v / 1e6).toLocaleString('en-US') + 'M';
  const lines = []; let fails = 0;
  for (const s of Object.keys(EXPECTED)) {
    const A = m.runLoan(m.DEFAULTS, m.LOANS.A, m.SCENARIOS[s]).summary;
    const B = m.runLoan(m.DEFAULTS, m.LOANS.B, m.SCENARIOS[s]).summary;
    // Highest LTV, chip value, owed and shortfall are identical for both loans (same size and amortization)
    const got = { aMin: x(A.minDscr), bMin: x(B.minDscr), bBelow: B.qBelow1, ltv: pct(Math.max(A.maxLtv, B.maxLtv)),
      chip: usd(B.chipAtMaturity), owed: usd(B.owedAtMaturity), short: usd(Math.max(A.maxShortfall, B.maxShortfall)) };
    for (const k of Object.keys(EXPECTED[s])) {
      const ok = got[k] === EXPECTED[s][k]; if (!ok) fails++;
      lines.push(`${ok ? 'PASS' : 'FAIL'}  ${s.padEnd(4)} ${k.padEnd(6)} expected ${EXPECTED[s][k]}  got ${got[k]}`);
    }
  }
  lines.push(fails ? `${fails} check(s) failed` : 'All 21 checks pass');
  if (typeof module !== 'undefined' && require.main === module) { console.log(lines.join('\n')); process.exit(fails ? 1 : 0); }
  root.MODEL_TEST = { lines, fails };
})(typeof window !== 'undefined' ? window : globalThis);
