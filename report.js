(function () {
  const C = { navy: '#0b2545', debt: '#8a96a8', accent: '#a4343a', accentBg: 'rgba(164,52,58,0.16)', grid: '#e6e9ee', gray: '#5f6b7a' };
  Chart.defaults.font.family = '"Times New Roman", Times, serif';
  Chart.defaults.color = C.gray;
  const NAMES = { bull: 'Bull', base: 'Base', bear: 'Bear' };
  const fm = v => '$' + Math.round(v / 1e6).toLocaleString('en-US');
  const qName = q => `Q${(q - 1) % 4 + 1} Yr ${Math.floor((q - 1) / 4) + 1}`;
  // Year names sit in the middle of each year; gridlines mark year boundaries (quarters 0, 4, 8, ...)
  const labels = Array.from({ length: 21 }, (_, i) => (i % 4 === 2 ? `Yr ${(i + 2) / 4}` : ''));

  const data = {};
  for (const s of ['bull', 'base', 'bear']) {
    const r = runLoan(DEFAULTS, LOANS.A, SCENARIOS[s]);
    const coll = [r.chip0].concat(r.rows.map(x => x.chip)), debt = [DEFAULTS.loanSize].concat(r.rows.map(x => x.endBal));
    const worst = r.rows.reduce((a, b) => (b.shortfall > a.shortfall ? b : a));
    data[s] = { r, coll, debt, worst, first: r.rows.find(x => x.shortfall > 0), last: r.rows[r.rows.length - 1] };
  }

  // Direct labels at the right end of each line, plus optional peak-shortfall bracket
  const endLabels = { id: 'endLabels', afterDatasetsDraw(chart, _, opts) {
    if (!chart.data.datasets[0].data.length) return;
    const { ctx, chartArea } = chart; ctx.save();
    ctx.font = `600 ${opts.size || 12}px ${Chart.defaults.font.family}`; ctx.textBaseline = 'middle';
    const pts = chart.data.datasets.map((d, i) => {
      const m = chart.getDatasetMeta(i), p = m.data[m.data.length - 1];
      return { y: p.y, x: p.x, text: d.label, val: d.data[d.data.length - 1], color: d.borderColor };
    });
    if (pts.length === 2 && Math.abs(pts[0].y - pts[1].y) < 30) { const mid = (pts[0].y + pts[1].y) / 2, up = pts[0].y < pts[1].y ? 0 : 1; pts[up].y = mid - 15; pts[1 - up].y = mid + 15; }
    pts.forEach(p => {
      ctx.fillStyle = p.color; ctx.textAlign = 'left';
      ctx.fillText(opts.compact ? fm(p.val * 1e6) : `${p.text}  ${fm(p.val * 1e6)}`, chartArea.right + 8, p.y);
    });
    const g = chart.$gap;
    if (g) {
      const x = chart.scales.x.getPixelForValue(g.i), y1 = chart.scales.y.getPixelForValue(g.debt), y2 = chart.scales.y.getPixelForValue(g.coll);
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2);
      [y1, y2].forEach(y => { ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); }); ctx.stroke();
      const t1 = `Peak shortfall ${fm(g.short)}`, t2 = qName(g.i);
      ctx.font = `700 12px ${Chart.defaults.font.family}`; const w = Math.max(ctx.measureText(t1).width, 70) + 10;
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fillRect(x - w / 2, y1 - 44, w, 32);
      ctx.fillStyle = C.accent; ctx.textAlign = 'center'; ctx.fillText(t1, x, y1 - 35);
      ctx.font = `400 11px ${Chart.defaults.font.family}`; ctx.fillText(t2, x, y1 - 20);
    }
    ctx.restore();
  } };

  function makeChart(el, s, opts) {
    const small = opts.small, narrow = window.innerWidth < 640, compact = small || narrow;
    return new Chart(el, { type: 'line', plugins: [endLabels],
      data: { labels, datasets: [
        { label: 'Collateral value', data: [], borderColor: C.navy, borderWidth: small ? 2 : 2.5, pointRadius: 0, pointHoverRadius: 3 },
        { label: 'Loan balance', data: [], borderColor: C.debt, borderWidth: small ? 2 : 2.5, pointRadius: 0, pointHoverRadius: 3,
          fill: { target: 0, above: C.accentBg, below: 'rgba(0,0,0,0)' } },
      ] },
      options: { animation: false, responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        layout: { padding: { right: compact ? 52 : 170, top: small ? 6 : 40 } },
        plugins: { legend: { display: false }, endLabels: { compact, size: small ? 11 : 12 },
          tooltip: { backgroundColor: '#fff', borderColor: C.grid, borderWidth: 1, titleColor: C.navy, bodyColor: '#1a1f29',
            callbacks: { title: it => it[0].dataIndex === 0 ? 'At close' : qName(it[0].dataIndex), label: c => `${c.dataset.label}: ${fm(c.parsed.y * 1e6)}M` } } },
        scales: {
          x: { grid: { color: c => (c.index % 4 === 0 ? '#e3e6eb' : 'rgba(0,0,0,0)'), drawTicks: false }, border: { color: '#9aa3af' }, ticks: { maxRotation: 0, autoSkip: false, font: { size: small ? 10 : 12 } } },
          y: { min: 0, max: 4000, border: { display: false }, grid: { color: C.grid, drawTicks: false },
            ticks: { stepSize: small ? 1000 : 500, padding: 6, font: { size: small ? 10 : 12 }, callback: v => '$' + v.toLocaleString('en-US') } } } } });
  }
  function fill(chart, s, gap) {
    const d = data[s];
    chart.data.datasets[0].data = d.coll.map(v => v / 1e6);
    chart.data.datasets[1].data = d.debt.map(v => v / 1e6);
    chart.$gap = gap && d.worst.shortfall > 0 ? { i: d.worst.q, debt: d.worst.endBal / 1e6, coll: d.worst.chip / 1e6, short: d.worst.shortfall } : null;
    chart.update();
  }

  const ex1 = makeChart(document.getElementById('ex1'), 'base', {});
  function show(s) {
    fill(ex1, s, true);
    const d = data[s];
    document.getElementById('ex1sub').textContent = `${NAMES[s]} case · quarterly, $ in millions`;
    document.getElementById('ex1note').textContent = d.first
      ? `In the ${NAMES[s]} case, collateral falls below the loan balance in ${qName(d.first.q)} and remains below through maturity.`
      : `In the ${NAMES[s]} case, collateral exceeds the loan balance in every quarter.`;
  }
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x === b)); show(b.dataset.s);
  }));
  show('base');

  // Exhibit 2 table
  document.getElementById('ex3').innerHTML = '<thead><tr><th>Scenario</th><th class="r">Chip value at end</th><th class="r">Amount owed at end</th><th class="r">Largest shortfall</th></tr></thead><tbody>' +
    ['bull', 'base', 'bear'].map(s => { const d = data[s], sh = d.worst.shortfall > 0;
      return `<tr><td>${NAMES[s]}</td><td class="r">${fm(d.last.chip)}</td><td class="r">${fm(d.last.endBal)}</td><td class="r${sh ? ' neg' : ''}">${sh ? fm(d.worst.shortfall) : '$0'}</td></tr>`; }).join('') + '</tbody>';


  // What would fix it: break-even inputs solved from the model (bisection), other inputs at defaults
  const sf = (inp, sc) => runLoan(inp, LOANS.A, sc).summary.maxShortfall;
  const solve = (bad, ok, f) => { for (let i = 0; i < 60; i++) { const m = (ok + bad) / 2; if (f(m) > 0) bad = m; else ok = m; } return ok; };
  const brk = {};
  for (const s of ['base', 'bear']) {
    const sc = SCENARIOS[s];
    brk[s] = {
      adv: solve(DEFAULTS.advanceRate, 0.01, a => sf({ ...DEFAULTS, advanceRate: a }, sc)),
      kept: solve(sc.valueKept, 1, v => sf(DEFAULTS, { ...sc, valueKept: v })),
      balloon: sf({ ...DEFAULTS, balloon: 0 }, sc) > 0 ? null : solve(DEFAULTS.balloon, 0, x => sf({ ...DEFAULTS, balloon: x }, sc)),
    };
  }
  const p1 = v => (Math.floor(v * 1000) / 10).toFixed(1) + '%', c = v => Math.floor(v * 100) + ' cents';
  document.getElementById('fix').innerHTML = `<strong>What would fix it:</strong> for the Base case to show no shortfall, the lender would need to lend no more than ${c(brk.base.adv)} per $1 of chips (instead of 70), or the chips would need to keep at least ${p1(Math.ceil(brk.base.kept * 1000) / 1000)} of their value each year (instead of ${(SCENARIOS.base.valueKept * 100).toFixed(1)}%). The Bear case would need ${c(brk.bear.adv)} or less, or the same ${p1(Math.ceil(brk.bear.kept * 1000) / 1000)} value retention. ` +
    (brk.base.balloon !== null ? `A smaller lump sum helps, but on its own it only closes the gap if cut to almost nothing: Base breaks even only with a balloon of about ${Math.round(brk.base.balloon * 100)}%, and ` : 'A smaller lump sum alone doesn\'t help: ') +
    (brk.bear.balloon === null ? 'Bear stays short even with no balloon at all.' : `Bear needs about ${Math.round(brk.bear.balloon * 100)}%.`) +
    ` <span class="fixnote">Each change on its own, with everything else at the starting values.</span>`;

  // Key findings, generated from the model
  const b = data.base, be = data.bear;
  document.getElementById('keypoints').innerHTML = [
    `<strong>Bull:</strong> the chips stay worth more than the loan the whole time.`,
    `<strong>Base:</strong> the chips fall behind in ${qName(b.first.q)}; the lender could be up to ${fm(b.worst.shortfall)}M short.`,
    `<strong>Bear:</strong> the chips fall behind in ${qName(be.first.q)}; the lender could be up to ${fm(be.worst.shortfall)}M short.`,
  ].map(x => `<li>${x}</li>`).join('');
})();
