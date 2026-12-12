(function () {
  const C = { navy: '#0b2545', debt: '#8a96a8', accent: '#a4343a', accentBg: 'rgba(164,52,58,0.16)', grid: '#e6e9ee', gray: '#5f6b7a' };
  Chart.defaults.font.family = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  Chart.defaults.color = C.gray;
  const NAMES = { bull: 'Bull', base: 'Base', bear: 'Bear' };
  const fm = v => '$' + Math.round(v / 1e6).toLocaleString('en-US');
  const qName = q => `Q${(q - 1) % 4 + 1} Yr ${Math.floor((q - 1) / 4) + 1}`;
  const labels = ['Close'].concat(Array.from({ length: 20 }, (_, i) => (i % 4 === 3 ? `Yr ${(i + 1) / 4}` : '')));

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
          x: { grid: { display: false }, border: { color: '#9aa3af' }, ticks: { maxRotation: 0, autoSkip: false, font: { size: small ? 10 : 12 } } },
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
  ['bull', 'base', 'bear'].forEach(s => fill(makeChart(document.getElementById('m_' + s), s, { small: true }), s, false));

  // Exhibit 3 table
  const rows = [
    ['Collateral value at close', s => fm(data[s].coll[0])],
    ['Collateral value at maturity', s => fm(data[s].last.chip)],
    ['Loan balance at maturity (balloon)', s => fm(data[s].last.endBal)],
    ['Coverage at maturity (collateral ÷ balance)', s => (data[s].last.chip / data[s].last.endBal).toFixed(2) + 'x'],
    ['Peak loan-to-value', s => Math.round(data[s].r.summary.maxLtv * 100) + '%'],
    ['First quarter collateral < balance', s => data[s].first ? qName(data[s].first.q) : 'None'],
    ['Peak shortfall', s => data[s].worst.shortfall > 0 ? fm(data[s].worst.shortfall) : '–', true],
    ['Quarter of peak shortfall', s => data[s].worst.shortfall > 0 ? qName(data[s].worst.q) : '–'],
  ];
  document.getElementById('ex3').innerHTML = '<thead><tr><th></th><th class="r">Bull</th><th class="r">Base</th><th class="r">Bear</th></tr></thead><tbody>' +
    rows.map(([l, f, hl]) => `<tr${hl ? ' class="total"' : ''}><td>${l}</td>` + ['bull', 'base', 'bear'].map(s => `<td class="r${hl && data[s].worst.shortfall > 0 ? ' neg' : ''}">${f(s)}</td>`).join('') + '</tr>').join('') + '</tbody>';

  // Key findings, generated from the model
  const b = data.base, be = data.bear;
  document.getElementById('keypoints').innerHTML = [
    `<strong>Bull case:</strong> collateral stays above the loan balance every quarter; at maturity the chips are worth ${fm(data.bull.last.chip)}M against ${fm(data.bull.last.endBal)}M owed.`,
    `<strong>Base case:</strong> collateral falls below the balance in ${qName(b.first.q)}. At the worst point (${qName(b.worst.q)}) a default would leave the lender ${fm(b.worst.shortfall)}M short.`,
    `<strong>Bear case:</strong> collateral falls below the balance in ${qName(be.first.q)}, with a peak shortfall of ${fm(be.worst.shortfall)}M in ${qName(be.worst.q)}.`,
  ].map(x => `<li>${x}</li>`).join('');
})();
