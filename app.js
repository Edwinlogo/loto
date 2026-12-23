let DATA = null;
let currentMode = 'sol'; // 'sol' | 'luna' | 'comparativa'
let sortCol = 'Fecha';
let sortAsc = false;
const charts = {};

const COLORS = {
  sol: { main: '#ffee00', soft: 'rgba(255, 238, 0, 0.78)', border: '#f5c400' },
  luna: { main: '#5d80d5', soft: 'rgba(93, 128, 213, 0.80)', border: '#93c5fd' },
  pos: ['#ffee00', '#38bdf8', '#5d80d5', '#34d399'],
};

Chart.defaults.color = '#bfdbfe';
Chart.defaults.borderColor = 'rgba(93, 128, 213, 0.25)';
Chart.defaults.font.family = 'Raleway, ui-sans-serif, system-ui, sans-serif';

function initAstroStars() {
  const canvas = document.getElementById('astroStars');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let stars = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(75, Math.max(30, Math.floor((w * h) / 22000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.7 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.018,
      gold: Math.random() < 0.35,
    }));
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.phase += s.speed;
      const alpha = 0.2 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.gold ? `rgba(255, 238, 0, ${alpha})` : `rgba(191, 219, 254, ${alpha})`;
      ctx.fill();
    }
    window.requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  window.requestAnimationFrame(frame);
}

const DIAS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function formatFechaLarga(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return isoDate || '';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const diaSemana = DIAS_ES[dt.getUTCDay()];
  const mes = MESES_ES[m - 1];
  return `${diaSemana} ${d} de ${mes} de ${y}`;
}

function quickAnalyze(numero, scope) {
  document.getElementById('inputNumero').value = numero;
  document.getElementById('selectScope').value = scope;
  handleConsult({ preventDefault() {} });
  document.getElementById('secConsultor').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

let seasonScope = 'sol';

function setSeasonScope(scope) {
  seasonScope = scope;
  const active = 'px-3 py-1 rounded-md text-xs font-black bg-astroyellow text-astroblue';
  const inactive = 'px-3 py-1 rounded-md text-xs font-bold text-blue-200 hover:text-astroyellow';
  document.getElementById('btnTempSol').className = scope === 'sol' ? active : inactive;
  document.getElementById('btnTempLuna').className = scope === 'luna' ? active : inactive;
  document.getElementById('btnTempAmbos').className = scope === 'ambos' ? active : inactive;
  renderTemporadas();
}

function renderTemporadas() {
  const grid = document.getElementById('temporadasGrid');
  if (!grid || !DATA || !DATA.temporadas) return;
  const list = DATA.temporadas[seasonScope] || [];
  const analyzeScope = seasonScope === 'ambos' ? 'ambas' : seasonScope;

  grid.innerHTML = list.map((t) => {
    const numsHtml = t.numeros_top.map((item) => {
      const repeated = item.veces > 1;
      const cls = repeated
        ? 'bg-astroyellow text-astroblue font-black border-astroyellow'
        : 'bg-slatebg/90 text-white font-bold border-astrosky/35 hover:border-astroyellow/60';
      return `
        <button
          type="button"
          onclick="quickAnalyze('${item.numero}', '${analyzeScope}')"
          class="px-2.5 py-1 rounded-lg border text-xs font-mono transition-colors ${cls}"
        >${item.numero} <span class="opacity-75">(${item.veces}x)</span></button>
      `;
    }).join('');

    const ult2Html = t.terminaciones_top.map((u) => `
      <span class="px-2 py-0.5 rounded bg-blue-950/90 border border-astrosky/30 text-[11px] font-mono text-blue-100">
        ${u.terminacion} <b class="text-astroyellow">${u.veces}x</b>
      </span>
    `).join('');

    const digHtml = t.digitos_top.map((d) => `
      <span class="text-[11px] font-mono text-blue-200/80">${d.posicion}:<b class="text-white">${d.digito}</b></span>
    `).join('');

    return `
      <div class="astro-card rounded-2xl p-4 flex flex-col justify-between gap-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-black text-white">${t.nombre}</span>
          <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slatebg/90 border border-astrosky/35 text-blue-200">${t.total_sorteos} sorteos</span>
        </div>

        <div>
          <p class="text-[10px] uppercase tracking-wider text-blue-300/70 mb-1.5">Números</p>
          <div class="flex flex-wrap gap-1.5">${numsHtml}</div>
        </div>

        <div>
          <p class="text-[10px] uppercase tracking-wider text-blue-300/70 mb-1.5">Terminaciones (Ult2)</p>
          <div class="flex flex-wrap gap-1.5">${ult2Html}</div>
        </div>

        <div class="flex items-center justify-between border-t border-astrosky/20 pt-2">
          ${digHtml}
        </div>
      </div>
    `;
  }).join('');
}

function toggleRulesMenu() {
  const menu = document.getElementById('rulesMenu');
  if (menu) menu.classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('rulesDropdownWrap');
  const menu = document.getElementById('rulesMenu');
  if (wrap && menu && !wrap.contains(e.target)) {
    menu.classList.add('hidden');
  }
});

function getActiveRules() {
  return {
    freq: document.getElementById('ruleFreq')?.checked ?? true,
    gap: document.getElementById('ruleGap')?.checked ?? true,
    paridad: document.getElementById('ruleParidad')?.checked ?? true,
    rango: document.getElementById('ruleRango')?.checked ?? true,
    suma: document.getElementById('ruleSuma')?.checked ?? true,
    ult2: document.getElementById('ruleUlt2')?.checked ?? true,
  };
}

function onRulesChange() {
  const rules = getActiveRules();
  const count = Object.values(rules).filter(Boolean).length;
  const label = document.getElementById('rulesBtnLabel');
  if (label) label.textContent = `Reglas (${count}/6)`;
  renderPredicciones();
}

function computeTop3Dynamic(sorteos, nombre, rules) {
  const n = sorteos.length;
  const posKeys = ['C1', 'C2', 'C3', 'C4'];

  // 1. Positional distributions (freq & gap)
  const posScores = [];
  for (let i = 0; i < 4; i++) {
    const pos = posKeys[i];
    const emp = [];
    const gap = [];
    for (let d = 0; d < 10; d++) {
      let f = 0;
      let atr = n;
      for (let idx = 0; idx < n; idx++) {
        if (sorteos[idx][pos] === d) {
          if (atr === n) atr = idx;
          f++;
        }
      }
      emp.push((f + 1) / (n + 10));
      gap.push(1 - Math.pow(0.9, atr + 1));
    }
    const sumEmp = emp.reduce((a, b) => a + b, 0);
    const sumGap = gap.reduce((a, b) => a + b, 0);
    const scores = [];
    for (let d = 0; d < 10; d++) {
      if (rules.freq && rules.gap) {
        scores.push(0.60 * (emp[d] / sumEmp) + 0.40 * (gap[d] / sumGap));
      } else if (rules.freq) {
        scores.push(emp[d] / sumEmp);
      } else if (rules.gap) {
        scores.push(gap[d] / sumGap);
      } else {
        scores.push(0.10);
      }
    }
    posScores.push(scores);
  }

  // 2. Paridad, Rango, Suma, Ult2 distributions
  const parCounts = {};
  const ranCounts = {};
  const sumCounts = {};
  const ult2Counts = {};
  const ult2Gap = {};
  for (let idx = 0; idx < n; idx++) {
    const s = sorteos[idx];
    parCounts[s.Paridad] = (parCounts[s.Paridad] || 0) + 1;
    ranCounts[s.Rango] = (ranCounts[s.Rango] || 0) + 1;
    sumCounts[s.Suma] = (sumCounts[s.Suma] || 0) + 1;
    ult2Counts[s.Ult2] = (ult2Counts[s.Ult2] || 0) + 1;
    if (ult2Gap[s.Ult2] === undefined) ult2Gap[s.Ult2] = idx;
  }

  const ult2Scores = {};
  let sumUlt2Gap = 0;
  const ult2GapRaw = {};
  for (let i = 0; i < 100; i++) {
    const u2 = String(i).padStart(2, '0');
    const g = ult2Gap[u2] !== undefined ? ult2Gap[u2] : n;
    const gv = 1 - Math.pow(0.99, g + 1);
    ult2GapRaw[u2] = gv;
    sumUlt2Gap += gv;
  }
  for (let i = 0; i < 100; i++) {
    const u2 = String(i).padStart(2, '0');
    const pFreq = ((ult2Counts[u2] || 0) + 1) / (n + 100);
    const pGap = ult2GapRaw[u2] / sumUlt2Gap;
    ult2Scores[u2] = 0.65 * pFreq + 0.35 * pGap;
  }

  // 3. Candidate pool: top 4 digits per position + top 15 Ult2 paired with top 3 C1/C2
  const topPerPos = posScores.map((sc) =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => sc[b] - sc[a]).slice(0, 4)
  );
  const candidateSet = new Set();
  for (const d1 of topPerPos[0]) {
    for (const d2 of topPerPos[1]) {
      for (const d3 of topPerPos[2]) {
        for (const d4 of topPerPos[3]) {
          candidateSet.add(`${d1}${d2}${d3}${d4}`);
        }
      }
    }
  }
  if (rules.ult2) {
    const topUlt2 = Object.entries(ult2Scores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map((x) => x[0]);
    for (const d1 of topPerPos[0].slice(0, 3)) {
      for (const d2 of topPerPos[1].slice(0, 3)) {
        for (const u2 of topUlt2) {
          candidateSet.add(`${d1}${d2}${u2}`);
        }
      }
    }
  }

  // 4. Score candidates using active rules
  const ranked = [];
  for (const num of candidateSet) {
    const d1 = Number(num[0]);
    const d2 = Number(num[1]);
    const d3 = Number(num[2]);
    const d4 = Number(num[3]);
    const ds = [d1, d2, d3, d4];
    let logScore = 0;

    if (rules.freq || rules.gap) {
      logScore += Math.log(posScores[0][d1]) + Math.log(posScores[1][d2])
        + Math.log(posScores[2][d3]) + Math.log(posScores[3][d4]);
    }
    if (rules.paridad) {
      const pares = ds.filter((d) => d % 2 === 0).length;
      const par = `${pares}P-${4 - pares}I`;
      logScore += Math.log(((parCounts[par] || 0) + 1) / (n + 5));
    }
    if (rules.rango) {
      const bajos = ds.filter((d) => d <= 4).length;
      const ran = `${bajos}B-${4 - bajos}A`;
      logScore += Math.log(((ranCounts[ran] || 0) + 1) / (n + 5));
    }
    if (rules.suma) {
      const sm = d1 + d2 + d3 + d4;
      logScore += Math.log(((sumCounts[sm] || 0) + 1) / (n + 37));
    }
    if (rules.ult2) {
      logScore += Math.log(ult2Scores[num.slice(2, 4)]);
    }

    ranked.push({
      numero: num,
      score: logScore,
      posiciones: ds.map((d, idx) => ({
        posicion: posKeys[idx],
        digito: d,
        probabilidad_pct: +(posScores[idx][d] * 100).toFixed(1),
      })),
    });
  }

  ranked.sort((a, b) => b.score - a.score || a.numero.localeCompare(b.numero));
  return {
    nombre,
    total_sorteos: n,
    opciones: ranked.slice(0, 3),
  };
}

function renderPredicciones() {
  const grid = document.getElementById('prediccionesGrid');
  if (!DATA) return;

  const rules = getActiveRules();
  const anyRule = Object.values(rules).some(Boolean);
  if (!anyRule) {
    grid.innerHTML = '<p class="col-span-full text-center text-xs text-blue-200/75 py-4">Selecciona al menos una regla en el menú para calcular el Top 3.</p>';
    return;
  }

  const ambosSorteos = [...DATA.sol.sorteos, ...DATA.luna.sorteos].sort((a, b) =>
    b.Fecha.localeCompare(a.Fecha) || Number(b.Sorteo) - Number(a.Sorteo)
  );

  const computed = {
    sol: computeTop3Dynamic(DATA.sol.sorteos, 'Astro Sol', rules),
    luna: computeTop3Dynamic(DATA.luna.sorteos, 'Astro Luna', rules),
    ambos: computeTop3Dynamic(ambosSorteos, 'Ambos', rules),
  };

  const configs = [
    {
      key: 'sol',
      scope: 'sol',
      border: 'border-astroyellow/50',
      accent: 'text-astroyellow',
      pill: 'bg-astroyellow/20 text-astroyellow border-astroyellow/40',
      optBtn: 'bg-slatebg/90 hover:bg-blue-900/80 border-astroyellow/35 hover:border-astroyellow',
    },
    {
      key: 'luna',
      scope: 'luna',
      border: 'border-astrosky/60',
      accent: 'text-blue-300',
      pill: 'bg-astrosky/25 text-blue-200 border-astrosky/40',
      optBtn: 'bg-slatebg/90 hover:bg-blue-900/80 border-astrosky/40 hover:border-blue-300',
    },
    {
      key: 'ambos',
      scope: 'ambas',
      border: 'border-astroyellow/35',
      accent: 'text-yellow-200',
      pill: 'bg-blue-500/20 text-yellow-200 border-astroyellow/30',
      optBtn: 'bg-slatebg/90 hover:bg-blue-900/80 border-astroyellow/30 hover:border-astroyellow',
    },
  ];

  grid.innerHTML = configs.map((cfg) => {
    const p = computed[cfg.key];
    if (!p) return '';

    const opcionesHtml = p.opciones.map((opt) => {
      const probsHtml = opt.posiciones.map((pos) => `
        <span class="font-mono text-[11px] font-bold ${cfg.accent}">${pos.probabilidad_pct.toFixed(1)}%</span>
      `).join('');

      return `
        <button
          type="button"
          onclick="quickAnalyze('${opt.numero}', '${cfg.scope}')"
          class="w-full rounded-xl border ${cfg.optBtn} px-3 py-3 text-center transition-all duration-200 hover:scale-[1.02]"
        >
          <span class="block font-mono text-2xl sm:text-3xl font-black tracking-[0.22em] text-white astro-num-glow">${opt.numero}</span>
          <div class="grid grid-cols-4 gap-1 mt-1.5 pt-1.5 border-t border-astrosky/20">
            ${probsHtml}
          </div>
        </button>
      `;
    }).join('');

    return `
      <div class="astro-card rounded-2xl border ${cfg.border} p-5 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <span class="font-black text-sm ${cfg.accent}">${p.nombre}</span>
          <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${cfg.pill}">N = ${p.total_sorteos}</span>
        </div>
        <div class="flex flex-col gap-2.5">
          ${opcionesHtml}
        </div>
      </div>
    `;
  }).join('');
}

async function init() {
  initAstroStars();
  try {
    const res = await fetch('data/astro_stats.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    DATA = await res.json();
    const fechaGen = formatFechaLarga(DATA.metadata.generado_en.slice(0, 10));
    document.getElementById('metaGenerated').textContent = fechaGen;
    renderPredicciones();
    setSeasonScope('sol');
    setMode('sol');
  } catch (err) {
    const banner = document.getElementById('statusBanner');
    banner.textContent = `Error cargando datos (${err.message}).`;
    banner.classList.remove('hidden');
  }
}

function setMode(mode) {
  currentMode = mode;
  document.getElementById('btnTabSol').className = 'px-4 py-1.5 rounded-lg text-sm transition-all duration-300 ' + (mode === 'sol' ? 'tab-active-sol' : 'text-blue-100 hover:text-astroyellow');
  document.getElementById('btnTabLuna').className = 'px-4 py-1.5 rounded-lg text-sm transition-all duration-300 ' + (mode === 'luna' ? 'tab-active-luna' : 'text-blue-100 hover:text-astroyellow');
  document.getElementById('btnTabComp').className = 'px-4 py-1.5 rounded-lg text-sm transition-all duration-300 ' + (mode === 'comparativa' ? 'tab-active-comp' : 'text-blue-100 hover:text-astroyellow');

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
      <div class="astro-card rounded-2xl border-astroyellow/40 p-5">
        <div class="flex items-center justify-between mb-3">
          <span class="text-astroyellow font-black text-base">Astro Sol (N=${s.total_sorteos})</span>
          <span class="font-mono text-xl font-black text-astroblue bg-astroyellow px-3 py-1 rounded-lg">${s.ultimo_sorteo.numero}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-blue-100">
          <div><span class="text-blue-300/70 block">Desde</span>${formatFechaLarga(s.fecha_inicio)}</div>
          <div><span class="text-blue-300/70 block">Hasta</span>${formatFechaLarga(s.fecha_fin)}</div>
          <div><span class="text-blue-300/70 block">Suma prom.</span><b class="text-white">${s.suma_promedio}</b> (teórico 18)</div>
          <div><span class="text-blue-300/70 block">Chi-cuadrado</span><b class="text-emerald-400">${s.chi2_resumen}</b></div>
        </div>
      </div>
      <div class="astro-card rounded-2xl border-astrosky/50 p-5">
        <div class="flex items-center justify-between mb-3">
          <span class="text-blue-300 font-black text-base">Astro Luna (N=${l.total_sorteos})</span>
          <span class="font-mono text-xl font-black text-white bg-astrosky/40 px-3 py-1 rounded-lg">${l.ultimo_sorteo.numero}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-blue-100">
          <div><span class="text-blue-300/70 block">Desde</span>${formatFechaLarga(l.fecha_inicio)}</div>
          <div><span class="text-blue-300/70 block">Hasta</span>${formatFechaLarga(l.fecha_fin)}</div>
          <div><span class="text-blue-300/70 block">Suma prom.</span><b class="text-white">${l.suma_promedio}</b> (teórico 18)</div>
          <div><span class="text-blue-300/70 block">Chi-cuadrado</span><b class="text-emerald-400">${l.chi2_resumen}</b></div>
        </div>
      </div>
    `;
    return;
  }

  const k = DATA[currentMode].kpis;
  const accent = currentMode === 'sol' ? 'text-astroyellow' : 'text-blue-300';
  grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4';
  grid.innerHTML = `
    <div class="astro-card rounded-2xl p-4">
      <p class="text-xs text-blue-200/75">Rango</p>
      <p class="text-xs font-bold text-white mt-1.5">${formatFechaLarga(k.fecha_inicio)}</p>
      <p class="text-xs text-astroyellow font-semibold mt-1">${formatFechaLarga(k.fecha_fin)}</p>
    </div>
    <div class="astro-card rounded-2xl p-4">
      <p class="text-xs text-blue-200/75">Sorteos</p>
      <p class="text-2xl font-black ${accent} mt-1">${k.total_sorteos}</p>
    </div>
    <div class="astro-card rounded-2xl p-4">
      <p class="text-xs text-blue-200/75">Suma prom.</p>
      <p class="text-2xl font-black text-white mt-1">${k.suma_promedio}</p>
      <p class="text-xs text-blue-200/75">Teórico 18.0</p>
    </div>
    <div class="astro-card rounded-2xl p-4">
      <p class="text-xs text-blue-200/75">Último</p>
      <p class="text-2xl font-mono font-black ${accent} astro-num-glow tracking-widest mt-1">${k.ultimo_sorteo.numero}</p>
      <p class="text-[11px] text-blue-200/70 mt-0.5">${formatFechaLarga(k.ultimo_sorteo.fecha)}</p>
    </div>
    <div class="astro-card rounded-2xl p-4">
      <p class="text-xs text-blue-200/75">Chi-cuadrado</p>
      <p class="text-sm font-bold ${k.chi2_normales === 4 ? 'text-emerald-400' : 'text-astroyellow'} mt-1.5">${k.chi2_resumen}</p>
    </div>
  `;
}

function renderSingleCharts() {
  const lot = DATA[currentMode];
  const palette = COLORS[currentMode];
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const esperado = +(lot.kpis.total_sorteos / 10).toFixed(1);

  const freqTitle = document.getElementById('freqChartTitle');
  if (freqTitle) {
    freqTitle.textContent = `Frecuencia por Posición (Esperado: ${esperado})`;
  }

  // 1. Frecuencias C1..C4 con línea de referencia dinámica
  ['C1', 'C2', 'C3', 'C4'].forEach((pos) => {
    const canvasId = `chartFreq${pos}`;
    destroyChart(canvasId);
    const items = lot.frecuencia_por_posicion[pos];
    const counts = items.map((x) => x.Frecuencia);
    const maxCount = Math.max(...counts, esperado);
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
                yMin: esperado,
                yMax: esperado,
                borderColor: '#f43f5e',
                borderWidth: 2,
                borderDash: [6, 4],
                label: {
                  display: true,
                  content: `Esperado (${esperado})`,
                  position: 'end',
                  backgroundColor: 'rgba(244, 63, 94, 0.85)',
                  color: '#fff',
                  font: { size: 10 },
                },
              },
            },
          },
        },
        scales: { y: { beginAtZero: true, suggestedMax: Math.ceil(maxCount * 1.15) } },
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
  const lot = DATA[currentMode];
  const esperado = +(lot.kpis.total_sorteos / 10).toFixed(1);
  const thDiff = document.getElementById('thDiffEsperado');
  if (thDiff) thDiff.textContent = `Dif. vs ${esperado}`;

  const rows = lot.frecuencia_por_posicion[pos];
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

  const total = DATA[currentMode].sorteos.length;
  let rows = [...DATA[currentMode].sorteos];
  if (q) {
    rows = rows.filter((r) =>
      r.Numero.includes(q)
      || r.Fecha.toLowerCase().includes(q)
      || formatFechaLarga(r.Fecha).toLowerCase().includes(q)
      || String(r.Sorteo).includes(q)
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

  document.getElementById('drawsCountLabel').textContent = `Mostrando ${rows.length} de ${total} registros`;
  const accent = currentMode === 'sol' ? 'text-amber-300' : 'text-indigo-300';
  document.getElementById('tbodyDraws').innerHTML = rows.map((r) => `
    <tr class="hover:bg-slate-800/40">
      <td class="py-2 px-3 text-xs text-slate-300 whitespace-nowrap">${formatFechaLarga(r.Fecha)}</td>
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
    const total = lot.kpis.total_sorteos;
    const isSol = key === 'sol';
    const title = isSol ? 'Astro Sol' : 'Astro Luna';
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
          <td class="py-1.5 px-2 text-right font-mono">${info.Frecuencia} / ${total}</td>
          <td class="py-1.5 px-2 text-right font-mono text-slate-300">${info.Porcentaje.toFixed(1)}%</td>
          <td class="py-1.5 px-2 text-right font-mono ${info.Atraso_Actual >= 20 ? 'text-amber-400 font-bold' : 'text-slate-200'}">${info.Atraso_Actual}</td>
        </tr>
      `;
    }).join('');

    const exactHtml = exactMatches.length > 0
      ? `<p class="text-emerald-400 font-semibold text-sm">¡Sí salió ${exactMatches.length} ${exactMatches.length === 1 ? 'vez' : 'veces'}!</p>
         <ul class="mt-1 text-xs text-slate-300 space-y-0.5">${exactMatches.map((m) => `<li>• ${formatFechaLarga(m.Fecha)} (Sorteo #${m.Sorteo})</li>`).join('')}</ul>`
      : `<p class="text-slate-400 text-sm">No ha salido como ganador exacto en los ${total} sorteos analizados.</p>`;

    const ult2Html = ult2Matches.length > 0
      ? `<p class="text-sky-300 font-semibold text-sm">${ult2Matches.length} ${ult2Matches.length === 1 ? 'vez' : 'veces'} (${((ult2Matches.length / total) * 100).toFixed(1)}%)</p>
         <p class="mt-1 text-xs text-slate-400">Fechas: ${ult2Matches.map((m) => `${formatFechaLarga(m.Fecha)} (${m.Numero})`).join(', ')}</p>`
      : `<p class="text-slate-400 text-sm">La terminación <b class="font-mono text-white">${ult2}</b> no ha salido en los ${total} sorteos analizados.</p>`;

    return `
      <div class="rounded-xl border ${borderClass} bg-slate-950/70 p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-white text-base">${title}</h3>
          <span class="font-mono text-lg font-black tracking-widest px-3 py-0.5 rounded-lg ${badgeClass}">${raw}</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="rounded-lg bg-slate-900/80 p-3 border border-slate-800">
            <p class="text-xs uppercase tracking-wider text-slate-400 mb-1">Historial exacto (${total} sorteos)</p>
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
