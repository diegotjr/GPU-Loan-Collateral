(function () {
  const SLIDERS = [
    { id: 'rentAfter', label: 'Rent after contracts end', min: 1, max: 3, step: 0.01, fmt: v => '$' + v.toFixed(2) + '/hr', note: 'Scenario: SemiAnalysis / Silicon Data', scen: true },
    { id: 'reRentUtil', label: 'Re-rent utilization', min: 0.6, max: 1, step: 0.01, fmt: v => Math.round(v * 100) + '%', note: 'Assumption', assume: true },
    { id: 'failureRate', label: 'Failure rate (per year)', min: 0.05, max: 0.2, step: 0.005, fmt: v => (v * 100).toFixed(1) + '%', note: 'Source: WSJ (Meta Llama 3 report)' },
    { id: 'advanceRate', label: 'Advance rate', min: 0.6, max: 0.85, step: 0.01, fmt: v => Math.round(v * 100) + '%', note: 'Source: Wing VC (secondary, weaker)' },
    { id: 'balloon', label: 'Balloon at maturity', min: 0, max: 0.4, step: 0.01, fmt: v => Math.round(v * 100) + '%', note: 'Assumption', assume: true },
    { id: 'sofr', label: 'SOFR', min: 0.02, max: 0.06, step: 0.0001, fmt: v => (v * 100).toFixed(2) + '%', note: 'Source: NY Fed, Dec 1 2026' },
  ];
  const NOTES = {
    bull: 'Bull: chips keep 100% of their value each year; re-rent at $2.35/hr.',
    base: 'Base: chips keep ≈72.7% of their value each year (45% left after 2.5 years); re-rent at $1.70/hr.',
    bear: 'Bear: chips keep 67.2% of their value each year; re-rent at $1.29/hr.',
  };
  let scenario = 'base';
  const state = {};
  const box = document.getElementById('sliders');

  SLIDERS.forEach(s => {
    const d = document.createElement('div'); d.className = 'slider';
    d.innerHTML = `<label for="${s.id}">${s.label}<output id="${s.id}Out"></output></label>
      <input type="range" id="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}">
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
  const labels = Array.from({ length: 20 }, (_, i) => 'Q' + (i + 1));
  const base = { animation: false, responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { boxWidth: 14, usePointStyle: true } } },
    scales: { x: { grid: { display: false } }, y: { grid: { color: C.line } } } };

  const dscrChart = new Chart(document.getElementById('dscrChart'), { type: 'line', data: { labels, datasets: [
    { label: 'Loan A (5-yr contracts)', borderColor: C.a, backgroundColor: C.a, data: [], pointRadius: 2 },
    { label: 'Loan B (3-yr contracts)', borderColor: C.b, backgroundColor: C.b, data: [], pointRadius: 2 },
    { label: '1.00x break-even', borderColor: C.bad, borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, data: labels.map(() => 1) },
  ] }, options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(2)}x` } } },
    scales: { ...base.scales, y: { ...base.scales.y, beginAtZero: true, ticks: { callback: v => v.toFixed(1) + 'x' } } } } });

  const ltvChart = new Chart(document.getElementById('ltvChart'), { type: 'line', data: { labels, datasets: [
    { label: 'Chip value', borderColor: C.a, backgroundColor: 'rgba(47,109,181,.08)', fill: true, data: [], pointRadius: 2 },
    { label: 'Amount owed (end of quarter)', borderColor: C.b, backgroundColor: C.b, data: [], stepped: false, pointRadius: 2 },
  ] }, options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => `${c.dataset.label}: $${Math.round(c.parsed.y).toLocaleString('en-US')}M` } } },
    scales: { ...base.scales, y: { ...base.scales.y, beginAtZero: true, ticks: { callback: v => '$' + v.toLocaleString('en-US') + 'M' } } } } });

  function card(cls, title, sub, s) {
    const ok = s.minDscr >= 1, covered = s.maxShortfall < 0.5e6;
    const verdict = ok ? (covered ? 'Rent covers every payment and chips cover the balance.' : 'Rent covers every payment, but chips fall below the balance at some point.')
      : (covered ? 'Rent falls short in some quarters, but chips still cover the balance.' : 'Rent falls short and chips do not cover the balance: the lender is exposed.');
    return `<div class="card ${cls}"><h2>${title}</h2><p class="sub">${sub}</p><dl>
      <dt>Lowest DSCR</dt><dd class="${ok ? 'good' : 'bad'}">${x(s.minDscr)}</dd>
      <dt>Quarters with DSCR below 1.00x</dt><dd class="${s.qBelow1 ? 'bad' : ''}">${s.qBelow1}</dd>
      <dt>Highest loan-to-value</dt><dd class="${s.maxLtv > 1 ? 'bad' : ''}">${pct(s.maxLtv)}</dd>
      <dt>Chip value at maturity</dt><dd>${usd(s.chipAtMaturity)}</dd>
      <dt>Still owed at maturity</dt><dd>${usd(s.owedAtMaturity)}</dd>
      <dt>Largest lender shortfall</dt><dd class="${covered ? '' : 'bad'}">${usd(s.maxShortfall)}</dd>
    </dl><p class="verdict">${verdict}</p></div>`;
  }

  function render() {
    SLIDERS.forEach(s => { document.getElementById(s.id + 'Out').textContent = s.fmt(state[s.id]); });
    document.getElementById('scenNote').textContent = NOTES[scenario];
    const inp = { ...DEFAULTS, ...state };
    const scen = { valueKept: SCENARIOS[scenario].valueKept, rentAfter: state.rentAfter };
    const A = runLoan(inp, LOANS.A, scen), B = runLoan(inp, LOANS.B, scen);
    document.getElementById('fleetText').textContent = (Math.round(A.fleet / 1000) * 1000).toLocaleString('en-US');
    const sp = (inp.sofr * 100).toFixed(2);
    document.getElementById('cards').innerHTML =
      card('a', 'Loan A', `Contracts all 5 years · ${sp}% + 2.25%`, A.summary) +
      card('b', 'Loan B', `Contracts first 3 years · ${sp}% + 5.50%`, B.summary);
    dscrChart.data.datasets[0].data = A.rows.map(r => r.dscr);
    dscrChart.data.datasets[1].data = B.rows.map(r => r.dscr);
    dscrChart.update('none');
    ltvChart.data.datasets[0].data = A.rows.map(r => r.chip / 1e6);
    ltvChart.data.datasets[1].data = A.rows.map(r => r.endBal / 1e6);
    ltvChart.update('none');
  }
  setDefaults(); render();
})();
