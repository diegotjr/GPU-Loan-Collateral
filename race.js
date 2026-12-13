(function () {
  const NOTES = {
    bull: 'Good case: chips hold their full value for all 5 years.',
    base: 'Middle case: chips lose about 27% of their value each year.',
    bear: 'Bad case: chips lose about 33% of their value each year.',
  };
  const when = q => `year ${Math.floor((q - 1) / 4) + 1}, quarter ${(q - 1) % 4 + 1}`;
  const usd = v => '$' + Math.round(v / 1e6).toLocaleString('en-US') + 'M';
  // Year names sit in the middle of each year; gridlines mark year boundaries (quarters 0, 4, 8, ...)
  const labels = Array.from({ length: 21 }, (_, i) => (i % 4 === 2 ? `Year ${(i + 2) / 4}` : ''));
  const C = { a: '#2f6db5', b: '#c2571a', bad: '#b3261e', line: '#e2e2dc' };

  // Draws a marker at the biggest gap
  const gapMarker = { id: 'gapMarker', afterDatasetsDraw(chart) {
    const g = chart.$gap; if (!g) return;
    const { ctx } = chart, x = chart.scales.x.getPixelForValue(g.i);
    const yTop = chart.scales.y.getPixelForValue(g.owed / 1e6), yBot = chart.scales.y.getPixelForValue(g.chip / 1e6);
    ctx.save(); ctx.strokeStyle = C.bad; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yBot); ctx.stroke();
    [yTop, yBot].forEach(y => { ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke(); });
    ctx.fillStyle = C.bad; ctx.font = '600 13px -apple-system, Segoe UI, Roboto, sans-serif';
    const text = `Biggest gap: ${usd(g.shortfall)}`, w = ctx.measureText(text).width;
    const right = x + 10 + w < chart.chartArea.right;
    const tx = right ? x + 8 : x - 8 - w, ty = yTop - 14;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(tx - 4, ty - 13, w + 8, 19);
    ctx.fillStyle = C.bad; ctx.textAlign = 'left'; ctx.fillText(text, tx, ty);
    ctx.restore();
  } };

  const chart = new Chart(document.getElementById('raceChart'), {
    type: 'line', plugins: [gapMarker],
    data: { labels, datasets: [
      { label: 'What the chips are worth', data: [], borderColor: C.a, backgroundColor: C.a, borderWidth: 3, pointRadius: 0, pointHoverRadius: 4 },
      { label: "What's still owed", data: [], borderColor: C.b, backgroundColor: C.b, borderWidth: 3, pointRadius: 0, pointHoverRadius: 4,
        fill: { target: 0, above: 'rgba(179,38,30,0.18)', below: 'rgba(0,0,0,0)' } },
    ] },
    options: { animation: false, responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { boxWidth: 14, usePointStyle: true } },
        tooltip: { callbacks: { title: it => it[0].dataIndex === 0 ? 'Start of loan' : when(it[0].dataIndex),
          label: c => `${c.dataset.label}: $${Math.round(c.parsed.y).toLocaleString('en-US')}M` } } },
      scales: { x: { grid: { color: c => (c.index % 4 === 0 ? '#e3e6eb' : 'rgba(0,0,0,0)'), drawTicks: false }, ticks: { maxRotation: 0, autoSkip: false } },
        y: { beginAtZero: true, grid: { color: C.line }, ticks: { callback: v => '$' + (v / 1000).toFixed(1) + 'B' } } } },
  });

  function render(s) {
    const r = runLoan(DEFAULTS, LOANS.A, SCENARIOS[s]);
    const chips = [r.chip0].concat(r.rows.map(x => x.chip)), owed = [DEFAULTS.loanSize].concat(r.rows.map(x => x.endBal));
    chart.data.datasets[0].data = chips.map(v => v / 1e6);
    chart.data.datasets[1].data = owed.map(v => v / 1e6);
    const worst = r.rows.reduce((a, b) => (b.shortfall > a.shortfall ? b : a));
    const first = r.rows.find(x => x.shortfall > 0), last = r.rows[r.rows.length - 1];
    chart.$gap = worst.shortfall > 0 ? { i: worst.q, owed: worst.endBal, chip: worst.chip, shortfall: worst.shortfall } : null;
    chart.update();

    document.getElementById('scenNote').textContent = NOTES[s];
    document.getElementById('takeaway').innerHTML = first
      ? `<strong>The chips fall behind the loan in ${when(first.q)}.</strong> At the worst point, ${when(worst.q)}, selling every chip would leave the lender <strong>${usd(worst.shortfall)}</strong> short.`
      : `<strong>The chips stay ahead the whole time.</strong> Even at the end they're worth ${usd(last.chip)} against ${usd(last.endBal)} owed, so the lender is always covered.`;
    const stat = (n, l) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`;
    document.getElementById('stats').innerHTML =
      stat(first ? usd(worst.shortfall) : '$0', 'Lender\'s biggest possible loss') +
      stat(first ? when(first.q).replace('year', 'Year') : 'Never', 'When the chips fall behind') +
      stat(`${usd(last.chip)} vs. ${usd(last.endBal)}`, 'Chips worth vs. still owed after 5 years');
  }

  document.querySelectorAll('.scenarios button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.scenarios button').forEach(x => x.classList.toggle('active', x === b));
    render(b.dataset.s);
  }));
  render('base');
})();
