// BudgetNest chart helpers: small hand-drawn SVG charts, no libraries.
// donutChart(entries, size)  -> an SVG donut with a centre total.
// barsChart(rows, height)    -> grouped income-vs-spending bars with labels.
// progressBar(pct, color)    -> a thin horizontal progress bar (HTML).

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function donutChart(entries, size, centreLabel, centreValue) {
  // entries: [{ label, value, color }] with value > 0.
  const total = entries.reduce(function (sum, e) { return sum + e.value; }, 0);
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 14;
  const inner = r * 0.62;
  const stroke = r - inner;
  let angle = -Math.PI / 2;
  let arcs = '';
  entries.forEach(function (e) {
    const frac = total > 0 ? e.value / total : 0;
    const sweep = frac * Math.PI * 2;
    const large = sweep > Math.PI ? 1 : 0;
    const x1 = cx + r * Math.cos(angle);
    const y1 = cy + r * Math.sin(angle);
    const x2 = cx + r * Math.cos(angle + sweep);
    const y2 = cy + r * Math.sin(angle + sweep);
    if (frac > 0.999) {
      arcs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + e.color + '" stroke-width="' + stroke + '"/>';
    } else if (frac > 0) {
      arcs += '<path d="M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="' + e.color + '" stroke-width="' + stroke + '"/>';
    }
    angle += sweep;
  });
  return '<svg class="donut" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Spending by category chart">' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#e9e2d4" stroke-width="' + stroke + '"/>' +
    arcs +
    '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" class="donut-centre-label">' + esc(centreLabel) + '</text>' +
    '<text x="' + cx + '" y="' + (cy + 22) + '" text-anchor="middle" class="donut-centre-value">' + esc(centreValue) + '</text>' +
    '</svg>';
}

function barsChart(rows, height) {
  // rows: [{ label, income, spending }] — two bars per month.
  const max = Math.max.apply(null, rows.map(function (r) { return Math.max(r.income, r.spending); }).concat([1]));
  const w = 560;
  const h = height;
  const base = h - 28;
  const plotH = base - 14;
  const slot = w / rows.length;
  const barW = Math.min(34, slot / 3.4);
  let svg = '<svg class="bars" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Income versus spending by month">';
  for (let g = 1; g <= 4; g++) {
    const y = base - (plotH * g) / 4;
    svg += '<line x1="0" y1="' + y.toFixed(1) + '" x2="' + w + '" y2="' + y.toFixed(1) + '" class="grid-line"/>';
  }
  rows.forEach(function (r, i) {
    const x = i * slot + slot / 2;
    const ih = (r.income / max) * plotH;
    const sh = (r.spending / max) * plotH;
    svg += '<rect x="' + (x - barW - 3).toFixed(1) + '" y="' + (base - ih).toFixed(1) + '" width="' + barW + '" height="' + ih.toFixed(1) + '" rx="3" fill="#2e6b4f"/>';
    svg += '<rect x="' + (x + 3).toFixed(1) + '" y="' + (base - sh).toFixed(1) + '" width="' + barW + '" height="' + sh.toFixed(1) + '" rx="3" fill="#e8a13c"/>';
    svg += '<text x="' + x.toFixed(1) + '" y="' + (base + 18) + '" text-anchor="middle" class="bar-label">' + esc(r.label) + '</text>';
  });
  svg += '<line x1="0" y1="' + base + '" x2="' + w + '" y2="' + base + '" class="axis-line"/>';
  svg += '</svg>';
  return svg;
}

function progressBar(pct, color) {
  const safe = Math.max(0, Math.min(100, pct));
  return '<div class="progress"><div class="progress-fill" style="width:' + safe.toFixed(1) + '%;background:' + esc(color) + '"></div></div>';
}
