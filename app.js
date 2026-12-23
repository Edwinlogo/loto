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
let seasonPeriod = 'mes'; // 'semana' | 'mes' | 'anio' | 'rango'

function updateSeasonButtons() {
  const isLight = seasonScope === 'sol' || seasonScope === 'ambos';
  const active = isLight
    ? 'px-3 py-1 rounded-md text-xs font-black bg-astroblue text-astroyellow'
    : 'px-3 py-1 rounded-md text-xs font-black bg-astroyellow text-astroblue';
  const inactive = isLight
    ? 'px-3 py-1 rounded-md text-xs font-bold text-astroblue/75 hover:text-astroblue'
    : 'px-3 py-1 rounded-md text-xs font-bold text-blue-200 hover:text-astroyellow';

  document.getElementById('btnTempSol').className = seasonScope === 'sol' ? active : inactive;
  document.getElementById('btnTempLuna').className = seasonScope === 'luna' ? active : inactive;
  document.getElementById('btnTempAmbos').className = seasonScope === 'ambos' ? active : inactive;

  document.getElementById('btnPerSemana').className = seasonPeriod === 'semana' ? active : inactive;
  document.getElementById('btnPerMes').className = seasonPeriod === 'mes' ? active : inactive;
  document.getElementById('btnPerAnio').className = seasonPeriod === 'anio' ? active : inactive;
  document.getElementById('btnPerRango').className = seasonPeriod === 'rango' ? active : inactive;
}

function setSeasonScope(scope) {
  seasonScope = scope;
  updateSeasonButtons();
  renderTemporadas();
}

function setSeasonPeriod(period) {
  seasonPeriod = period;
  updateSeasonButtons();
  document.getElementById('seasonRangeWrap').classList.toggle('hidden', period !== 'rango');
  renderTemporadas();
}

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function renderTemporadas() {
  const sec = document.getElementById('secTemporadas');
  const grid = document.getElementById('temporadasGrid');
  if (!grid || !DATA) return;

  const isSol = seasonScope === 'sol';
  const isAmbos = seasonScope === 'ambos';
  const isLight = isSol || isAmbos;

  if (sec) {
    sec.className = isSol
      ? 'astro-fade-up rounded-2xl border-2 border-[#d4b000] bg-gradient-to-br from-[#ffee00] to-[#f5c400] text-astroblue p-5 shadow-xl transition-colors duration-300'
      : isAmbos
        ? 'astro-fade-up rounded-2xl border border-slate-200 bg-white text-astroblue p-5 shadow-xl transition-colors duration-300'
        : 'astro-fade-up rounded-2xl border border-astrosky/45 bg-cardbg/85 text-white p-5 shadow-xl shadow-blue-950/50 transition-colors duration-300';
    const titleEl = sec.querySelector('h2');
    if (titleEl) titleEl.className = `text-base sm:text-lg font-black ${isLight ? 'text-astroblue' : 'text-white'}`;
    sec.querySelectorAll('.inline-flex').forEach((el) => {
      el.className = isLight
        ? 'inline-flex rounded-lg bg-astroblue/10 p-1 border border-astroblue/20'
        : 'inline-flex rounded-lg bg-slatebg/90 p-1 border border-astrosky/35';
    });
  }

  const base = isSol
    ? DATA.sol.sorteos
    : (seasonScope === 'luna' ? DATA.luna.sorteos : [...DATA.sol.sorteos, ...DATA.luna.sorteos]);

  if (!base.length) {
    grid.innerHTML = '';
    return;
  }

  const maxDate = base.reduce((acc, s) => (s.Fecha > acc ? s.Fecha : acc), base[0].Fecha);
  let filtered = base;

  if (seasonPeriod === 'semana') {
    const cutoff = shiftIsoDate(maxDate, -6);
    filtered = base.filter((s) => s.Fecha >= cutoff);
  } else if (seasonPeriod === 'mes') {
    const cutoff = shiftIsoDate(maxDate, -29);
    filtered = base.filter((s) => s.Fecha >= cutoff);
  } else if (seasonPeriod === 'rango') {
    const fromVal = document.getElementById('seasonFrom')?.value || '';
    const toVal = document.getElementById('seasonTo')?.value || '';
    filtered = base.filter((s) => (!fromVal || s.Fecha >= fromVal) && (!toVal || s.Fecha <= toVal));
    const sumEl = document.getElementById('seasonRangeSummary');
    if (sumEl) sumEl.textContent = `${filtered.length} sorteos`;
  }

  if (!filtered.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-xs ${isLight ? 'text-astroblue/75' : 'text-blue-200/75'} py-4">Sin sorteos en el periodo seleccionado.</p>`;
    return;
  }

  const countMap = (extract) => {
    const map = {};
    for (const s of filtered) {
      const k = extract(s);
      map[k] = (map[k] || 0) + 1;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8);
  };

  const top4 = countMap((s) => s.Numero);
  const top3 = countMap((s) => s.Numero.slice(1, 4));
  const top2 = countMap((s) => s.Ult2);
  const analyzeScope = isAmbos ? 'ambas' : seasonScope;

  const categories = [
    { title: '4 Cifras', items: top4, clickable: true },
    { title: 'Últimas 3', items: top3, clickable: false },
    { title: 'Últimas 2', items: top2, clickable: false },
  ];

  const cardCls = isSol
    ? 'rounded-2xl border border-astroblue/20 bg-white/55 backdrop-blur-sm p-4 flex flex-col gap-3 transition-transform duration-300 hover:-translate-y-1'
    : isAmbos
      ? 'rounded-2xl border border-blue-900/15 bg-slate-50 p-4 flex flex-col gap-3 transition-transform duration-300 hover:-translate-y-1'
      : 'astro-card rounded-2xl p-4 flex flex-col gap-3';
  const catTitleCls = isLight ? 'text-sm font-black text-astroblue' : 'text-sm font-black text-white';
  const countPillCls = isLight
    ? 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-astroblue/10 border border-astroblue/20 text-astroblue'
    : 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-slatebg/90 border border-astrosky/35 text-blue-200';

  grid.innerHTML = categories.map((cat) => {
    const itemsHtml = cat.items.map(([val, cnt]) => {
      const repeated = cnt > 1;
      const cls = isLight
        ? (repeated
          ? 'bg-astroblue text-astroyellow font-black border-astroblue'
          : 'bg-white text-astroblue font-bold border-astroblue/25 hover:border-astroblue')
        : (repeated
          ? 'bg-astroyellow text-astroblue font-black border-astroyellow'
          : 'bg-slatebg/90 text-white font-bold border-astrosky/35 hover:border-astroyellow/60');
      if (cat.clickable) {
        return `
          <button
            type="button"
            onclick="quickAnalyze('${val}', '${analyzeScope}')"
            class="px-3 py-1.5 rounded-lg border text-xs font-mono tracking-wider transition-colors ${cls}"
          >${val} <span class="opacity-75">(${cnt}x)</span></button>
        `;
      }
      return `
        <span class="px-3 py-1.5 rounded-lg border text-xs font-mono tracking-wider ${cls}">
          ${val} <span class="opacity-75">(${cnt}x)</span>
        </span>
      `;
    }).join('');

    return `
      <div class="${cardCls}">
        <div class="flex items-center justify-between gap-2">
          <span class="${catTitleCls}">${cat.title}</span>
          <span class="${countPillCls}">${filtered.length} sorteos</span>
        </div>
        <div class="flex flex-wrap gap-2">${itemsHtml}</div>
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
      card: 'rounded-2xl border-2 border-[#d4b000] bg-gradient-to-b from-[#ffee00] to-[#f5c400] text-astroblue shadow-xl transition-transform duration-300 hover:-translate-y-1',
      title: 'text-astroblue',
      pill: 'bg-astroblue text-astroyellow border-astroblue',
      optBtn: 'bg-white/60 hover:bg-white/85 border-astroblue/20 hover:border-astroblue',
      digit: 'text-astroblue',
      pct: 'text-astronav',
    },
    {
      key: 'luna',
      scope: 'luna',
      card: 'astro-card rounded-2xl border-astrosky/60',
      title: 'text-blue-200',
      pill: 'bg-astrosky/25 text-blue-200 border-astrosky/40',
      optBtn: 'bg-slatebg/90 hover:bg-blue-900/80 border-astrosky/40 hover:border-blue-300',
      digit: 'text-white astro-num-glow',
      pct: 'text-blue-300',
    },
    {
      key: 'ambos',
      scope: 'ambas',
      card: 'rounded-2xl border border-slate-200 bg-white text-astroblue shadow-xl transition-transform duration-300 hover:-translate-y-1',
      title: 'text-astroblue',
      pill: 'bg-astroblue/10 text-astroblue border-astroblue/20',
      optBtn: 'bg-slate-50 hover:bg-blue-50 border-blue-900/15 hover:border-astroblue',
      digit: 'text-astroblue',
      pct: 'text-blue-700',
    },
  ];

  grid.innerHTML = configs.map((cfg) => {
    const p = computed[cfg.key];
    if (!p) return '';

    const opcionesHtml = p.opciones.map((opt) => {
      const colsHtml = opt.posiciones.map((pos) => `
        <div class="flex flex-col items-center justify-center">
          <span class="font-mono text-2xl sm:text-3xl font-black ${cfg.digit} leading-none">${pos.digito}</span>
          <span class="font-mono text-[11px] font-bold ${cfg.pct} mt-1.5">${pos.probabilidad_pct.toFixed(1)}%</span>
        </div>
      `).join('');

      return `
        <button
          type="button"
          onclick="quickAnalyze('${opt.numero}', '${cfg.scope}')"
          class="w-full rounded-xl border ${cfg.optBtn} px-4 py-3.5 text-center transition-all duration-200 hover:scale-[1.02]"
        >
          <div class="grid grid-cols-4 gap-3">
            ${colsHtml}
          </div>
        </button>
      `;
    }).join('');

    return `
      <div class="${cfg.card} p-5 flex flex-col gap-3.5">
        <div class="flex items-center justify-between gap-2">
          <span class="font-black text-sm ${cfg.title}">${p.nombre}</span>
          <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${cfg.pill}">N = ${p.total_sorteos}</span>
        </div>
        <div class="flex flex-col gap-3">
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

    const fromInput = document.getElementById('seasonFrom');
    const toInput = document.getElementById('seasonTo');
    if (fromInput && toInput) {
      fromInput.value = DATA.sol.kpis.fecha_inicio;
      toInput.value = DATA.sol.kpis.fecha_fin;
    }

    renderPredicciones();
    renderKPIs();
    setSeasonPeriod('mes');
    setSeasonScope('sol');
    renderAllCharts();
    renderChi2Table();
    renderFreqTable();
    renderDrawsTable();
  } catch (err) {
    const banner = document.getElementById('statusBanner');
    banner.textContent = `Error cargando datos (${err.message}).`;
    banner.classList.remove('hidden');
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
  const s = DATA.sol.kpis.ultimo_sorteo;
  const l = DATA.luna.kpis.ultimo_sorteo;
  grid.innerHTML = `
    <div class="rounded-2xl border-2 border-[#d4b000] bg-gradient-to-br from-[#ffee00] to-[#f5c400] text-astroblue p-5 flex items-center justify-between gap-4 shadow-xl transition-transform duration-300 hover:-translate-y-1">
      <div>
        <p class="text-xs font-black uppercase tracking-wider text-astroblue">Último — Astro Sol</p>
        <p class="text-xs font-bold text-astroblue/85 mt-1">${formatFechaLarga(s.fecha)}</p>
        <p class="text-[11px] font-semibold text-astroblue/70 mt-0.5">Sorteo #${s.sorteo}</p>
      </div>
      <p class="font-mono text-4xl font-black tracking-[0.2em] text-astroblue">${s.numero}</p>
    </div>
    <div class="astro-card rounded-2xl border-astrosky/60 p-5 flex items-center justify-between gap-4">
      <div>
        <p class="text-xs font-black uppercase tracking-wider text-blue-300">Último — Astro Luna</p>
        <p class="text-xs text-blue-200/80 mt-1">${formatFechaLarga(l.fecha)}</p>
        <p class="text-[11px] text-blue-300/65 mt-0.5">Sorteo #${l.sorteo}</p>
      </div>
      <p class="font-mono text-4xl font-black tracking-[0.2em] text-white astro-num-glow">${l.numero}</p>
    </div>
  `;
}

function renderAllCharts() {
  const sol = DATA.sol;
  const luna = DATA.luna;
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  // 1. Frecuencias C1..C4 (Sol vs Luna)
  ['C1', 'C2', 'C3', 'C4'].forEach((pos) => {
    const canvasId = `chartFreq${pos}`;
    destroyChart(canvasId);
    charts[canvasId] = new Chart(document.getElementById(canvasId), {
      type: 'bar',
      data: {
        labels: digits,
        datasets: [
          {
            label: 'Astro Sol',
            data: sol.frecuencia_por_posicion[pos].map((x) => x.Frecuencia),
            backgroundColor: COLORS.sol.soft,
            borderColor: COLORS.sol.border,
            borderWidth: 1,
            borderRadius: 4,
          },
          {
            label: 'Astro Luna',
            data: luna.frecuencia_por_posicion[pos].map((x) => x.Frecuencia),
            backgroundColor: COLORS.luna.soft,
            borderColor: COLORS.luna.border,
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top' } },
        scales: { y: { beginAtZero: true } },
      },
    });
  });

  // 2. Atrasos Sol y Luna
  [
    { id: 'chartGapsSol', lot: sol },
    { id: 'chartGapsLuna', lot: luna },
  ].forEach(({ id, lot }) => {
    destroyChart(id);
    charts[id] = new Chart(document.getElementById(id), {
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
        scales: { y: { beginAtZero: true } },
      },
    });
  });

  // 3. Suma comparativa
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
        { label: 'Astro Sol', data: allSums.map((s) => solSumMap[s] || 0), borderColor: COLORS.sol.main, backgroundColor: 'rgba(255,238,0,0.14)', tension: 0.3, fill: true },
        { label: 'Astro Luna', data: allSums.map((s) => lunaSumMap[s] || 0), borderColor: COLORS.luna.main, backgroundColor: 'rgba(93,128,213,0.18)', tension: 0.3, fill: true },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });

  // 4. Paridad comparativa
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

  // 5. Rango comparativo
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

  // 6. Chi2 p-values comparativos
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

  // 7. Top 15 Ult2 Sol y Luna
  [
    { id: 'chartUlt2Sol', lot: sol, pal: COLORS.sol },
    { id: 'chartUlt2Luna', lot: luna, pal: COLORS.luna },
  ].forEach(({ id, lot, pal }) => {
    destroyChart(id);
    const top15 = lot.ult2.slice(0, 15);
    charts[id] = new Chart(document.getElementById(id), {
      type: 'bar',
      data: {
        labels: top15.map((x) => x.Terminacion),
        datasets: [{
          label: 'Apariciones',
          data: top15.map((x) => x.Frecuencia),
          backgroundColor: pal.soft,
          borderColor: pal.border,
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
  });
}

function renderChi2Table() {
  const lotKey = document.getElementById('selectLotChi2')?.value || 'sol';
  const rows = DATA[lotKey].chi2;
  document.getElementById('tbodyChi2').innerHTML = rows.map((r) => {
    const isNormal = r.Interpretacion === 'Normal';
    const badge = isNormal
      ? '<span class="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300">Normal</span>'
      : '<span class="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/20 text-rose-300">Desviación</span>';
    return `
      <tr class="hover:bg-blue-900/30">
        <td class="py-2.5 px-3 font-medium text-white">${r.Descripcion}</td>
        <td class="py-2.5 px-3 text-right font-mono">${r.Chi2_Estadistico.toFixed(4)}</td>
        <td class="py-2.5 px-3 text-right font-mono">${r.P_Value.toFixed(4)}</td>
        <td class="py-2.5 px-3 text-center">${badge}</td>
      </tr>
    `;
  }).join('');
}

function renderFreqTable() {
  const lotKey = document.getElementById('selectLotFreq')?.value || 'sol';
  const pos = document.getElementById('selectPosTable').value;
  const lot = DATA[lotKey];
  const esperado = +(lot.kpis.total_sorteos / 10).toFixed(1);
  const thDiff = document.getElementById('thDiffEsperado');
  if (thDiff) thDiff.textContent = `Dif. vs ${esperado}`;

  const rows = lot.frecuencia_por_posicion[pos];
  document.getElementById('tbodyFreq').innerHTML = rows.map((r) => {
    const diffClass = r.Diferencia > 0 ? 'text-emerald-400' : (r.Diferencia < 0 ? 'text-rose-400' : 'text-slate-400');
    const diffSign = r.Diferencia > 0 ? '+' : '';
    return `
      <tr class="hover:bg-blue-900/30">
        <td class="py-2 px-3 text-center font-mono font-bold text-white">${r.Digito}</td>
        <td class="py-2 px-3 text-right font-mono">${r.Frecuencia}</td>
        <td class="py-2 px-3 text-right font-mono text-blue-100">${r.Porcentaje.toFixed(1)}%</td>
        <td class="py-2 px-3 text-right font-mono ${diffClass}">${diffSign}${r.Diferencia}</td>
        <td class="py-2 px-3 text-right font-mono ${r.Atraso_Actual >= 20 ? 'text-astroyellow font-bold' : 'text-blue-100'}">${r.Atraso_Actual}</td>
      </tr>
    `;
  }).join('');
}

function sortDraws(col) {
  if (sortCol === col) {
    sortAsc = !sortAsc;
  } else {
    sortCol = col;
    sortAsc = col === 'Numero' || col === 'Ult2' || col === 'Loteria';
  }
  renderDrawsTable();
}

function renderDrawsTable() {
  const lotFilter = document.getElementById('filterLot')?.value || '';
  const q = document.getElementById('filterSearch').value.trim().toLowerCase();
  const u2 = document.getElementById('filterUlt2').value.trim();
  const par = document.getElementById('filterParidad').value;

  const combined = [
    ...DATA.sol.sorteos.map((s) => ({ ...s, Loteria: 'Sol' })),
    ...DATA.luna.sorteos.map((s) => ({ ...s, Loteria: 'Luna' })),
  ];
  const total = combined.length;

  let rows = combined;
  if (lotFilter) {
    rows = rows.filter((r) => r.Loteria === lotFilter);
  }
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
  document.getElementById('tbodyDraws').innerHTML = rows.map((r) => {
    const isSol = r.Loteria === 'Sol';
    const lotBadge = isSol
      ? '<span class="px-2 py-0.5 rounded bg-astroyellow/20 text-astroyellow font-bold text-xs">Sol</span>'
      : '<span class="px-2 py-0.5 rounded bg-astrosky/30 text-blue-200 font-bold text-xs">Luna</span>';
    const numColor = isSol ? 'text-astroyellow' : 'text-blue-200';
    return `
      <tr class="hover:bg-blue-900/30">
        <td class="py-2 px-3">${lotBadge}</td>
        <td class="py-2 px-3 text-xs text-blue-100 whitespace-nowrap">${formatFechaLarga(r.Fecha)}</td>
        <td class="py-2 px-3 font-mono text-xs text-blue-300/75">${r.Sorteo}</td>
        <td class="py-2 px-3 text-center font-mono font-bold text-base tracking-widest ${numColor}">${r.Numero}</td>
        <td class="py-2 px-2 text-center font-mono text-blue-100">${r.C1}</td>
        <td class="py-2 px-2 text-center font-mono text-blue-100">${r.C2}</td>
        <td class="py-2 px-2 text-center font-mono text-blue-100">${r.C3}</td>
        <td class="py-2 px-2 text-center font-mono text-blue-100">${r.C4}</td>
        <td class="py-2 px-3 text-center font-mono font-semibold text-sky-300">${r.Ult2}</td>
        <td class="py-2 px-3 text-right font-mono text-white">${r.Suma}</td>
        <td class="py-2 px-3 text-center text-xs"><span class="px-2 py-0.5 rounded bg-slatebg text-blue-100">${r.Paridad}</span></td>
        <td class="py-2 px-3 text-center text-xs"><span class="px-2 py-0.5 rounded bg-slatebg text-blue-100">${r.Rango}</span></td>
      </tr>
    `;
  }).join('');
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
  const ult3 = raw.slice(1, 4);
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
    const borderClass = isSol ? 'border-astroyellow/45' : 'border-astrosky/55';
    const badgeClass = isSol ? 'bg-astroyellow text-astroblue' : 'bg-astrosky/40 text-white';

    const exactMatches = lot.sorteos.filter((s) => s.Numero === raw);
    const ult3Matches = lot.sorteos.filter((s) => s.Numero.slice(1, 4) === ult3);
    const ult2Matches = lot.sorteos.filter((s) => s.Ult2 === ult2);
    const parItem = lot.paridad_dist.find((p) => p.Patron === paridad) || { Frecuencia: 0, Porcentaje: 0 };
    const ranItem = lot.rango_dist.find((r) => r.Patron === rango) || { Frecuencia: 0, Porcentaje: 0 };

    const posRows = ['C1', 'C2', 'C3', 'C4'].map((pos, idx) => {
      const d = digits[idx];
      const info = lot.frecuencia_por_posicion[pos].find((x) => x.Digito === d);
      return `
        <tr class="border-t border-astrosky/20">
          <td class="py-1.5 px-2 font-medium text-blue-200">${pos}</td>
          <td class="py-1.5 px-2 text-center font-mono font-bold text-white">${d}</td>
          <td class="py-1.5 px-2 text-right font-mono">${info.Frecuencia}/${total}</td>
          <td class="py-1.5 px-2 text-right font-mono text-blue-100">${info.Porcentaje.toFixed(1)}%</td>
          <td class="py-1.5 px-2 text-right font-mono ${info.Atraso_Actual >= 20 ? 'text-astroyellow font-bold' : 'text-blue-100'}">${info.Atraso_Actual}</td>
        </tr>
      `;
    }).join('');

    const exactHtml = exactMatches.length > 0
      ? `<p class="text-emerald-400 font-bold text-sm">${exactMatches.length} ${exactMatches.length === 1 ? 'vez' : 'veces'}</p>
         <ul class="mt-1 text-xs text-blue-100 space-y-0.5">${exactMatches.map((m) => `<li>${formatFechaLarga(m.Fecha)}</li>`).join('')}</ul>`
      : `<p class="text-blue-200/75 text-sm">Nunca ha salido ganador.</p>`;

    const ult3Html = ult3Matches.length > 0
      ? `<p class="text-astroyellow font-bold text-sm">${ult3Matches.length} ${ult3Matches.length === 1 ? 'vez' : 'veces'} (${((ult3Matches.length / total) * 100).toFixed(1)}%)</p>
         <p class="mt-1 text-xs text-blue-200/75">${ult3Matches.slice(0, 5).map((m) => `${formatFechaLarga(m.Fecha)} (${m.Numero})`).join(' · ')}</p>`
      : `<p class="text-blue-200/75 text-sm">Nunca ha salido.</p>`;

    const ult2Html = ult2Matches.length > 0
      ? `<p class="text-sky-300 font-bold text-sm">${ult2Matches.length} ${ult2Matches.length === 1 ? 'vez' : 'veces'} (${((ult2Matches.length / total) * 100).toFixed(1)}%)</p>
         <p class="mt-1 text-xs text-blue-200/75">${ult2Matches.slice(0, 5).map((m) => `${formatFechaLarga(m.Fecha)} (${m.Numero})`).join(' · ')}</p>`
      : `<p class="text-blue-200/75 text-sm">Nunca ha salido.</p>`;

    return `
      <div class="rounded-xl border ${borderClass} bg-slatebg/85 p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-black text-white text-base">${title}</h3>
          <span class="font-mono text-lg font-black tracking-widest px-3 py-0.5 rounded-lg ${badgeClass}">${raw}</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="rounded-lg bg-cardbg/80 p-3 border border-astrosky/30">
            <p class="text-[11px] uppercase tracking-wider text-blue-300/75 mb-1">4 cifras</p>
            ${exactHtml}
          </div>
          <div class="rounded-lg bg-cardbg/80 p-3 border border-astrosky/30">
            <p class="text-[11px] uppercase tracking-wider text-blue-300/75 mb-1">Últimas 3 (${ult3})</p>
            ${ult3Html}
          </div>
          <div class="rounded-lg bg-cardbg/80 p-3 border border-astrosky/30">
            <p class="text-[11px] uppercase tracking-wider text-blue-300/75 mb-1">Últimas 2 (${ult2})</p>
            ${ult2Html}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="rounded-lg bg-cardbg/80 p-3 border border-astrosky/30 overflow-x-auto">
            <p class="text-[11px] uppercase tracking-wider text-blue-300/75 mb-2">Por posición</p>
            <table class="w-full text-xs">
              <thead class="text-blue-300/75">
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

          <div class="rounded-lg bg-cardbg/80 p-3 border border-astrosky/30 space-y-2 text-xs">
            <p class="text-[11px] uppercase tracking-wider text-blue-300/75 mb-1">Perfil</p>
            <div class="flex justify-between py-1 border-b border-astrosky/20">
              <span class="text-blue-200/80">Suma:</span>
              <span class="font-mono text-white font-semibold">${suma} <span class="text-blue-300/70 font-normal">(Prom. ${lot.suma_stats.promedio})</span></span>
            </div>
            <div class="flex justify-between py-1 border-b border-astrosky/20">
              <span class="text-blue-200/80">Paridad:</span>
              <span class="font-mono text-white font-semibold">${paridad} <span class="text-blue-300/70 font-normal">(${parItem.Porcentaje}%)</span></span>
            </div>
            <div class="flex justify-between py-1">
              <span class="text-blue-200/80">Rango:</span>
              <span class="font-mono text-white font-semibold">${rango} <span class="text-blue-300/70 font-normal">(${ranItem.Porcentaje}%)</span></span>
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
