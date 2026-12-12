(function () {
  const SLIDERS = [
    { id: 'rentAfter', label: 'Rent once the first contracts end', min: 1, max: 3, step: 0.01, fmt: v => '$' + v.toFixed(2) + '/hr',
      help: 'What new renters pay after the original customers leave (only affects Loan B). The contract price is $2.35.', note: 'Set by the scenario. Sources: SemiAnalysis, Silicon Data', scen: true },
    { id: 'reRentUtil', label: 'Share of chips that find new renters', min: 0.6, max: 1, step: 0.01, fmt: v => Math.round(v * 100) + '%',
      help: 'After contracts end, how many chips are actually rented out at any given time. The rest sit idle and earn nothing.', note: 'Our assumption', assume: true },
    { id: 'failureRate', label: 'Chips that break each year', min: 0.05, max: 0.2, step: 0.005, fmt: v => (v * 100).toFixed(1) + '%',
      help: 'Broken chips earn no rent and can\'t be sold. They are not replaced.', note: 'Source: WSJ (Meta Llama 3 report)' },
    { id: 'advanceRate', label: 'How much the lender lends per $1 of chips', min: 0.6, max: 0.85, step: 0.01, fmt: v => Math.round(v * 100) + '¢',
      help: 'The loan is always $2.6B. A lower number means more chips back the same loan, which gives the lender more cushion.', note: 'Source: Wing VC (a weaker, secondhand source)' },
    { id: 'balloon', label: 'Lump sum due at the end', min: 0, max: 0.4, step: 0.01, fmt: v => Math.round(v * 100) + '%',
      help: 'The part of the loan not paid off along the way. A bigger lump sum means smaller payments now but more owed at the end.', note: 'Our assumption', assume: true },
    { id: 'sofr', label: 'Base interest rate (SOFR)', min: 0.02, max: 0.06, step: 0.0001, fmt: v => (v * 100).toFixed(2) + '%',
      help: 'The market rate the loan\'s interest is built on. Loan A pays this plus 2.25%. Loan B pays this plus 5.50%.', note: 'Source: New York Fed, Dec 1 2026' },
  ];
  const NOTES = {
    bull: 'Good case: chips hold their full value, and new renters pay the same $2.35 an hour as the original customers.',
    base: 'Middle case: chips lose about 27% of their value each year (worth about 45% of their price after 2.5 years), and new renters pay $1.70 an hour.',
    bear: 'Bad case: chips lose about 33% of their value each year, and new renters pay only $1.29 an hour.',
  };
  let scenario = 'base';
  const state = {};
  const box = document.getElementById('sliders');

  SLIDERS.forEach(s => {
    const d = document.createElement('div'); d.className = 'slider';
    d.innerHTML = `<label for="${s.id}">${s.label}<output id="${s.id}Out"></output></label>
      <input type="range" id="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}" aria-describedby="${s.id}Help">
      <p class="help" id="${s.id}Help">${s.help}</p>
      <span class="tag${s.assume ? ' assume' : ''}">${s.note}</span>`;
    box.appendChild(d);
    d.querySelector('input').addEventListener('input', e => { state[s.id] = +e.target.value; render(); });
  });

  function setDefaults() {
    SLIDERS.forEach(s => { state[s.id] = s.scen ? SCENARIOS[scenario].rentAfter : DEFAULTS[s.id]; document.getElementById(s.id).value = state[s.id]; });
  }
  document.querySelectorAll('.scenarios button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.scenarios button').forEach(x => x.classList.toggle('active', x === b));
    scenario = b.dataset.s; state.rentAfter = SCENARIOS[scenario].rentAfter;
    document.getElementById('rentAfter').value = state.rentAfter; render();
  }));
  document.getElementById('reset').addEventListener('click', () => { setDefaults(); render(); });

  const x = v => v.toFixed(2) + 'x', pct = v => Math.round(v * 100) + '%';
  const usd = v => v < 0.5e6 ? '$0' : '$' + Math.round(v / 1e6).toLocaleString('en-US') + 'M';
  const C = { a: '#2f6db5', b: '#c2571a', muted: '#66665f', bad: '#b3261e', line: '#e2e2dc' };
  const labels = Array.from({ length: 20 }, (_, i) => `Yr ${Math.floor(i / 4) + 1} Q${i % 4 + 1}`);
  const base = { animation: false, responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { boxWidth: 14, usePointStyle: true } } },
    scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 14 } }, y: { grid: { color: C.line } } } };

  const dscrChart = new Chart(document.getElementById('dscrChart'), { type: 'line', data: { labels, datasets: [
    { label: 'Loan A (customers for 5 years)', borderColor: C.a, backgroundColor: C.a, data: [], pointRadius: 2 },
    { label: 'Loan B (customers for 3 years)', borderColor: C.b, backgroundColor: C.b, data: [], pointRadius: 2 },
    { label: 'Break-even (1.0)', borderColor: C.bad, borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, data: labels.map(() => 1) },
  ] }, options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => `${c.dataset.label}: $${c.parsed.y.toFixed(2)} for every $1 owed` } } },
    scales: { ...base.scales, y: { ...base.scales.y, beginAtZero: true, ticks: { callback: v => v.toFixed(1) + 'x' } } } } });

  const ltvChart = new Chart(document.getElementById('ltvChart'), { type: 'line', data: { labels, datasets: [
    { label: 'What the chips are worth', borderColor: C.a, backgroundColor: 'rgba(47,109,181,.08)', fill: true, data: [], pointRadius: 2 },
    { label: 'What is still owed', borderColor: C.b, backgroundColor: C.b, data: [], stepped: false, pointRadius: 2 },
  ] }, options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => `${c.dataset.label}: $${Math.round(c.parsed.y).toLocaleString('en-US')}M` } } },
    scales: { ...base.scales, y: { ...base.scales.y, beginAtZero: true, ticks: { callback: v => '$' + v.toLocaleString('en-US') + 'M' } } } } });

  function card(cls, title, sub, s) {
    const ok = s.minDscr >= 1, covered = s.maxShortfall < 0.5e6;
    const verdict = ok ? (covered ? '<strong>Verdict: safe.</strong> Rent covers every payment, and the chips are always worth more than the loan.' : '<strong>Verdict: pays, but thin cushion.</strong> Rent covers every payment, but for a while the chips are worth less than what\'s owed. If something else went wrong, the lender could lose money.')
      : (covered ? '<strong>Verdict: shaky.</strong> Rent falls short in some quarters, but selling the chips would still pay the lender back.' : '<strong>Verdict: in trouble.</strong> Rent falls short, and selling the chips wouldn\'t pay the lender back in full.');
    const row = (label, help, val, c) => `<dt>${label}<small>${help}</small></dt><dd class="${c || ''}">${val}</dd>`;
    return `<div class="card ${cls}"><h2>${title}</h2><p class="sub">${sub}</p><dl>
      ${row('Worst quarter: rent vs. payment', `Profit for every $1 owed. Below 1.00x means it can't pay.`, x(s.minDscr), ok ? 'good' : 'bad')}
      ${row('Quarters it can\'t pay', 'Out of 20 quarters (5 years)', s.qBelow1, s.qBelow1 ? 'bad' : 'good')}
      ${row('Most owed vs. what the chips are worth', 'Over 100% means the chips are worth less than the loan', pct(s.maxLtv), s.maxLtv > 1 ? 'bad' : 'good')}
      ${row('Chips worth after 5 years', 'If sold at the end', usd(s.chipAtMaturity))}
      ${row('Still owed after 5 years', 'The lump sum due at the end', usd(s.owedAtMaturity))}
      ${row('Lender\'s biggest possible loss', 'If the company stops paying at the worst moment and the chips are sold', usd(s.maxShortfall), covered ? 'good' : 'bad')}
    </dl><p class="verdict">${verdict}</p></div>`;
  }

  function render() {
    SLIDERS.forEach(s => { document.getElementById(s.id + 'Out').textContent = s.fmt(state[s.id]); });
    document.getElementById('scenNote').textContent = NOTES[scenario];
    const inp = { ...DEFAULTS, ...state };
    const scen = { valueKept: SCENARIOS[scenario].valueKept, rentAfter: state.rentAfter };
    const A = runLoan(inp, LOANS.A, scen), B = runLoan(inp, LOANS.B, scen);
    document.getElementById('fleetText').textContent = (Math.round(A.fleet / 1000) * 1000).toLocaleString('en-US');
    document.getElementById('cards').innerHTML =
      card('a', 'Loan A: customers for all 5 years', `Interest rate ${(inp.sofr * 100 + 2.25).toFixed(2)}% a year`, A.summary) +
      card('b', 'Loan B: customers for 3 years only', `Interest rate ${(inp.sofr * 100 + 5.5).toFixed(2)}% a year`, B.summary);
    dscrChart.data.datasets[0].data = A.rows.map(r => r.dscr);
    dscrChart.data.datasets[1].data = B.rows.map(r => r.dscr);
    dscrChart.update('none');
    ltvChart.data.datasets[0].data = A.rows.map(r => r.chip / 1e6);
    ltvChart.data.datasets[1].data = A.rows.map(r => r.endBal / 1e6);
    ltvChart.update('none');
  }
  setDefaults(); render();
})();
