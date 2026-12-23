let DATA = null;
let currentMode = 'sol'; // 'sol' | 'luna' | 'comparativa'
let sortCol = 'Fecha';
let sortAsc = false;
const charts = {};

const COLORS = {
  sol: { main: '#f59e0b', soft: 'rgba(245, 158, 11, 0.72)', border: '#fbbf24' },
  luna: { main: '#6366f1', soft: 'rgba(99, 102, 241, 0.75)', border: '#818cf8' },
  pos: ['#f59e0b', '#38bdf8', '#a78bfa', '#34d399'],
};

Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(51, 65, 85, 0.45)';
Chart.defaults.font.family = 'ui-sans-serif, system-ui, -apple-system, sans-serif';

async function init() {
  try {
    const res = await fetch('data/astro_stats.json');
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar data/astro_stats.json`);
    DATA = await res.json();
    document.getElementById('metaGenerated').textContent = `Actualizado: ${DATA.metadata.generado_en}`;
    setMode('sol');
  } catch (err) {
    const banner = document.getElementById('statusBanner');
    banner.textContent = `Error cargando los datos (${err.message}). Asegúrate de abrir el dashboard mediante un servidor local (ej. python3 -m http.server 8000 --directory web).`;
    banner.classList.remove('hidden');
  }
}

function setMode(mode) {
  currentMode = mode;
  document.getElementById('btnTabSol').className = 'px-4 py-2 rounded-lg text-sm transition-all ' + (mode === 'sol' ? 'tab-active-sol' : 'text-slate-300 hover:text-white');
  document.getElementById('btnTabLuna').className = 'px-4 py-2 rounded-lg text-sm transition-all ' + (mode === 'luna' ? 'tab-active-luna' : 'text-slate-300 hover:text-white');
  document.getElementById('btnTabComp').className = 'px-4 py-2 rounded-lg text-sm transition-all ' + (mode === 'comparativa' ? 'tab-active-comp' : 'text-slate-300 hover:text-white');

  const isComp = mode === 'comparativa';
  document.getElementById('secChartsSingle').classList.toggle('hidden', isComp);
  document.getElementById('secChartsComp').classList.toggle('hidden', !isComp);
  document.getElementById('secStatsTables').classList.toggle('hidden', isComp);
  document.getElementById('secDrawsTable').classList.toggle('hidden', isComp);

  renderKPIs();
  if (isComp) {
    renderComparativeCharts();
  } else {
    renderSingleCharts();
    renderChi2Table();
    renderFreqTable();
    renderDrawsTable();
  }
}

function destroyChart(id) {
  if (charts[id]) {
    charts[id].destroy();
    delete charts[id];
  }
}

function renderKPIs() {
  const grid = document.getElementById('kpiGrid');
  if (currentMode === 'comparativa') {
    const s = DATA.sol.kpis;
    const l = DATA.luna.kpis;
    grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';
    grid.innerHTML = `
      <div class="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-5">
        <div class="flex items-center justify-between mb-3">
          <span class="text-amber-400 font-bold text-base">☀️ Astro Sol (N=${s.total_sorteos})</span>
          <span class="font-mono text-xl font-black text-white bg-amber-500/20 px-3 py-1 rounded-lg">${s.ultimo_sorteo.numero}</span>
        </div>
        <div class="grid grid-cols-2 gap-3 text-xs text-slate-300">
          <div><span class="text-slate-500 block">Rango de fechas</span>${s.fecha_inicio} → ${s.fecha_fin}</div>
          <div><span class="text-slate-500 block">Suma promedio</span><b class="text-white">${s.suma_promedio}</b> (teórico 18)</div>
          <div class="col-span-2"><span class="text-slate-500 block">Chi-cuadrado (C1–C4)</span><b class="text-emerald-400">${s.chi2_resumen}</b></div>
        </div>
      </div>
      <div class="rounded-2xl border border-indigo-500/30 bg-slate-900/70 p-5">
        <div class="flex items-center justify-between mb-3">
          <span class="text-indigo-400 font-bold text-base">🌙 Astro Luna (N=${l.total_sorteos})</span>
          <span class="font-mono text-xl font-black text-white bg-indigo-500/20 px-3 py-1 rounded-lg">${l.ultimo_sorteo.numero}</span>
        </div>
        <div class="grid grid-cols-2 gap-3 text-xs text-slate-300">
          <div><span class="text-slate-500 block">Rango de fechas</span>${l.fecha_inicio} → ${l.fecha_fin}</div>
          <div><span class="text-slate-500 block">Suma promedio</span><b class="text-white">${l.suma_promedio}</b> (teórico 18)</div>
          <div class="col-span-2"><span class="text-slate-500 block">Chi-cuadrado (C1–C4)</span><b class="text-emerald-400">${l.chi2_resumen}</b></div>
        </div>
      </div>
    `;
    return;
  }

  const k = DATA[currentMode].kpis;
  const accent = currentMode === 'sol' ? 'text-amber-400' : 'text-indigo-400';
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4';
  grid.innerHTML = `
    <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <p class="text-xs text-slate-400">Rango de fechas</p>
      <p class="text-sm font-semibold text-white mt-1">${k.fecha_inicio}</p>
      <p class="text-xs text-slate-400">hasta <span class="text-slate-200 font-medium">${k.fecha_fin}</span></p>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <p class="text-xs text-slate-400">Total analizado</p>
      <p class="text-2xl font-bold ${accent} mt-1">${k.total_sorteos}</p>
      <p class="text-xs text-slate-400">sorteos reales</p>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <p class="text-xs text-slate-400">Promedio de Suma</p>
      <p class="text-2xl font-bold text-white mt-1">${k.suma_promedio}</p>
      <p class="text-xs text-slate-400">vs. teórico <span class="text-slate-200">18.0</span></p>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <p class="text-xs text-slate-400">Último ganador</p>
      <p class="text-2xl font-mono font-black ${accent} tracking-widest mt-1">${k.ultimo_sorteo.numero}</p>
      <p class="text-xs text-slate-400">Sorteo #${k.ultimo_sorteo.sorteo} (${k.ultimo_sorteo.fecha})</p>
    </div>
    <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <p class="text-xs text-slate-400">Chi-cuadrado (C1–C4)</p>
      <p class="text-sm font-semibold ${k.chi2_normales === 4 ? 'text-emerald-400' : 'text-amber-400'} mt-1.5">${k.chi2_resumen}</p>
      <p class="text-xs text-slate-400 mt-1">Nivel α = 0.05</p>
    </div>
  `;
}

function renderSingleCharts() {
  const lot = DATA[currentMode];
  const palette = COLORS[currentMode];
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  // 1. Frecuencias C1..C4 con línea de referencia en 20
  ['C1', 'C2', 'C3', 'C4'].forEach((pos) => {
    const canvasId = `chartFreq${pos}`;
    destroyChart(canvasId);
    const items = lot.frecuencia_por_posicion[pos];
    const counts = items.map((x) => x.Frecuencia);
    charts[canvasId] = new Chart(document.getElementById(canvasId), {
      type: 'bar',
      data: {
        labels: digits,
        datasets: [{
          label: 'Frecuencia',
          data: counts,
          backgroundColor: palette.soft,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          annotation: {
            annotations: {
              expectedLine: {
                type: 'line',
                yMin: 20,
                yMax: 20,
                borderColor: '#f43f5e',
                borderWidth: 2,
                borderDash: [6, 4],
                label: {
                  display: true,
                  content: 'Esperado (20)',
                  position: 'end',
                  backgroundColor: 'rgba(244, 63, 94, 0.85)',
                  color: '#fff',
                  font: { size: 10 },
                },
              },
            },
          },
        },
        scales: { y: { beginAtZero: true, suggestedMax: 32 } },
      },
    });
  });

  // 2. Atrasos (Gaps) por dígito y posición
  destroyChart('chartGaps');
  charts.chartGaps = new Chart(document.getElementById('chartGaps'), {
    type: 'bar',
    data: {
      labels: digits,
      datasets: ['C1', 'C2', 'C3', 'C4'].map((pos, idx) => ({
        label: pos,
        data: lot.frecuencia_por_posicion[pos].map((x) => x.Atraso_Actual),
        backgroundColor: COLORS.pos[idx],
        borderRadius: 4,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'top' } },
      scales: { y: { beginAtZero: true, title: { display: true, text: 'Sorteos sin salir' } } },
    },
  });

  // 3. Histograma de Suma
  destroyChart('chartSuma');
  charts.chartSuma = new Chart(document.getElementById('chartSuma'), {
    type: 'bar',
    data: {
      labels: lot.suma_dist.map((x) => String(x.Suma)),
      datasets: [{
        label: 'Sorteos',
        data: lot.suma_dist.map((x) => x.Frecuencia),
        backgroundColor: palette.soft,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } },
    },
  });

  // 4. Paridad
  destroyChart('chartParidad');
  charts.chartParidad = new Chart(document.getElementById('chartParidad'), {
    type: 'bar',
    data: {
      labels: lot.paridad_dist.map((x) => x.Patron),
      datasets: [{
        label: 'Frecuencia',
        data: lot.paridad_dist.map((x) => x.Frecuencia),
        backgroundColor: ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f87171'],
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } },
    },
  });

  // 5. Rango
  destroyChart('chartRango');
  charts.chartRango = new Chart(document.getElementById('chartRango'), {
    type: 'bar',
    data: {
      labels: lot.rango_dist.map((x) => x.Patron),
      datasets: [{
        label: 'Frecuencia',
        data: lot.rango_dist.map((x) => x.Frecuencia),
        backgroundColor: ['#a78bfa', '#60a5fa', '#2dd4bf', '#f59e0b', '#fb7185'],
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } },
    },
  });

  // 6. Top 15 Terminaciones (Ult2)
  destroyChart('chartUlt2');
  const top15 = lot.ult2.slice(0, 15);
  charts.chartUlt2 = new Chart(document.getElementById('chartUlt2'), {
    type: 'bar',
    data: {
      labels: top15.map((x) => x.Terminacion),
      datasets: [{
        label: 'Apariciones',
        data: top15.map((x) => x.Frecuencia),
        backgroundColor: palette.soft,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
    },
  });
}

function renderComparativeCharts() {
  const sol = DATA.sol;
  const luna = DATA.luna;

  // Suma comparativa
  const allSums = Array.from(new Set([
    ...sol.suma_dist.map((x) => x.Suma),
    ...luna.suma_dist.map((x) => x.Suma),
  ])).sort((a, b) => a - b);
  const solSumMap = Object.fromEntries(sol.suma_dist.map((x) => [x.Suma, x.Frecuencia]));
  const lunaSumMap = Object.fromEntries(luna.suma_dist.map((x) => [x.Suma, x.Frecuencia]));

  destroyChart('chartCompSuma');
  charts.chartCompSuma = new Chart(document.getElementById('chartCompSuma'), {
    type: 'line',
    data: {
      labels: allSums.map(String),
      datasets: [
        { label: 'Astro Sol', data: allSums.map((s) => solSumMap[s] || 0), borderColor: COLORS.sol.main, backgroundColor: 'rgba(245,158,11,0.15)', tension: 0.3, fill: true },
        { label: 'Astro Luna', data: allSums.map((s) => lunaSumMap[s] || 0), borderColor: COLORS.luna.main, backgroundColor: 'rgba(99,102,241,0.15)', tension: 0.3, fill: true },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });

  // Paridad comparativa
  destroyChart('chartCompParidad');
  charts.chartCompParidad = new Chart(document.getElementById('chartCompParidad'), {
    type: 'bar',
    data: {
      labels: sol.paridad_dist.map((x) => x.Patron),
      datasets: [
        { label: 'Astro Sol', data: sol.paridad_dist.map((x) => x.Frecuencia), backgroundColor: COLORS.sol.soft, borderRadius: 4 },
        { label: 'Astro Luna', data: luna.paridad_dist.map((x) => x.Frecuencia), backgroundColor: COLORS.luna.soft, borderRadius: 4 },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });

  // Rango comparativo
  destroyChart('chartCompRango');
  charts.chartCompRango = new Chart(document.getElementById('chartCompRango'), {
    type: 'bar',
    data: {
      labels: sol.rango_dist.map((x) => x.Patron),
      datasets: [
        { label: 'Astro Sol', data: sol.rango_dist.map((x) => x.Frecuencia), backgroundColor: COLORS.sol.soft, borderRadius: 4 },
        { label: 'Astro Luna', data: luna.rango_dist.map((x) => x.Frecuencia), backgroundColor: COLORS.luna.soft, borderRadius: 4 },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });

  // Chi2 p-values comparativos
  destroyChart('chartCompChi2');
  charts.chartCompChi2 = new Chart(document.getElementById('chartCompChi2'), {
    type: 'bar',
    data: {
      labels: ['C1', 'C2', 'C3', 'C4'],
      datasets: [
        { label: 'Astro Sol (p-value)', data: sol.chi2.map((x) => x.P_Value), backgroundColor: COLORS.sol.soft, borderRadius: 4 },
        { label: 'Astro Luna (p-value)', data: luna.chi2.map((x) => x.P_Value), backgroundColor: COLORS.luna.soft, borderRadius: 4 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        annotation: {
          annotations: {
            alphaLine: {
              type: 'line',
              yMin: 0.05,
              yMax: 0.05,
              borderColor: '#f43f5e',
              borderWidth: 2,
              borderDash: [5, 5],
              label: { display: true, content: 'α = 0.05', position: 'end', backgroundColor: '#f43f5e', color: '#fff', font: { size: 10 } },
            },
          },
        },
      },
      scales: { y: { beginAtZero: true, max: 1 } },
    },
  });
}

function renderChi2Table() {
  const rows = DATA[currentMode].chi2;
  document.getElementById('tbodyChi2').innerHTML = rows.map((r) => {
    const isNormal = r.Interpretacion === 'Normal';
    const badge = isNormal
      ? '<span class="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300">Normal</span>'
      : '<span class="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/20 text-rose-300">Desviación significativa</span>';
    return `
      <tr class="hover:bg-slate-800/40">
        <td class="py-2.5 px-3 font-medium text-white">${r.Descripcion}</td>
        <td class="py-2.5 px-3 text-right font-mono">${r.Chi2_Estadistico.toFixed(4)}</td>
        <td class="py-2.5 px-3 text-right font-mono">${r.P_Value.toFixed(4)}</td>
        <td class="py-2.5 px-3 text-center">${badge}</td>
      </tr>
    `;
  }).join('');
}

function renderFreqTable() {
  const pos = document.getElementById('selectPosTable').value;
  const rows = DATA[currentMode].frecuencia_por_posicion[pos];
  document.getElementById('tbodyFreq').innerHTML = rows.map((r) => {
    const diffClass = r.Diferencia > 0 ? 'text-emerald-400' : (r.Diferencia < 0 ? 'text-rose-400' : 'text-slate-400');
    const diffSign = r.Diferencia > 0 ? '+' : '';
    return `
      <tr class="hover:bg-slate-800/40">
        <td class="py-2 px-3 text-center font-mono font-bold text-white">${r.Digito}</td>
        <td class="py-2 px-3 text-right font-mono">${r.Frecuencia}</td>
        <td class="py-2 px-3 text-right font-mono text-slate-300">${r.Porcentaje.toFixed(1)}%</td>
        <td class="py-2 px-3 text-right font-mono ${diffClass}">${diffSign}${r.Diferencia}</td>
        <td class="py-2 px-3 text-right font-mono ${r.Atraso_Actual >= 20 ? 'text-amber-400 font-bold' : 'text-slate-200'}">${r.Atraso_Actual}</td>
      </tr>
    `;
  }).join('');
}

function sortDraws(col) {
  if (sortCol === col) {
    sortAsc = !sortAsc;
  } else {
    sortCol = col;
    sortAsc = col === 'Numero' || col === 'Ult2';
  }
  renderDrawsTable();
}

function renderDrawsTable() {
  const q = document.getElementById('filterSearch').value.trim().toLowerCase();
  const u2 = document.getElementById('filterUlt2').value.trim();
  const par = document.getElementById('filterParidad').value;

  let rows = [...DATA[currentMode].sorteos];
  if (q) {
    rows = rows.filter((r) =>
      r.Numero.includes(q) || r.Fecha.toLowerCase().includes(q) || String(r.Sorteo).includes(q)
    );
  }
  if (u2) {
    rows = rows.filter((r) => r.Ult2.includes(u2));
  }
  if (par) {
    rows = rows.filter((r) => r.Paridad === par);
  }

  rows.sort((a, b) => {
    let va = a[sortCol];
    let vb = b[sortCol];
    if (sortCol === 'Suma' || sortCol === 'Sorteo') {
      va = Number(va);
      vb = Number(vb);
    }
    if (va < vb) return sortAsc ? -1 : 1;
    if (va > vb) return sortAsc ? 1 : -1;
    return 0;
  });

  document.getElementById('drawsCountLabel').textContent = `Mostrando ${rows.length} de 200 registros`;
  const accent = currentMode === 'sol' ? 'text-amber-300' : 'text-indigo-300';
  document.getElementById('tbodyDraws').innerHTML = rows.map((r) => `
    <tr class="hover:bg-slate-800/40">
      <td class="py-2 px-3 font-mono text-xs text-slate-300">${r.Fecha}</td>
      <td class="py-2 px-3 font-mono text-xs text-slate-400">${r.Sorteo}</td>
      <td class="py-2 px-3 text-center font-mono font-bold text-base tracking-widest ${accent}">${r.Numero}</td>
      <td class="py-2 px-2 text-center font-mono text-slate-300">${r.C1}</td>
      <td class="py-2 px-2 text-center font-mono text-slate-300">${r.C2}</td>
      <td class="py-2 px-2 text-center font-mono text-slate-300">${r.C3}</td>
      <td class="py-2 px-2 text-center font-mono text-slate-300">${r.C4}</td>
      <td class="py-2 px-3 text-center font-mono font-semibold text-sky-300">${r.Ult2}</td>
      <td class="py-2 px-3 text-right font-mono text-white">${r.Suma}</td>
      <td class="py-2 px-3 text-center text-xs"><span class="px-2 py-0.5 rounded bg-slate-800 text-slate-200">${r.Paridad}</span></td>
      <td class="py-2 px-3 text-center text-xs"><span class="px-2 py-0.5 rounded bg-slate-800 text-slate-200">${r.Rango}</span></td>
    </tr>
  `).join('');
}

// Consultor interactivo de un número de 4 cifras
function handleConsult(event) {
  event.preventDefault();
  const raw = document.getElementById('inputNumero').value.trim();
  const scope = document.getElementById('selectScope').value;
  const errEl = document.getElementById('consultorError');
  const resEl = document.getElementById('consultorResult');

  if (!/^\d{4}$/.test(raw)) {
    errEl.textContent = 'Ingresa exactamente 4 dígitos numéricos (ej. 0318, 0042, 9914).';
    errEl.classList.remove('hidden');
    resEl.classList.add('hidden');
    return;
  }

  errEl.classList.add('hidden');
  const digits = raw.split('').map(Number);
  const ult2 = raw.slice(2, 4);
  const suma = digits.reduce((a, b) => a + b, 0);
  const pares = digits.filter((d) => d % 2 === 0).length;
  const paridad = `${pares}P-${4 - pares}I`;
  const bajos = digits.filter((d) => d <= 4).length;
  const rango = `${bajos}B-${4 - bajos}A`;

  const targets = scope === 'ambas' ? ['sol', 'luna'] : [scope];
  const cardsHtml = targets.map((key) => {
    const lot = DATA[key];
    const isSol = key === 'sol';
    const title = isSol ? '☀️ Astro Sol' : '🌙 Astro Luna';
    const borderClass = isSol ? 'border-amber-500/40' : 'border-indigo-500/40';
    const badgeClass = isSol ? 'bg-amber-500/20 text-amber-300' : 'bg-indigo-500/20 text-indigo-300';

    const exactMatches = lot.sorteos.filter((s) => s.Numero === raw);
    const ult2Matches = lot.sorteos.filter((s) => s.Ult2 === ult2);
    const parItem = lot.paridad_dist.find((p) => p.Patron === paridad) || { Frecuencia: 0, Porcentaje: 0 };
    const ranItem = lot.rango_dist.find((r) => r.Patron === rango) || { Frecuencia: 0, Porcentaje: 0 };

    const posRows = ['C1', 'C2', 'C3', 'C4'].map((pos, idx) => {
      const d = digits[idx];
      const info = lot.frecuencia_por_posicion[pos].find((x) => x.Digito === d);
      return `
        <tr class="border-t border-slate-800/70">
          <td class="py-1.5 px-2 font-medium text-slate-300">${pos}</td>
          <td class="py-1.5 px-2 text-center font-mono font-bold text-white">${d}</td>
          <td class="py-1.5 px-2 text-right font-mono">${info.Frecuencia} / 200</td>
          <td class="py-1.5 px-2 text-right font-mono text-slate-300">${info.Porcentaje.toFixed(1)}%</td>
          <td class="py-1.5 px-2 text-right font-mono ${info.Atraso_Actual >= 20 ? 'text-amber-400 font-bold' : 'text-slate-200'}">${info.Atraso_Actual}</td>
        </tr>
      `;
    }).join('');

    const exactHtml = exactMatches.length > 0
      ? `<p class="text-emerald-400 font-semibold text-sm">¡Sí salió ${exactMatches.length} ${exactMatches.length === 1 ? 'vez' : 'veces'}!</p>
         <ul class="mt-1 text-xs text-slate-300 space-y-0.5">${exactMatches.map((m) => `<li>• ${m.Fecha} (Sorteo #${m.Sorteo})</li>`).join('')}</ul>`
      : `<p class="text-slate-400 text-sm">No ha salido como ganador exacto en los últimos 200 sorteos.</p>`;

    const ult2Html = ult2Matches.length > 0
      ? `<p class="text-sky-300 font-semibold text-sm">${ult2Matches.length} ${ult2Matches.length === 1 ? 'vez' : 'veces'} (${(ult2Matches.length / 2).toFixed(1)}%)</p>
         <p class="mt-1 text-xs text-slate-400">Fechas: ${ult2Matches.map((m) => `${m.Fecha} (${m.Numero})`).join(', ')}</p>`
      : `<p class="text-slate-400 text-sm">La terminación <b class="font-mono text-white">${ult2}</b> no ha salido en los últimos 200 sorteos.</p>`;

    return `
      <div class="rounded-xl border ${borderClass} bg-slate-950/70 p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-white text-base">${title}</h3>
          <span class="font-mono text-lg font-black tracking-widest px-3 py-0.5 rounded-lg ${badgeClass}">${raw}</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="rounded-lg bg-slate-900/80 p-3 border border-slate-800">
            <p class="text-xs uppercase tracking-wider text-slate-400 mb-1">Historial exacto (200 sorteos)</p>
            ${exactHtml}
          </div>
          <div class="rounded-lg bg-slate-900/80 p-3 border border-slate-800">
            <p class="text-xs uppercase tracking-wider text-slate-400 mb-1">Historial de terminación (${ult2})</p>
            ${ult2Html}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="rounded-lg bg-slate-900/80 p-3 border border-slate-800 overflow-x-auto">
            <p class="text-xs uppercase tracking-wider text-slate-400 mb-2">Desglose por posición (C1–C4)</p>
            <table class="w-full text-xs">
              <thead class="text-slate-400">
                <tr>
                  <th class="py-1 px-2 text-left">Pos</th>
                  <th class="py-1 px-2 text-center">Dígito</th>
                  <th class="py-1 px-2 text-right">Frec.</th>
                  <th class="py-1 px-2 text-right">%</th>
                  <th class="py-1 px-2 text-right">Atraso</th>
                </tr>
              </thead>
              <tbody>${posRows}</tbody>
            </table>
          </div>

          <div class="rounded-lg bg-slate-900/80 p-3 border border-slate-800 space-y-2 text-xs">
            <p class="text-xs uppercase tracking-wider text-slate-400 mb-1">Perfil del número</p>
            <div class="flex justify-between py-1 border-b border-slate-800/70">
              <span class="text-slate-400">Suma de cifras:</span>
              <span class="font-mono text-white font-semibold">${suma} <span class="text-slate-400 font-normal">(Prom. real: ${lot.suma_stats.promedio} | Teórico: 18)</span></span>
            </div>
            <div class="flex justify-between py-1 border-b border-slate-800/70">
              <span class="text-slate-400">Patrón de Paridad:</span>
              <span class="font-mono text-white font-semibold">${paridad} <span class="text-slate-400 font-normal">(${parItem.Frecuencia} sorteos · ${parItem.Porcentaje}%)</span></span>
            </div>
            <div class="flex justify-between py-1">
              <span class="text-slate-400">Patrón de Rango (0–4 / 5–9):</span>
              <span class="font-mono text-white font-semibold">${rango} <span class="text-slate-400 font-normal">(${ranItem.Frecuencia} sorteos · ${ranItem.Porcentaje}%)</span></span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  resEl.innerHTML = cardsHtml;
  resEl.classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', init);
