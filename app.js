// Consolidado de Utilidad 2026 — Interactive Web App
(function () {
  // Access Gate (SHA-256 hash verification)
  const AUTH_SESSION_KEY = 'consolidado_utilidad_2026_auth_ok';
  const AUTH_HASH = 'cca1ca8bc8a49318cdb029889ce955323f1cb61f6caa9b447055b8963e43912a';

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return null;
  }

  function unlockApp() {
    sessionStorage.setItem(AUTH_SESSION_KEY, '1');
    const gate = document.getElementById('auth-gate');
    if (gate) gate.classList.add('hidden');
  }

  function lockApp() {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    const gate = document.getElementById('auth-gate');
    const pwd = document.getElementById('auth-password');
    const err = document.getElementById('auth-error');
    if (pwd) pwd.value = '';
    if (err) err.classList.add('hidden');
    if (gate) gate.classList.remove('hidden');
    if (pwd) pwd.focus();
  }

  // Persistence keys (LocalStorage + Default Google Sheets Apps Script)
  const LS_STATE_KEY = 'consolidado_utilidad_2026_state_v1';
  const LS_GSHEETS_URL = 'consolidado_utilidad_2026_gsheets_url';
  const LS_GSHEETS_PIN = 'consolidado_utilidad_2026_gsheets_pin';
  const DEFAULT_GSHEETS_URL = 'https://script.google.com/macros/s/AKfycbw5hKwOlrLKxcdbyX1deOrno9o7QuasEtKD0yemskzlsgoTHIsKfvsPOTZ6zjggpMaM/exec';

  function normalizeAppsScriptUrl(url) {
    if (!url) return '';
    let u = url.trim();
    // Convert Google Workspace domain-scoped URL (/a/macros/domain.com/s/...) to standard (/macros/s/...)
    u = u.replace(/https:\/\/script\.google\.com\/a\/macros\/[^/]+\/s\//i, 'https://script.google.com/macros/s/');
    return u;
  }

  let gsheetsUrl = normalizeAppsScriptUrl(localStorage.getItem(LS_GSHEETS_URL) || DEFAULT_GSHEETS_URL);
  let gsheetsPin = localStorage.getItem(LS_GSHEETS_PIN) || '';

  // Allow sharing a pre-connected link via ?api=https://script.google.com/.../exec
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('api')) {
    gsheetsUrl = normalizeAppsScriptUrl(urlParams.get('api'));
    localStorage.setItem(LS_GSHEETS_URL, gsheetsUrl);
  }
  if (urlParams.get('pin')) {
    gsheetsPin = urlParams.get('pin').trim();
    localStorage.setItem(LS_GSHEETS_PIN, gsheetsPin);
  }

  let state = JSON.parse(JSON.stringify(window.INITIAL_DATA));
  let activeTab = 'dashboard';
  let selectedPeriod = 'ytd'; // 'ytd' or month index 0..11
  let compareFrom = 6; // Julio
  let compareTo = 7;   // Agosto
  let unitMode = 'exact';  // 'exact' or 'M'
  let editMode = false;
  let expandedGroups = new Set(['funeraria', 'costos']);
  let companyCatFilter = 'all';

  // ERP PUC Staging & Adjustments state
  let erpPreview = JSON.parse(JSON.stringify(window.INITIAL_DATA.erpSampleJDR || null));
  let pucRules = { ex5160: true, ex5165: true, ex54: true, prorrate511570: true };
  let adjustments = JSON.parse(JSON.stringify(window.INITIAL_DATA.initialAdjustments || []));

  // Ensure ing_erp is migrated to per-company group (even if loaded from older localStorage / Google Sheets)
  function ensurePerCompanyErpIngresos() {
    const idx = state.ingresos.findIndex(i => i.id === 'ing_erp');
    if (idx === -1) return;
    const item = state.ingresos[idx];
    if (item.type !== 'group') {
      const prevVals = Array.isArray(item.values) ? item.values.slice() : new Array(12).fill(0);
      state.ingresos[idx] = {
        id: 'ing_erp',
        name: 'INGRESOS CONTABLES ERP (CUENTA 4)',
        type: 'group',
        children: state.companies.map(c => ({
          id: `erp_ing_${c.id}`,
          name: c.name,
          values: c.id === 'jdr' ? prevVals : new Array(12).fill(0),
          note: ''
        }))
      };
    }
  }

  // Ensure manual Ene-Ago 2026 ingresos (Imagen 1) are populated if currently empty
  function ensureManualIngresosSeeded() {
    const cartera = state.ingresos.find(i => i.id === 'cartera');
    const hasManual = cartera && cartera.values && cartera.values.some(v => v > 0);
    if (!hasManual) {
      ['cartera', 'funeraria', 'juridica', 'seguros', 'trascender'].forEach(id => {
        const idx = state.ingresos.findIndex(i => i.id === id);
        const seed = window.INITIAL_DATA.ingresos.find(i => i.id === id);
        if (idx !== -1 && seed) {
          state.ingresos[idx] = JSON.parse(JSON.stringify(seed));
        }
      });
      // Clear ing_erp so Cuenta 4 doesn't double-count with Cartera/Funeraria/Juridica
      const erpIdx = state.ingresos.findIndex(i => i.id === 'ing_erp');
      if (erpIdx !== -1 && state.ingresos[erpIdx].children) {
        state.ingresos[erpIdx].children.forEach(ch => { ch.values = new Array(12).fill(0); });
      }
      return true;
    }
    return false;
  }

  // Restore saved state from localStorage immediately on boot
  (function restoreLocalState() {
    try {
      const savedRaw = localStorage.getItem(LS_STATE_KEY);
      if (!savedRaw) return;
      const saved = JSON.parse(savedRaw);
      if (saved && saved.state) state = saved.state;
      if (saved && Array.isArray(saved.adjustments)) adjustments = saved.adjustments;
      if (saved && saved.pucRules) pucRules = { ...pucRules, ...saved.pucRules };
      ensurePerCompanyErpIngresos();
      ensureManualIngresosSeeded();
    } catch (e) {
      console.warn('No se pudo restaurar localStorage:', e);
    }
  })();

  function updateSyncBadge(mode, labelText) {
    const dot = document.getElementById('gsheets-dot');
    const lbl = document.getElementById('gsheets-btn-label');
    if (!dot || !lbl) return;
    dot.classList.remove('bg-amber-400', 'bg-emerald-500', 'bg-sky-500', 'bg-rose-600');
    if (mode === 'synced') {
      dot.classList.add('bg-emerald-500');
      lbl.textContent = labelText || 'Sheets Sincronizado';
    } else if (mode === 'saving') {
      dot.classList.add('bg-sky-500');
      lbl.textContent = labelText || 'Guardando...';
    } else if (mode === 'error') {
      dot.classList.add('bg-rose-600');
      lbl.textContent = labelText || 'Error Sheets';
    } else {
      dot.classList.add('bg-amber-400');
      lbl.textContent = labelText || 'Google Sheets';
    }
  }

  function buildSheetsTablesForCloud() {
    const activeIndices = getActiveMonthIndices();
    const header = ['CONCEPTO', ...activeIndices.map(m => state.months[m]), 'TOTAL YTD'];
    const summaryRows = [header];
    const pushSum = (name, arr) => {
      const vals = activeIndices.map(m => Math.round(arr[m] || 0));
      summaryRows.push([name, ...vals, vals.reduce((a, b) => a + b, 0)]);
    };
    state.ingresos.forEach(item => {
      pushSum(item.name, getIngresoValues(item));
      if (item.children) item.children.forEach(ch => pushSum('  ' + ch.name, ch.values));
    });
    pushSum('TOTAL INGRESOS', getTotalIngresosByMonth());
    state.gastosCategories.forEach(cat => pushSum(cat.name, getGastoCategoryByMonth(cat.id)));
    pushSum('TOTAL COSTOS Y GASTOS', getTotalGastosByMonth());
    pushSum('UTILIDAD NETA ($)', getUtilidadByMonth());

    const companyRows = [['EMPRESA', ...activeIndices.map(m => state.months[m]), 'TOTAL YTD']];
    state.companies.forEach(comp => {
      const vals = activeIndices.map(m =>
        ['admin', 'ventas', 'no_op', 'costos'].reduce((acc, cat) => acc + Math.round(getCompanyGastoWithAdj(comp.id, cat)[m] || 0), 0)
      );
      companyRows.push([comp.name, ...vals, vals.reduce((a, b) => a + b, 0)]);
    });

    // Bidirectional editable sheet: INGRESOS_DRIVE (ID, CONCEPTO, ENERO..DICIEMBRE)
    const ingresosDriveRows = [['ID', 'CONCEPTO (NO BORRAR COLUMNA A)', ...state.months]];
    state.ingresos.forEach(item => {
      if (item.id === 'ing_erp') return;
      if (item.type === 'group' && item.children) {
        item.children.forEach(ch => {
          ingresosDriveRows.push([ch.id, `${item.name} - ${ch.name}`, ...ch.values.map(v => Math.round(v || 0))]);
        });
      } else {
        ingresosDriveRows.push([item.id, item.name, ...item.values.map(v => Math.round(v || 0))]);
      }
    });

    return { summaryRows, companyRows, ingresosDriveRows };
  }

  function applyIngresosDriveMap(driveMap) {
    if (!driveMap) return false;
    let changed = false;
    state.ingresos.forEach(item => {
      if (item.id === 'ing_erp') return;
      if (item.type === 'group' && item.children) {
        item.children.forEach(ch => {
          if (Array.isArray(driveMap[ch.id])) {
            ch.values = driveMap[ch.id].slice(0, 12);
            changed = true;
          }
        });
      } else if (Array.isArray(driveMap[item.id])) {
        item.values = driveMap[item.id].slice(0, 12);
        changed = true;
      }
    });
    if (changed) {
      // Expand activeMonthsCount if Drive has revenues in later months (e.g. Sep-Dic)
      const totIng = getTotalIngresosByMonth();
      for (let m = 11; m >= 0; m--) {
        if (totIng[m] > 0 && m + 1 > state.activeMonthsCount) {
          state.activeMonthsCount = m + 1;
          break;
        }
      }
    }
    return changed;
  }

  let cloudSaveTimer = null;
  let pendingWriteIngresosDrive = false;
  function persistState(pushToCloud = true, writeIngresosDrive = false) {
    try {
      localStorage.setItem(LS_STATE_KEY, JSON.stringify({ state, adjustments, pucRules, savedAt: new Date().toISOString() }));
    } catch (e) {
      console.warn('Error guardando localStorage:', e);
    }
    if (writeIngresosDrive) pendingWriteIngresosDrive = true;
    if (pushToCloud && gsheetsUrl) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = setTimeout(() => {
        const shouldWriteIng = pendingWriteIngresosDrive;
        pendingWriteIngresosDrive = false;
        syncPushToGoogleSheets(false, shouldWriteIng);
      }, 450);
    }
  }

  async function syncPushToGoogleSheets(showModalFeedback = true, writeIngresosDrive = false) {
    if (!gsheetsUrl) return false;
    updateSyncBadge('saving', 'Guardando en Sheets...');
    const msgEl = document.getElementById('gsheets-msg');
    try {
      const { summaryRows, companyRows, ingresosDriveRows } = buildSheetsTablesForCloud();
      const res = await fetch(gsheetsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          pin: gsheetsPin,
          payload: { state, adjustments, pucRules },
          summaryRows,
          companyRows,
          ingresosDriveRows,
          writeIngresosDrive
        })
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Error desconocido en Apps Script');
      updateSyncBadge('synced', 'Sheets Sincronizado');
      if (showModalFeedback && msgEl) {
        msgEl.className = 'rounded-xl p-3 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
        msgEl.innerHTML = `<strong>¡Conectado y guardado en Google Sheets!</strong> A partir de ahora cada cambio se guarda automáticamente en la nube.`;
      }
      return true;
    } catch (err) {
      updateSyncBadge('error', 'Error Sheets');
      if (showModalFeedback && msgEl) {
        msgEl.className = 'rounded-xl p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200';
        msgEl.innerHTML = `<strong>No se pudo conectar (${err.message}).</strong><br>Si usaste una cuenta corporativa (<code>@jardinesdelrenacer.co</code>), Google Workspace suele bloquear accesos externos. Verifica que en Apps Script esté en <strong>"Quién tiene acceso: Cualquier persona"</strong>, o créalo en una Google Sheet de tu cuenta personal <strong>@gmail.com</strong>.`;
      }
      return false;
    }
  }

  async function syncPullFromGoogleSheets(showModalFeedback = true) {
    if (!gsheetsUrl) return false;
    updateSyncBadge('saving', 'Cargando de Sheets...');
    const msgEl = document.getElementById('gsheets-msg');
    try {
      const sep = gsheetsUrl.includes('?') ? '&' : '?';
      const fullUrl = gsheetsPin ? `${gsheetsUrl}${sep}pin=${encodeURIComponent(gsheetsPin)}` : gsheetsUrl;
      const res = await fetch(fullUrl);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Error leyendo de Apps Script');
      if (json.empty || !json.payload) {
        updateSyncBadge('synced', 'Sheets Conectado');
        if (showModalFeedback && msgEl) {
          msgEl.className = 'rounded-xl p-3 text-xs bg-sky-50 text-sky-700 border border-sky-200';
          msgEl.textContent = 'Google Sheets conectado, pero aún no tiene datos guardados. Sube un Excel y se guardará automáticamente.';
        }
        return true;
      }
      if (json.payload.state) state = json.payload.state;
      if (Array.isArray(json.payload.adjustments)) adjustments = json.payload.adjustments;
      if (json.payload.pucRules) pucRules = { ...pucRules, ...json.payload.pucRules };
      ensurePerCompanyErpIngresos();
      const seeded = ensureManualIngresosSeeded();
      // Merge manual ingresos edited directly in Google Sheet tab "INGRESOS_DRIVE"
      applyIngresosDriveMap(json.ingresosDrive);
      persistState(seeded);
      document.getElementById('source-file-label').textContent = `Fuente: ${state.sourceFile}`;
      document.getElementById('status-pill').innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Sincronizado con Google Sheets`;
      populateCompareSelects();
      renderAll();
      updateSyncBadge('synced', 'Sheets Sincronizado');
      if (showModalFeedback && msgEl) {
        msgEl.className = 'rounded-xl p-3 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
        msgEl.innerHTML = `<strong>¡Datos cargados desde Google Sheets!</strong> Última actualización: ${json.updatedAt ? new Date(json.updatedAt).toLocaleString('es-CO') : 'reciente'}.`;
      }
      return true;
    } catch (err) {
      updateSyncBadge('error', 'Error Sheets');
      if (showModalFeedback && msgEl) {
        msgEl.className = 'rounded-xl p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200';
        msgEl.textContent = 'No se pudo leer de Google Sheets: ' + err.message;
      }
      return false;
    }
  }

  let charts = {
    evolution: null,
    revMix: null,
    costMix: null,
    companies: null
  };

  // --- Formatting helpers ---
  function fmtCOP(val, forceUnit) {
    const u = forceUnit || unitMode;
    if (val === null || val === undefined || isNaN(val)) return '—';
    if (u === 'M') {
      const m = val / 1e6;
      const sign = m < 0 ? '-' : '';
      return sign + '$' + Math.abs(m).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + 'M';
    }
    const sign = val < 0 ? '-' : '';
    return sign + '$' + Math.round(Math.abs(val)).toLocaleString('es-CO');
  }

  function fmtPct(val, showSign = false) {
    if (val === null || val === undefined || !isFinite(val)) return '—';
    const p = val * 100;
    const sign = showSign && p > 0 ? '+' : '';
    return sign + p.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }

  // --- Financial Calculations (Always clean & bug-free) ---
  function getActiveMonthIndices() {
    const indices = [];
    for (let m = 0; m < 12; m++) {
      if (m < state.activeMonthsCount) indices.push(m);
    }
    return indices;
  }

  function getIngresoValues(item) {
    if (item.type === 'group') {
      const arr = new Array(12).fill(0);
      item.children.forEach(ch => {
        for (let m = 0; m < 12; m++) arr[m] += (ch.values[m] || 0);
      });
      return arr;
    }
    return item.values;
  }

  function getTotalIngresosByMonth() {
    const totals = new Array(12).fill(0);
    state.ingresos.forEach(item => {
      const vals = getIngresoValues(item);
      for (let m = 0; m < 12; m++) totals[m] += vals[m];
    });
    return totals;
  }

  function getCompanyGastoWithAdj(compId, catId) {
    const base = (state.gastosByCompany[compId]?.[catId] || new Array(12).fill(0)).slice();
    adjustments.forEach(adj => {
      if (adj.active && adj.companyId === compId && adj.category === catId) {
        base[adj.month] = (base[adj.month] || 0) + adj.amount;
      }
    });
    return base;
  }

  function getGastoCategoryByMonth(catId) {
    const totals = new Array(12).fill(0);
    state.companies.forEach(c => {
      const arr = getCompanyGastoWithAdj(c.id, catId);
      for (let m = 0; m < 12; m++) totals[m] += (arr[m] || 0);
    });
    return totals;
  }

  function getTotalGastosByMonth() {
    const totals = new Array(12).fill(0);
    state.gastosCategories.forEach(cat => {
      const arr = getGastoCategoryByMonth(cat.id);
      for (let m = 0; m < 12; m++) totals[m] += arr[m];
    });
    return totals;
  }

  function getUtilidadByMonth() {
    const ing = getTotalIngresosByMonth();
    const gas = getTotalGastosByMonth();
    return ing.map((v, i) => v - gas[i]);
  }

  function sumPeriod(arr) {
    if (selectedPeriod === 'ytd') {
      return getActiveMonthIndices().reduce((acc, m) => acc + (arr[m] || 0), 0);
    }
    return arr[parseInt(selectedPeriod, 10)] || 0;
  }

  function calcDelta(fromVal, toVal) {
    const diff = toVal - fromVal;
    const pct = fromVal !== 0 ? diff / Math.abs(fromVal) : null;
    return { diff, pct };
  }

  // --- Populate Period & Comparison Dropdowns ---
  function populateCompareSelects() {
    const periodSel = document.getElementById('period-select');
    const prevPeriod = selectedPeriod;
    periodSel.innerHTML = '';
    const lastMonthName = state.months[Math.max(0, state.activeMonthsCount - 1)].slice(0, 3);
    periodSel.add(new Option(`Acumulado Ene – ${lastMonthName} 2026 (YTD)`, 'ytd', false, prevPeriod === 'ytd'));
    for (let m = state.activeMonthsCount - 1; m >= 0; m--) {
      periodSel.add(new Option(`${state.months[m]} 2026`, String(m), false, prevPeriod === String(m)));
    }

    const fromSel = document.getElementById('compare-from');
    const toSel = document.getElementById('compare-to');
    fromSel.innerHTML = '';
    toSel.innerHTML = '';
    if (compareFrom >= state.activeMonthsCount) compareFrom = Math.max(0, state.activeMonthsCount - 2);
    if (compareTo >= state.activeMonthsCount) compareTo = Math.max(0, state.activeMonthsCount - 1);
    for (let m = 0; m < state.activeMonthsCount; m++) {
      fromSel.add(new Option(state.months[m], m, false, m === compareFrom));
      toSel.add(new Option(state.months[m], m, false, m === compareTo));
    }
  }

  // --- Render KPI Cards ---
  function renderKPIs() {
    const ingArr = getTotalIngresosByMonth();
    const gasArr = getTotalGastosByMonth();
    const utiArr = getUtilidadByMonth();

    const ingVal = sumPeriod(ingArr);
    const gasVal = sumPeriod(gasArr);
    const utiVal = sumPeriod(utiArr);
    const marginVal = ingVal > 0 ? utiVal / ingVal : 0;

    const dIng = calcDelta(ingArr[compareFrom], ingArr[compareTo]);
    const dGas = calcDelta(gasArr[compareFrom], gasArr[compareTo]);
    const dUti = calcDelta(utiArr[compareFrom], utiArr[compareTo]);
    const mFrom = ingArr[compareFrom] > 0 ? utiArr[compareFrom] / ingArr[compareFrom] : 0;
    const mTo = ingArr[compareTo] > 0 ? utiArr[compareTo] / ingArr[compareTo] : 0;
    const dMarginPts = (mTo - mFrom) * 100;

    const compLabel = `${state.months[compareFrom].slice(0, 3)} → ${state.months[compareTo].slice(0, 3)}`;
    const periodLabel = selectedPeriod === 'ytd' ? `Acumulado Ene–${state.months[state.activeMonthsCount - 1].slice(0, 3)}` : `${state.months[parseInt(selectedPeriod, 10)]} 2026`;

    const cards = [
      {
        title: 'Total Ingresos',
        value: fmtCOP(ingVal),
        sub: periodLabel,
        delta: fmtPct(dIng.pct, true),
        deltaDiff: fmtCOP(dIng.diff, 'M'),
        positive: (dIng.diff >= 0),
        icon: 'trending-up',
        accent: 'sky'
      },
      {
        title: 'Total Costos y Gastos',
        value: fmtCOP(gasVal),
        sub: periodLabel,
        delta: fmtPct(dGas.pct, true),
        deltaDiff: fmtCOP(dGas.diff, 'M'),
        positive: (dGas.diff <= 0), // lower cost is good
        icon: 'wallet',
        accent: 'slate'
      },
      {
        title: 'Utilidad Neta ($)',
        value: fmtCOP(utiVal),
        sub: periodLabel,
        delta: fmtPct(dUti.pct, true),
        deltaDiff: fmtCOP(dUti.diff, 'M'),
        positive: (dUti.diff >= 0),
        icon: 'piggy-bank',
        accent: 'emerald'
      },
      {
        title: 'Margen de Utilidad (%)',
        value: fmtPct(marginVal),
        sub: periodLabel,
        delta: (dMarginPts >= 0 ? '+' : '') + dMarginPts.toFixed(2) + ' pp',
        deltaDiff: `${fmtPct(mFrom)} → ${fmtPct(mTo)}`,
        positive: (dMarginPts >= 0),
        icon: 'percent',
        accent: 'indigo'
      }
    ];

    const grid = document.getElementById('kpi-grid');
    grid.innerHTML = cards.map(c => {
      const badgeClass = c.positive
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-rose-50 text-rose-700 border-rose-200';
      const iconBg = {
        sky: 'bg-sky-50 text-sky-600',
        slate: 'bg-slate-100 text-slate-700',
        emerald: 'bg-emerald-50 text-emerald-600',
        indigo: 'bg-indigo-50 text-indigo-600'
      }[c.accent];

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 hover:shadow-md transition-shadow">
          <div class="flex items-start justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">${c.title}</p>
              <p class="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums tracking-tight">${c.value}</p>
            </div>
            <div class="w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0">
              <i data-lucide="${c.icon}" class="w-5 h-5"></i>
            </div>
          </div>
          <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span class="text-slate-400 font-medium">${compLabel}:</span>
            <div class="flex items-center gap-1.5">
              <span class="font-semibold text-slate-600 tabular-nums">${c.deltaDiff}</span>
              <span class="px-2 py-0.5 rounded-full font-bold border tabular-nums ${badgeClass}">${c.delta}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // --- Render Charts ---
  function renderCharts() {
    const activeIndices = getActiveMonthIndices();
    const labels = activeIndices.map(i => state.months[i].slice(0, 3));
    const ingArr = getTotalIngresosByMonth();
    const gasArr = getTotalGastosByMonth();
    const utiArr = getUtilidadByMonth();

    const ingM = activeIndices.map(i => +(ingArr[i] / 1e6).toFixed(1));
    const gasM = activeIndices.map(i => +(gasArr[i] / 1e6).toFixed(1));
    const marginPct = activeIndices.map(i => ingArr[i] > 0 ? +((utiArr[i] / ingArr[i]) * 100).toFixed(2) : 0);

    // 1. Evolution Chart
    if (charts.evolution) charts.evolution.destroy();
    const ctxEvo = document.getElementById('chart-evolution').getContext('2d');
    charts.evolution = new Chart(ctxEvo, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Ingresos ($M)',
            data: ingM,
            backgroundColor: '#0ea5e9',
            borderRadius: 6,
            order: 2
          },
          {
            label: 'Costos y Gastos ($M)',
            data: gasM,
            backgroundColor: '#cbd5e1',
            borderRadius: 6,
            order: 3
          },
          {
            label: 'Margen Utilidad (%)',
            data: marginPct,
            type: 'line',
            borderColor: '#10b981',
            backgroundColor: '#10b981',
            borderWidth: 2.5,
            pointRadius: 4,
            pointBackgroundColor: '#ffffff',
            pointBorderWidth: 2.5,
            tension: 0.3,
            yAxisID: 'y1',
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                if (ctx.dataset.yAxisID === 'y1') return `${ctx.dataset.label}: ${ctx.parsed.y}%`;
                return `${ctx.dataset.label}: $${ctx.parsed.y.toLocaleString('es-CO')}M`;
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: '#f1f5f9' },
            ticks: { callback: v => '$' + v.toLocaleString('es-CO') + 'M', font: { size: 11 } }
          },
          y1: {
            position: 'right',
            beginAtZero: true,
            max: 20,
            grid: { drawOnChartArea: false },
            ticks: { callback: v => v + '%', font: { size: 11 }, color: '#059669' }
          },
          x: { grid: { display: false } }
        }
      }
    });

    // 2. Revenue Mix Chart
    const revItems = state.ingresos.map(item => ({
      name: item.name.replace('INGRESOS ', ''),
      val: sumPeriod(getIngresoValues(item))
    }));
    const revTotal = revItems.reduce((a, b) => a + b.val, 0);
    const revColors = ['#0f172a', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#0284c7'];

    if (charts.revMix) charts.revMix.destroy();
    charts.revMix = new Chart(document.getElementById('chart-revenue-mix').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: revItems.map(r => r.name),
        datasets: [{
          data: revItems.map(r => +(r.val / 1e6).toFixed(1)),
          backgroundColor: revColors,
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const pct = revTotal > 0 ? ((revItems[ctx.dataIndex].val / revTotal) * 100).toFixed(1) : 0;
                return `${ctx.label}: $${ctx.parsed.toLocaleString('es-CO')}M (${pct}%)`;
              }
            }
          }
        }
      }
    });

    document.getElementById('rev-mix-legend').innerHTML = revItems.map((r, i) => {
      const pct = revTotal > 0 ? (r.val / revTotal) * 100 : 0;
      return `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${revColors[i]}"></span>
            <span class="truncate font-medium text-slate-700">${r.name}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0 tabular-nums">
            <span class="font-semibold text-slate-900">${fmtCOP(r.val, 'M')}</span>
            <span class="text-slate-400 w-10 text-right">${pct.toFixed(1)}%</span>
          </div>
        </div>
      `;
    }).join('');

    // 3. Cost & Expense Mix Horizontal Bar
    const costItems = state.gastosCategories.map(cat => ({
      name: cat.name.replace('Operacionales de ', 'Op. '),
      val: sumPeriod(getGastoCategoryByMonth(cat.id))
    }));
    const costColors = ['#334155', '#0284c7', '#f59e0b', '#0f172a'];

    if (charts.costMix) charts.costMix.destroy();
    charts.costMix = new Chart(document.getElementById('chart-cost-mix').getContext('2d'), {
      type: 'bar',
      data: {
        labels: costItems.map(c => c.name),
        datasets: [{
          data: costItems.map(c => +(c.val / 1e6).toFixed(1)),
          backgroundColor: costColors,
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: ctx => `$${ctx.parsed.x.toLocaleString('es-CO')}M` }
          }
        },
        scales: {
          x: { grid: { color: '#f1f5f9' }, ticks: { callback: v => '$' + v + 'M', font: { size: 10 } } },
          y: { grid: { display: false }, ticks: { font: { size: 11, weight: '600' } } }
        }
      }
    });
  }

  // --- Render Key Movers & Notes ---
  function renderMoversAndNotes() {
    document.getElementById('movers-label').textContent =
      `${state.months[compareFrom].slice(0, 3)} vs ${state.months[compareTo].slice(0, 3)}`;

    const items = [];
    state.ingresos.forEach(item => {
      const vals = getIngresoValues(item);
      const d = calcDelta(vals[compareFrom], vals[compareTo]);
      items.push({ name: item.name.replace('INGRESOS ', ''), type: 'Ingreso', ...d });
    });
    state.gastosCategories.forEach(cat => {
      const vals = getGastoCategoryByMonth(cat.id);
      const d = calcDelta(vals[compareFrom], vals[compareTo]);
      items.push({ name: cat.name.replace('Operacionales de ', 'Op. '), type: 'Gasto/Costo', ...d });
    });

    items.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
    const top = items.slice(0, 6);

    document.getElementById('movers-list').innerHTML = top.map(it => {
      const isGood = it.type === 'Ingreso' ? it.diff >= 0 : it.diff <= 0;
      const color = isGood ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50';
      return `
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
          <div class="min-w-0">
            <p class="text-xs font-semibold text-slate-800 truncate">${it.name}</p>
            <p class="text-[10px] text-slate-400 uppercase font-medium">${it.type}</p>
          </div>
          <div class="flex items-center gap-2 shrink-0 tabular-nums">
            <span class="text-xs font-bold text-slate-800">${it.diff >= 0 ? '+' : ''}${fmtCOP(it.diff, 'M')}</span>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${color}">${fmtPct(it.pct, true)}</span>
          </div>
        </div>
      `;
    }).join('');

    // Collect notes
    const notes = [];
    state.ingresos.forEach(item => {
      if (item.note) notes.push({ tag: item.name, text: item.note });
      if (item.children) {
        item.children.forEach(ch => {
          if (ch.note) notes.push({ tag: ch.name, text: ch.note });
        });
      }
    });
    if (state.customNotes) {
      state.customNotes.forEach(n => notes.unshift(n));
    }

    const notesEl = document.getElementById('notes-list');
    if (notes.length === 0) {
      notesEl.innerHTML = `<p class="text-xs text-slate-400 py-3">Sin notas registradas aún. Agrega una nota ejecutiva abajo.</p>`;
    } else {
      notesEl.innerHTML = notes.map(n => `
        <div class="p-3 rounded-xl bg-sky-50/60 border border-sky-100">
          <span class="inline-block text-[10px] font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-2 py-0.5 rounded-md mb-1">${n.tag}</span>
          <p class="text-xs text-slate-700 leading-relaxed">${n.text}</p>
        </div>
      `).join('');
    }
  }

  // --- Render Consolidado Table ---
  function renderConsolidadoTable() {
    const activeIndices = getActiveMonthIndices();
    const thead = document.getElementById('consolidado-thead');
    const tbody = document.getElementById('consolidado-tbody');
    const compLbl = `${state.months[compareFrom].slice(0, 3)}–${state.months[compareTo].slice(0, 3)}`;

    thead.innerHTML = `
      <tr>
        <th class="sticky-col bg-slate-900 py-3 px-4 min-w-[250px] font-semibold">Concepto / Rubro</th>
        ${activeIndices.map(m => `<th class="py-3 px-3 text-right font-semibold">${state.months[m].slice(0, 3)}</th>`).join('')}
        <th class="py-3 px-3.5 text-right font-bold bg-slate-800 text-white">TOTAL YTD</th>
        <th class="py-3 px-3 text-right font-semibold text-sky-300">% ${compLbl}</th>
        <th class="py-3 px-3 text-right font-semibold text-sky-300">$ ${compLbl}</th>
      </tr>
    `;

    let html = '';

    // Helper for row cells
    function buildCells(arr, opts = {}) {
      const ytd = activeIndices.reduce((a, m) => a + (arr[m] || 0), 0);
      const d = calcDelta(arr[compareFrom] || 0, arr[compareTo] || 0);
      const isGood = opts.invertDelta ? d.diff <= 0 : d.diff >= 0;
      const dColor = d.diff === 0 ? 'text-slate-400' : (isGood ? 'text-emerald-600' : 'text-rose-600');

      const monthTds = activeIndices.map(m => {
        if (editMode && opts.editablePath) {
          return `<td class="py-1.5 px-2 text-right">
            <input type="number" step="1000" data-edit="${opts.editablePath}" data-month="${m}" value="${Math.round(arr[m] || 0)}" class="editable-input" />
          </td>`;
        }
        return `<td class="py-2.5 px-3 text-right tabular-nums ${opts.valClass || ''}">${opts.isPct ? fmtPct(arr[m]) : fmtCOP(arr[m])}</td>`;
      }).join('');

      const ytdDisplay = opts.isPct ? fmtPct(opts.ytdPct) : fmtCOP(ytd);
      const pctDisplay = opts.isPct ? ((d.diff * 100 >= 0 ? '+' : '') + (d.diff * 100).toFixed(2) + ' pp') : fmtPct(d.pct, true);
      const diffDisplay = opts.isPct ? '—' : fmtCOP(d.diff);

      return `
        ${monthTds}
        <td class="py-2.5 px-3.5 text-right tabular-nums font-bold bg-slate-50/80 ${opts.valClass || ''}">${ytdDisplay}</td>
        <td class="py-2.5 px-3 text-right tabular-nums font-semibold ${dColor}">${pctDisplay}</td>
        <td class="py-2.5 px-3 text-right tabular-nums ${dColor}">${diffDisplay}</td>
      `;
    }

    // Section: INGRESOS
    html += `<tr class="bg-sky-50/80"><td colspan="${activeIndices.length + 4}" class="py-2 px-4 font-extrabold text-sky-900 uppercase tracking-wider text-[11px]">Ingresos por Unidad de Negocio</td></tr>`;

    state.ingresos.forEach((item, idx) => {
      const vals = getIngresoValues(item);
      if (item.id === 'ing_erp' && vals.every(v => v === 0)) return;
      if (item.type === 'group') {
        const isExp = expandedGroups.has(item.id);
        html += `
          <tr class="bg-white hover:bg-slate-50 cursor-pointer group-toggle" data-group="${item.id}">
            <td class="sticky-col bg-white group-hover:bg-slate-50 py-2.5 px-4 font-bold text-slate-900 flex items-center gap-2">
              <i data-lucide="${isExp ? 'chevron-down' : 'chevron-right'}" class="w-4 h-4 text-sky-600 shrink-0"></i>
              <span>${item.name}</span>
            </td>
            ${buildCells(vals, { valClass: 'font-semibold text-slate-900' })}
          </tr>
        `;
        if (isExp) {
          item.children.forEach((ch, cIdx) => {
            html += `
              <tr class="bg-slate-50/50 hover:bg-slate-100/60">
                <td class="sticky-col bg-slate-50 py-2 pl-10 pr-4 text-slate-600">
                  <div class="flex items-center justify-between gap-2">
                    <span>${ch.name}</span>
                    ${ch.note ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 font-medium truncate max-w-[140px]" title="${ch.note}">Nota</span>` : ''}
                  </div>
                </td>
                ${buildCells(ch.values, { editablePath: `group:${idx}:${cIdx}`, valClass: 'text-slate-600' })}
              </tr>
            `;
          });
        }
      } else {
        html += `
          <tr class="bg-white hover:bg-slate-50">
            <td class="sticky-col bg-white py-2.5 px-4 pl-10 font-semibold text-slate-800">${item.name}</td>
            ${buildCells(vals, { editablePath: `line:${idx}`, valClass: 'text-slate-800' })}
          </tr>
        `;
      }
    });

    const totalIng = getTotalIngresosByMonth();
    html += `
      <tr class="bg-sky-900 text-white font-bold">
        <td class="sticky-col bg-sky-900 py-3 px-4 uppercase tracking-wide">TOTAL INGRESOS</td>
        ${activeIndices.map(m => `<td class="py-3 px-3 text-right tabular-nums">${fmtCOP(totalIng[m])}</td>`).join('')}
        <td class="py-3 px-3.5 text-right tabular-nums bg-sky-950">${fmtCOP(activeIndices.reduce((a, m) => a + totalIng[m], 0))}</td>
        <td class="py-3 px-3 text-right tabular-nums text-sky-200">${fmtPct(calcDelta(totalIng[compareFrom], totalIng[compareTo]).pct, true)}</td>
        <td class="py-3 px-3 text-right tabular-nums text-sky-200">${fmtCOP(calcDelta(totalIng[compareFrom], totalIng[compareTo]).diff)}</td>
      </tr>
    `;

    // Section: GASTOS Y COSTOS
    html += `<tr class="bg-slate-100"><td colspan="${activeIndices.length + 4}" class="py-2 px-4 font-extrabold text-slate-700 uppercase tracking-wider text-[11px]">Gastos y Costos (Consolidado de 7 Empresas — Clic para ver desglose por empresa)</td></tr>`;

    state.gastosCategories.forEach(cat => {
      const vals = getGastoCategoryByMonth(cat.id);
      const isExp = expandedGroups.has(cat.id);
      html += `
        <tr class="bg-white hover:bg-slate-50 cursor-pointer group-toggle" data-group="${cat.id}">
          <td class="sticky-col bg-white py-2.5 px-4 font-bold text-slate-900 flex items-center gap-2">
            <i data-lucide="${isExp ? 'chevron-down' : 'chevron-right'}" class="w-4 h-4 text-slate-500 shrink-0"></i>
            <span>${cat.name}</span>
          </td>
          ${buildCells(vals, { invertDelta: true, valClass: 'font-semibold text-slate-900' })}
        </tr>
      `;
      if (isExp) {
        state.companies.forEach(comp => {
          const cVals = getCompanyGastoWithAdj(comp.id, cat.id);
          const cSum = activeIndices.reduce((a, m) => a + cVals[m], 0);
          if (cSum === 0) return; // hide empty company rows for cleanliness
          html += `
            <tr class="bg-slate-50/50 hover:bg-slate-100/60">
              <td class="sticky-col bg-slate-50 py-2 pl-10 pr-4 text-slate-600 flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                <span>${comp.name}</span>
              </td>
              ${buildCells(cVals, { invertDelta: true, valClass: 'text-slate-600' })}
            </tr>
          `;
        });
      }
    });

    const totalGas = getTotalGastosByMonth();
    html += `
      <tr class="bg-slate-800 text-white font-bold">
        <td class="sticky-col bg-slate-800 py-3 px-4 uppercase tracking-wide">TOTAL COSTOS Y GASTOS</td>
        ${activeIndices.map(m => `<td class="py-3 px-3 text-right tabular-nums">${fmtCOP(totalGas[m])}</td>`).join('')}
        <td class="py-3 px-3.5 text-right tabular-nums bg-slate-900">${fmtCOP(activeIndices.reduce((a, m) => a + totalGas[m], 0))}</td>
        <td class="py-3 px-3 text-right tabular-nums text-slate-300">${fmtPct(calcDelta(totalGas[compareFrom], totalGas[compareTo]).pct, true)}</td>
        <td class="py-3 px-3 text-right tabular-nums text-slate-300">${fmtCOP(calcDelta(totalGas[compareFrom], totalGas[compareTo]).diff)}</td>
      </tr>
    `;

    // Section: UTILIDAD
    const totalUti = getUtilidadByMonth();
    const ytdIng = activeIndices.reduce((a, m) => a + totalIng[m], 0);
    const ytdUti = activeIndices.reduce((a, m) => a + totalUti[m], 0);
    const marginArr = totalIng.map((v, i) => v > 0 ? totalUti[i] / v : 0);

    html += `
      <tr class="bg-emerald-50 border-t-2 border-emerald-300">
        <td class="sticky-col bg-emerald-50 py-3 px-4 font-extrabold text-emerald-950 uppercase">UTILIDAD NETA ($)</td>
        ${buildCells(totalUti, { valClass: 'font-extrabold text-emerald-900' })}
      </tr>
      <tr class="bg-emerald-100/60">
        <td class="sticky-col bg-emerald-100/60 py-2.5 px-4 font-extrabold text-emerald-900 uppercase">UTILIDAD (%)</td>
        ${buildCells(marginArr, { isPct: true, ytdPct: ytdIng > 0 ? ytdUti / ytdIng : 0, valClass: 'font-bold text-emerald-800' })}
      </tr>
    `;

    tbody.innerHTML = html;

    // Bind group expand/collapse
    tbody.querySelectorAll('.group-toggle').forEach(tr => {
      tr.addEventListener('click', () => {
        const g = tr.dataset.group;
        if (expandedGroups.has(g)) expandedGroups.delete(g);
        else expandedGroups.add(g);
        renderConsolidadoTable();
        lucide.createIcons();
      });
    });

    // Bind inline edits
    if (editMode) {
      tbody.querySelectorAll('.editable-input').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const [kind, i1, i2] = e.target.dataset.edit.split(':');
          const m = parseInt(e.target.dataset.month, 10);
          const val = parseFloat(e.target.value) || 0;
          if (kind === 'line') state.ingresos[parseInt(i1, 10)].values[m] = val;
          else state.ingresos[parseInt(i1, 10)].children[parseInt(i2, 10)].values[m] = val;
          persistState(true, true);
          renderAll();
        });
      });
    }
  }

  // --- Render Companies Tab ---
  function renderCompaniesTab() {
    const activeIndices = getActiveMonthIndices();
    const labels = activeIndices.map(m => state.months[m].slice(0, 3));
    const palette = ['#0f172a', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

    function getCompanySeries(compId) {
      const res = new Array(12).fill(0);
      const cats = companyCatFilter === 'all' ? ['admin', 'ventas', 'no_op', 'costos'] : [companyCatFilter];
      cats.forEach(cat => {
        const arr = getCompanyGastoWithAdj(compId, cat);
        for (let m = 0; m < 12; m++) res[m] += (arr[m] || 0);
      });
      return res;
    }

    const datasets = state.companies.map((c, idx) => {
      const series = getCompanySeries(c.id);
      return {
        label: c.short,
        data: activeIndices.map(m => +(series[m] / 1e6).toFixed(1)),
        backgroundColor: palette[idx % palette.length],
        borderRadius: 4
      };
    });

    if (charts.companies) charts.companies.destroy();
    charts.companies = new Chart(document.getElementById('chart-companies').getContext('2d'), {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
          tooltip: {
            callbacks: { label: ctx => `${ctx.dataset.label}: $${ctx.parsed.y.toLocaleString('es-CO')}M` }
          }
        },
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, grid: { color: '#f1f5f9' }, ticks: { callback: v => '$' + v.toLocaleString('es-CO') + 'M' } }
        }
      }
    });

    // Companies Table
    document.getElementById('companies-thead').innerHTML = `
      <tr>
        <th class="sticky-col bg-slate-800 py-3 px-4 min-w-[210px]">Empresa</th>
        ${activeIndices.map(m => `<th class="py-3 px-3 text-right">${state.months[m].slice(0, 3)}</th>`).join('')}
        <th class="py-3 px-3.5 text-right bg-slate-900">TOTAL YTD</th>
        <th class="py-3 px-3 text-right">% Part.</th>
      </tr>
    `;

    const companyRows = state.companies.map(c => {
      const arr = getCompanySeries(c.id);
      const ytd = activeIndices.reduce((a, m) => a + arr[m], 0);
      return { comp: c, arr, ytd };
    });
    const grandTotal = companyRows.reduce((a, b) => a + b.ytd, 0);

    document.getElementById('companies-tbody').innerHTML = companyRows.map((row, idx) => {
      const share = grandTotal > 0 ? (row.ytd / grandTotal) * 100 : 0;
      return `
        <tr class="bg-white hover:bg-slate-50">
          <td class="sticky-col bg-white py-2.5 px-4 font-semibold text-slate-800 flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${palette[idx % palette.length]}"></span>
            ${row.comp.name}
          </td>
          ${activeIndices.map(m => `<td class="py-2.5 px-3 text-right tabular-nums text-slate-700">${fmtCOP(row.arr[m])}</td>`).join('')}
          <td class="py-2.5 px-3.5 text-right tabular-nums font-bold bg-slate-50 text-slate-900">${fmtCOP(row.ytd)}</td>
          <td class="py-2.5 px-3 text-right tabular-nums font-semibold text-sky-700">${share.toFixed(1)}%</td>
        </tr>
      `;
    }).join('');
  }

  // --- Render Audit Alerts ---
  function renderAudit() {
    document.getElementById('audit-badge').textContent = state.auditAlerts.length;
    const list = document.getElementById('audit-list');
    if (state.auditAlerts.length === 0) {
      list.innerHTML = `
        <div class="p-4 rounded-xl border bg-emerald-50 border-emerald-200 flex items-start gap-3">
          <i data-lucide="check-circle-2" class="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"></i>
          <div>
            <h4 class="text-xs font-bold text-emerald-900">Sin inconsistencias detectadas</h4>
            <p class="text-xs text-emerald-700 mt-1">La base está limpia en 0. Sube la descarga contable ERP (PUC) para iniciar la consolidación automática sin errores de fórmula.</p>
          </div>
        </div>
      `;
      return;
    }
    list.innerHTML = state.auditAlerts.map(a => {
      const styles = {
        error: { bg: 'bg-rose-50 border-rose-200', icon: 'alert-octagon', color: 'text-rose-600', badge: 'bg-rose-600 text-white', label: 'Crítico' },
        warning: { bg: 'bg-amber-50 border-amber-200', icon: 'alert-triangle', color: 'text-amber-600', badge: 'bg-amber-500 text-slate-950', label: 'Advertencia' },
        info: { bg: 'bg-sky-50 border-sky-200', icon: 'info', color: 'text-sky-600', badge: 'bg-sky-600 text-white', label: 'Estructura' }
      }[a.severity] || { bg: 'bg-slate-50 border-slate-200', icon: 'info', color: 'text-slate-600', badge: 'bg-slate-600 text-white', label: 'Info' };

      return `
        <div class="p-4 rounded-xl border ${styles.bg} flex items-start gap-3">
          <i data-lucide="${styles.icon}" class="w-5 h-5 ${styles.color} shrink-0 mt-0.5"></i>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${styles.badge}">${styles.label}</span>
              <h4 class="text-xs font-bold text-slate-900">${a.title}</h4>
            </div>
            <p class="text-xs text-slate-600 mt-1.5 leading-relaxed">${a.detail}</p>
          </div>
        </div>
      `;
    }).join('');
  }

  // --- Compute ERP PUC Groupings with Live Exclusion Rules ---
  function computeErpGrouped(erpData) {
    if (!erpData || !erpData.puc) return null;
    const get = (code) => erpData.puc[code]?.vals || new Array(12).fill(0);

    const raw4 = get('4').map(v => -v); // Credit nature -> positive revenue
    const raw51 = get('51').slice();
    const raw5160 = get('5160');
    const raw5165 = get('5165');
    const raw511570 = get('511570');
    const raw52 = get('52').slice();
    const raw53 = get('53').slice();
    const raw54 = get('54').slice();
    const raw6 = get('6').slice();

    const admin = raw51.map((v, i) => {
      let res = v;
      if (pucRules.ex5160) res -= (raw5160[i] || 0);
      if (pucRules.ex5165) res -= (raw5165[i] || 0);
      return res;
    });

    // Prorrateo cuatrimestral de 511570 (IVA Descontable): se divide entre los últimos 4 meses (m-3..m)
    const ivaProrrateDelta = new Array(12).fill(0);
    if (pucRules.prorrate511570) {
      for (let m = 0; m < 12; m++) {
        const val = raw511570[m] || 0;
        if (Math.abs(val) > 0.01) {
          const start = Math.max(0, m - 3);
          const span = m - start + 1;
          const cuota = val / span;
          ivaProrrateDelta[m] -= val;
          for (let k = start; k <= m; k++) {
            ivaProrrateDelta[k] += cuota;
          }
        }
      }
      for (let m = 0; m < 12; m++) {
        admin[m] = Math.round((admin[m] + ivaProrrateDelta[m]) * 100) / 100;
      }
    } else {
      for (let m = 0; m < 12; m++) admin[m] = Math.round(admin[m] * 100) / 100;
    }

    const ventas = raw52;
    const no_op = raw53.map((v, i) => pucRules.ex54 ? v : v + (raw54[i] || 0));
    const costos = raw6;

    return { ingresos: raw4, admin, ventas, no_op, costos, ex5160: raw5160, ex5165: raw5165, ex54: raw54, ivaProrrateDelta, raw511570 };
  }

  function renderErpPreview() {
    const card = document.getElementById('erp-preview-card');
    if (!erpPreview) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    const grouped = computeErpGrouped(erpPreview);
    const compObj = state.companies.find(c => c.id === erpPreview.companyId) || { short: erpPreview.companyId, name: erpPreview.companyId };
    const mCount = erpPreview.monthsDetected || 11;

    document.getElementById('erp-preview-badge').textContent = `${compObj.short} · Ene–${state.months[mCount - 1].slice(0, 3)} 2026`;
    document.getElementById('erp-preview-sub').textContent = `Archivo: ${erpPreview.fileName} — Reglas activas: ${[pucRules.ex5160 ? 'Excl. 5160' : '', pucRules.ex5165 ? 'Excl. 5165' : '', pucRules.ex54 ? 'Excl. 54xx' : '', pucRules.prorrate511570 ? 'Prorrateo 511570 (4m)' : ''].filter(Boolean).join(' · ') || 'Ninguna'}.`;

    const indices = Array.from({ length: mCount }, (_, i) => i);
    document.getElementById('erp-preview-thead').innerHTML = `
      <tr>
        <th class="sticky-col bg-slate-900 py-3 px-4 min-w-[230px]">Rubro Agrupado (PUC)</th>
        ${indices.map(m => `<th class="py-3 px-2.5 text-right">${state.months[m].slice(0, 3)}</th>`).join('')}
        <th class="py-3 px-3 text-right bg-slate-800">TOTAL</th>
      </tr>
    `;

    const hasIva511570 = grouped.raw511570.some(v => Math.abs(v) > 0.01);
    const rows = [
      { label: '51 · Op. Administración (Neto reglas)', arr: grouped.admin, cls: 'font-semibold text-slate-900' },
      ...(hasIva511570 && pucRules.prorrate511570 ? [{ label: '   ↳ Efecto prorrateo 511570 IVA Descontable (4m)', arr: grouped.ivaProrrateDelta, cls: 'text-indigo-600 font-medium bg-indigo-50' }] : []),
      { label: '52 · Op. Ventas', arr: grouped.ventas, cls: 'font-semibold text-slate-900' },
      { label: '53 · No Operacionales', arr: grouped.no_op, cls: 'font-semibold text-slate-900' },
      { label: '6 (61+62) · Costos de Ventas', arr: grouped.costos, cls: 'font-semibold text-slate-900' },
      { label: '4 · Ingresos Contables (Ref. ERP)', arr: grouped.ingresos, cls: 'text-sky-700 font-semibold bg-sky-50/60' }
    ];

    document.getElementById('erp-preview-tbody').innerHTML = rows.map(r => {
      const tot = indices.reduce((a, m) => a + (r.arr[m] || 0), 0);
      return `
        <tr class="hover:bg-slate-50 ${r.cls.includes('bg-') ? 'bg-sky-50/60' : 'bg-white'}">
          <td class="sticky-col ${r.cls.includes('bg-') ? 'bg-sky-50' : 'bg-white'} py-2.5 px-4 ${r.cls}">${r.label}</td>
          ${indices.map(m => `<td class="py-2.5 px-2.5 text-right tabular-nums ${r.cls}">${fmtCOP(r.arr[m])}</td>`).join('')}
          <td class="py-2.5 px-3 text-right tabular-nums font-bold bg-slate-50 text-slate-900">${fmtCOP(tot)}</td>
        </tr>
      `;
    }).join('');
  }

  function renderAdjustments() {
    const activeCount = adjustments.filter(a => a.active).length;
    document.getElementById('adj-active-count').textContent = `${activeCount} de ${adjustments.length} activos`;

    const catNames = { admin: 'Op. Administración', ventas: 'Op. Ventas', no_op: 'No Operacionales', costos: 'Costos' };
    const list = document.getElementById('adjustments-list');

    if (adjustments.length === 0) {
      list.innerHTML = `<p class="text-xs text-slate-400">No hay ajustes gerenciales registrados.</p>`;
      return;
    }

    list.innerHTML = adjustments.map(adj => {
      const comp = state.companies.find(c => c.id === adj.companyId)?.short || adj.companyId;
      const amtColor = adj.amount >= 0 ? 'text-rose-600' : 'text-emerald-600';
      return `
        <div class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border ${adj.active ? 'bg-indigo-50 border-sky-200' : 'bg-slate-50 border-slate-200/80'}">
          <label class="flex items-center gap-3 cursor-pointer flex-1 min-w-[240px]">
            <input type="checkbox" class="adj-toggle" data-id="${adj.id}" ${adj.active ? 'checked' : ''} />
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-900 text-white">${comp}</span>
                <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">${state.months[adj.month]}</span>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">${catNames[adj.category] || adj.category}</span>
                ${adj.puc ? `<span class="text-[10px] font-bold text-slate-500">PUC ${adj.puc}</span>` : ''}
              </div>
              <p class="text-xs font-medium text-slate-800 mt-1">${adj.reason}</p>
            </div>
          </label>
          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs font-extrabold tabular-nums ${amtColor}">${adj.amount >= 0 ? '+' : ''}${fmtCOP(adj.amount)}</span>
            <button class="adj-del text-slate-400 hover:text-rose-600 p-1" data-id="${adj.id}" title="Eliminar ajuste">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.adj-toggle').forEach(chk => {
      chk.addEventListener('change', e => {
        const item = adjustments.find(a => a.id === e.target.dataset.id);
        if (item) { item.active = e.target.checked; persistState(true); renderAll(); }
      });
    });

    list.querySelectorAll('.adj-del').forEach(btn => {
      btn.addEventListener('click', () => {
        adjustments = adjustments.filter(a => a.id !== btn.dataset.id);
        persistState(true);
        renderAll();
      });
    });
  }

  // --- Real Client-Side Excel Upload (SheetJS: Supports BOTH Raw ERP PUC & Consolidado) ---
  function handleExcelFile(file) {
    const status = document.getElementById('upload-status');
    status.classList.remove('hidden', 'bg-rose-50', 'text-rose-700', 'bg-emerald-50', 'text-emerald-800');
    status.classList.add('bg-sky-50', 'text-sky-700');
    status.textContent = `Analizando "${file.name}"...`;

    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });

        // Detect if it's a Raw ERP PUC Export ("Consulta de tabla_ comparativa de saldos")
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const rowsAoA = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: null });
        const hasPucFormat = rowsAoA.some(r => typeof r[0] === 'string' && /^(4|51|52|53|61)\s*-\s*/.test(r[0].trim()));

        if (hasPucFormat) {
          // Find month header row (Mes 1, Mes 2...)
          let monthCols = [];
          for (let r = 0; r < Math.min(10, rowsAoA.length); r++) {
            const row = rowsAoA[r];
            const found = [];
            row.forEach((cell, idx) => {
              if (typeof cell === 'string' && /^Mes\s*\d+/i.test(cell.trim())) {
                const mNum = parseInt(cell.replace(/\D/g, ''), 10);
                if (mNum >= 1 && mNum <= 12) found.push({ col: idx, monthIdx: mNum - 1 });
              }
            });
            if (found.length > 0) { monthCols = found; break; }
          }
          if (monthCols.length === 0) throw new Error('No se encontraron columnas "Mes 1", "Mes 2"... en el archivo ERP.');

          const pucMap = {};
          rowsAoA.forEach(row => {
            if (typeof row[0] !== 'string' || !row[0].includes(' - ')) return;
            const [rawCode, ...rest] = row[0].split(' - ');
            const code = rawCode.trim();
            if (!/^\d+$/.test(code) || code.length > 6) return;
            const vals = new Array(12).fill(0);
            monthCols.forEach(mc => {
              const v = row[mc.col];
              vals[mc.monthIdx] = typeof v === 'number' ? Math.round(v * 100) / 100 : 0;
            });
            pucMap[code] = { name: rest.join(' - ').trim(), vals };
          });

          const targetComp = document.getElementById('erp-company-select').value;
          erpPreview = {
            fileName: file.name,
            companyId: targetComp,
            monthsDetected: monthCols.length,
            puc: pucMap
          };

          status.classList.remove('bg-sky-50', 'text-sky-700');
          status.classList.add('bg-emerald-50', 'text-emerald-800', 'border', 'border-emerald-200');
          status.innerHTML = `<strong>¡Descarga ERP detectada!</strong> Se leyeron <strong>${Object.keys(pucMap).length} cuentas PUC</strong> (${monthCols.length} meses). Revisa la Vista Previa abajo y haz clic en <strong>"Aplicar esta carga ERP al Consolidado"</strong>.`;
          renderErpPreview();
          lucide.createIcons();
          return;
        }

        // Otherwise try Consolidated Workbook format
        const sheetName = wb.SheetNames.find(n => n.toUpperCase().includes('CONSOLIDADO'));
        if (!sheetName) throw new Error('El archivo no tiene formato ERP (códigos PUC) ni hoja CONSOLIDADO-UTILIDAD.');

        const ws = wb.Sheets[sheetName];
        const cellNum = (addr) => {
          const c = ws[addr];
          return c && typeof c.v === 'number' ? Math.round(c.v * 100) / 100 : 0;
        };
        const cols = ['E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'];
        const readRow = (r) => cols.map(col => cellNum(`${col}${r}`));

        state.ingresos[0].values = readRow(3);
        state.ingresos[1].children[0].values = readRow(5);
        state.ingresos[1].children[1].values = readRow(6);
        state.ingresos[1].children[2].values = readRow(7);
        state.ingresos[1].children[3].values = readRow(8);
        [10, 11, 12, 13, 14, 15, 16, 17, 18].forEach((r, idx) => {
          state.ingresos[2].children[idx].values = readRow(r);
        });
        state.ingresos[3].values = readRow(19);
        state.ingresos[4].values = readRow(20);

        const totalIng = getTotalIngresosByMonth();
        let active = 0;
        for (let m = 0; m < 12; m++) if (totalIng[m] > 0) active = m + 1;
        state.activeMonthsCount = Math.max(active, 1);
        state.sourceFile = file.name;

        document.getElementById('source-file-label').textContent = `Fuente: ${file.name}`;
        status.classList.remove('bg-sky-50', 'text-sky-700');
        status.classList.add('bg-emerald-50', 'text-emerald-800', 'border', 'border-emerald-200');
        status.innerHTML = `<strong>¡Consolidado cargado!</strong> Se detectaron <strong>${state.activeMonthsCount} meses</strong> con información.`;

        populateCompareSelects();
        persistState(true);
        renderAll();
      } catch (err) {
        status.classList.remove('bg-sky-50', 'text-sky-700');
        status.classList.add('bg-rose-50', 'text-rose-700', 'border', 'border-rose-200');
        status.textContent = 'Error al leer el archivo: ' + err.message;
      }
    };
    reader.readAsArrayBuffer(file);
  }

  // --- Export Executive Styled Excel (ExcelJS with live formulas, colors & 2 sheets) ---
  async function exportCleanExcel() {
    if (typeof ExcelJS === 'undefined') {
      alert('No se pudo cargar la librería de estilos ExcelJS. Verifica tu conexión a internet.');
      return;
    }

    const activeIndices = getActiveMonthIndices();
    const mCount = activeIndices.length;
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Consolidado de Utilidad 2026';
    wb.created = new Date();

    const colLetter = (n) => {
      let s = '';
      while (n > 0) {
        const mod = (n - 1) % 26;
        s = String.fromCharCode(65 + mod) + s;
        n = Math.floor((n - mod) / 26);
      }
      return s;
    };

    const CURRENCY_FMT = '$#,##0;($#,##0);"-"';
    const PCT_FMT = '0.0%';
    const thinBorder = { style: 'thin', color: { argb: 'FFE2E8F0' } };
    const medBottom = { style: 'medium', color: { argb: 'FF0F172A' } };
    const doubleBottom = { style: 'double', color: { argb: 'FF065F46' } };

    // ==================== SHEET 1: CONSOLIDADO-UTILIDAD ====================
    const ws = wb.addWorksheet('CONSOLIDADO-UTILIDAD', {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: true }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
    });

    const totalColIdx = 1 + mCount + 1;       // TOTAL YTD
    const pctMomColIdx = totalColIdx + 1;     // % MoM
    const diffMomColIdx = totalColIdx + 2;    // $ MoM
    const lastColLetter = colLetter(diffMomColIdx);
    const firstMonthLetter = colLetter(2);
    const lastMonthLetter = colLetter(1 + mCount);
    const fromColLetter = colLetter(2 + activeIndices.indexOf(compareFrom));
    const toColLetter = colLetter(2 + activeIndices.indexOf(compareTo));
    const compLbl = `${state.months[compareFrom].slice(0, 3)} - ${state.months[compareTo].slice(0, 3)}`;

    // Row 1: Executive Title Banner
    ws.mergeCells(`A1:${lastColLetter}1`);
    const titleCell = ws.getCell('A1');
    titleCell.value = `CONSOLIDADO DE UTILIDAD ${state.year} — REPORTE EJECUTIVO`;
    titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 30;

    // Row 2: Subtitle
    ws.mergeCells(`A2:${lastColLetter}2`);
    const subCell = ws.getCell('A2');
    const todayStr = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
    subCell.value = `Fuente: ${state.sourceFile}   |   Generado el ${todayStr}   |   Cifras en Pesos Colombianos ($ COP)`;
    subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFCBD5E1' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(2).height = 20;

    ws.getRow(3).height = 8; // Spacer

    // Row 4: Table Headers
    const headers = [
      'CONCEPTO / RUBRO',
      ...activeIndices.map(m => state.months[m]),
      'TOTAL YTD',
      `% ${compLbl}`,
      `$ ${compLbl}`
    ];
    const headerRow = ws.getRow(4);
    headerRow.values = headers;
    headerRow.height = 24;
    headerRow.eachCell((cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colNumber === totalColIdx ? 'FF0F172A' : (colNumber > totalColIdx ? 'FF0369A1' : 'FF1E293B') } };
      cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 ? 'left' : 'right', indent: colNumber === 1 ? 1 : 0 };
      cell.border = { top: thinBorder, bottom: medBottom, left: thinBorder, right: thinBorder };
    });

    // Helper to add a section banner row
    const addSectionBanner = (label, bgHex, textHex) => {
      const r = ws.addRow([label]);
      ws.mergeCells(`A${r.number}:${lastColLetter}${r.number}`);
      const c = r.getCell(1);
      c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: textHex } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
      c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      r.height = 22;
      return r.number;
    };

    // Helper to add a data row with live YTD & MoM formulas
    const addDataRow = (label, arr, opts = {}) => {
      const vals = [label, ...activeIndices.map(m => Math.round(arr[m] || 0))];
      const r = ws.addRow(vals);
      const rn = r.number;
      r.height = opts.height || 20;

      // Live formulas for YTD, % MoM, $ MoM
      const ytdCell = r.getCell(totalColIdx);
      ytdCell.value = { formula: `SUM(${firstMonthLetter}${rn}:${lastMonthLetter}${rn})` };

      const pctCell = r.getCell(pctMomColIdx);
      pctCell.value = { formula: `IFERROR((${toColLetter}${rn}-${fromColLetter}${rn})/ABS(${fromColLetter}${rn}),0)` };

      const diffCell = r.getCell(diffMomColIdx);
      diffCell.value = { formula: `${toColLetter}${rn}-${fromColLetter}${rn}` };

      for (let c = 1; c <= diffMomColIdx; c++) {
        const cell = r.getCell(c);
        cell.font = {
          name: 'Calibri',
          size: opts.fontSize || 10,
          bold: !!opts.bold,
          color: { argb: opts.textColor || 'FF0F172A' }
        };
        if (opts.bgColor) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: opts.bgColor } };
        } else if (c === totalColIdx) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        cell.border = {
          top: opts.topBorder || thinBorder,
          bottom: opts.bottomBorder || thinBorder,
          left: thinBorder,
          right: thinBorder
        };
        if (c === 1) {
          cell.alignment = { vertical: 'middle', horizontal: 'left', indent: opts.indent || 0 };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = (c === pctMomColIdx) ? PCT_FMT : CURRENCY_FMT;
        }
      }
      return rn;
    };

    // --- INGRESOS ---
    addSectionBanner('INGRESOS POR UNIDAD DE NEGOCIO', 'FFE0F2FE', 'FF0C4A6E');
    const topIngRows = [];

    state.ingresos.forEach(item => {
      if (item.id === 'ing_erp' && getIngresoValues(item).every(v => v === 0)) return;
      if (item.type === 'group') {
        // Reserve group header row and fill with SUM of children
        const groupRowNum = addDataRow(item.name, new Array(12).fill(0), { bold: true, bgColor: 'FFF8FAFC', indent: 1 });
        topIngRows.push(groupRowNum);
        const childStart = groupRowNum + 1;
        item.children.forEach(ch => {
          addDataRow(ch.name, ch.values, { indent: 3, textColor: 'FF475569' });
        });
        const childEnd = ws.lastRow.number;
        // Replace group row month values with real SUM formulas
        const gRow = ws.getRow(groupRowNum);
        for (let i = 0; i < mCount; i++) {
          const cl = colLetter(2 + i);
          gRow.getCell(2 + i).value = { formula: `SUM(${cl}${childStart}:${cl}${childEnd})` };
        }
      } else {
        const rn = addDataRow(item.name, item.values, { bold: true, indent: 1 });
        topIngRows.push(rn);
      }
    });

    // TOTAL INGRESOS (real formula summing top-level income rows)
    const totalIngRowNum = addDataRow('TOTAL INGRESOS', new Array(12).fill(0), {
      bold: true, height: 24, bgColor: 'FF0C4A6E', textColor: 'FFFFFFFF', indent: 1,
      topBorder: medBottom, bottomBorder: medBottom
    });
    const tIngRow = ws.getRow(totalIngRowNum);
    for (let i = 0; i < mCount; i++) {
      const cl = colLetter(2 + i);
      tIngRow.getCell(2 + i).value = { formula: topIngRows.map(r => `${cl}${r}`).join('+') };
    }

    ws.addRow([]).height = 10;

    // --- GASTOS Y COSTOS ---
    addSectionBanner('GASTOS Y COSTOS CONSOLIDADOS', 'FFF1F5F9', 'FF334155');
    const gastoStart = ws.lastRow.number + 1;
    state.gastosCategories.forEach(cat => {
      addDataRow(cat.name, getGastoCategoryByMonth(cat.id), { indent: 1 });
    });
    const gastoEnd = ws.lastRow.number;

    const totalGasRowNum = addDataRow('TOTAL COSTOS Y GASTOS', new Array(12).fill(0), {
      bold: true, height: 24, bgColor: 'FF1E293B', textColor: { argb: 'FFFFFFFF' }.argb, indent: 1,
      topBorder: medBottom, bottomBorder: medBottom
    });
    const tGasRow = ws.getRow(totalGasRowNum);
    for (let i = 0; i < mCount; i++) {
      const cl = colLetter(2 + i);
      tGasRow.getCell(2 + i).value = { formula: `SUM(${cl}${gastoStart}:${cl}${gastoEnd})` };
    }

    ws.addRow([]).height = 10;

    // --- UTILIDAD NETA ($) ---
    const utiRowNum = addDataRow('UTILIDAD NETA ($)', new Array(12).fill(0), {
      bold: true, fontSize: 11, height: 26, bgColor: 'FFD1FAE5', textColor: 'FF064E3B', indent: 1,
      topBorder: medBottom, bottomBorder: doubleBottom
    });
    const utiRow = ws.getRow(utiRowNum);
    for (let i = 0; i < mCount; i++) {
      const cl = colLetter(2 + i);
      utiRow.getCell(2 + i).value = { formula: `${cl}${totalIngRowNum}-${cl}${totalGasRowNum}` };
    }

    // --- UTILIDAD (%) ---
    const marginRow = ws.addRow(['MARGEN DE UTILIDAD (%)']);
    const mrn = marginRow.number;
    marginRow.height = 23;
    for (let i = 0; i < mCount; i++) {
      const cl = colLetter(2 + i);
      marginRow.getCell(2 + i).value = { formula: `IFERROR(${cl}${utiRowNum}/${cl}${totalIngRowNum},0)` };
    }
    const ytdColL = colLetter(totalColIdx);
    marginRow.getCell(totalColIdx).value = { formula: `IFERROR(${ytdColL}${utiRowNum}/${ytdColL}${totalIngRowNum},0)` };
    marginRow.getCell(pctMomColIdx).value = { formula: `${toColLetter}${mrn}-${fromColLetter}${mrn}` };
    marginRow.getCell(diffMomColIdx).value = '—';

    for (let c = 1; c <= diffMomColIdx; c++) {
      const cell = marginRow.getCell(c);
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF065F46' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
      cell.border = { top: thinBorder, bottom: medBottom, left: thinBorder, right: thinBorder };
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right', indent: c === 1 ? 1 : 0 };
      if (c > 1 && c < diffMomColIdx) cell.numFmt = PCT_FMT;
    }

    // Column widths (prevents ### and scientific notation!)
    ws.getColumn(1).width = 40;
    for (let c = 2; c <= 1 + mCount; c++) ws.getColumn(c).width = 17;
    ws.getColumn(totalColIdx).width = 20;
    ws.getColumn(pctMomColIdx).width = 14;
    ws.getColumn(diffMomColIdx).width = 18;

    // ==================== SHEET 2: DESGLOSE POR EMPRESA ====================
    const ws2 = wb.addWorksheet('POR EMPRESA', {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: true }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
    });
    const lastCol2 = colLetter(1 + mCount + 2);
    ws2.mergeCells(`A1:${lastCol2}1`);
    ws2.getCell('A1').value = `DESGLOSE DE COSTOS Y GASTOS POR EMPRESA — ${state.year}`;
    ws2.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    ws2.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    ws2.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws2.getRow(1).height = 28;

    ws2.mergeCells(`A2:${lastCol2}2`);
    ws2.getCell('A2').value = 'Total de Costos y Gastos consolidados por sociedad (Admin + Ventas + No Operacionales + Costos)';
    ws2.getCell('A2').font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFCBD5E1' } };
    ws2.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    ws2.getCell('A2').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws2.getRow(2).height = 20;
    ws2.getRow(3).height = 8;

    const h2 = ws2.getRow(4);
    h2.values = ['EMPRESA / SOCIEDAD', ...activeIndices.map(m => state.months[m]), 'TOTAL YTD', '% PART.'];
    h2.height = 24;
    h2.eachCell((cell, col) => {
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: col === totalColIdx ? 'FF0F172A' : 'FF1E293B' } };
      cell.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'right', indent: col === 1 ? 1 : 0 };
      cell.border = { top: thinBorder, bottom: medBottom, left: thinBorder, right: thinBorder };
    });

    const compStart = 5;
    const compEnd = 5 + state.companies.length - 1;
    const compTotRowNum = compEnd + 1;

    state.companies.forEach((comp) => {
      const vals = activeIndices.map(m => {
        return ['admin', 'ventas', 'no_op', 'costos'].reduce((acc, cat) => {
          const arr = getCompanyGastoWithAdj(comp.id, cat);
          return acc + Math.round(arr[m] || 0);
        }, 0);
      });
      const r = ws2.addRow([comp.name, ...vals]);
      const rn = r.number;
      r.height = 20;
      r.getCell(totalColIdx).value = { formula: `SUM(${firstMonthLetter}${rn}:${lastMonthLetter}${rn})` };
      r.getCell(totalColIdx + 1).value = { formula: `IFERROR(${colLetter(totalColIdx)}${rn}/${colLetter(totalColIdx)}$${compTotRowNum},0)` };
      for (let c = 1; c <= totalColIdx + 1; c++) {
        const cell = r.getCell(c);
        cell.font = { name: 'Calibri', size: 10, bold: c === totalColIdx, color: { argb: 'FF0F172A' } };
        cell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
        cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right', indent: c === 1 ? 1 : 0 };
        if (c > 1) cell.numFmt = c === totalColIdx + 1 ? PCT_FMT : CURRENCY_FMT;
      }
    });

    const totCompRow = ws2.addRow(['TOTAL COSTOS Y GASTOS']);
    totCompRow.height = 24;
    for (let i = 0; i < mCount; i++) {
      const cl = colLetter(2 + i);
      totCompRow.getCell(2 + i).value = { formula: `SUM(${cl}${compStart}:${cl}${compEnd})` };
    }
    totCompRow.getCell(totalColIdx).value = { formula: `SUM(${firstMonthLetter}${compTotRowNum}:${lastMonthLetter}${compTotRowNum})` };
    totCompRow.getCell(totalColIdx + 1).value = { formula: `SUM(${colLetter(totalColIdx + 1)}${compStart}:${colLetter(totalColIdx + 1)}${compEnd})` };
    for (let c = 1; c <= totalColIdx + 1; c++) {
      const cell = totCompRow.getCell(c);
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
      cell.border = { top: medBottom, bottom: medBottom, left: thinBorder, right: thinBorder };
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right', indent: c === 1 ? 1 : 0 };
      if (c > 1) cell.numFmt = c === totalColIdx + 1 ? PCT_FMT : CURRENCY_FMT;
    }

    ws2.getColumn(1).width = 34;
    for (let c = 2; c <= 1 + mCount; c++) ws2.getColumn(c).width = 17;
    ws2.getColumn(totalColIdx).width = 20;
    ws2.getColumn(totalColIdx + 1).width = 13;

    // Trigger browser download
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Consolidado_Utilidad_${state.year}_Ejecutivo.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // --- Tabs & Events ---
  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));
    document.getElementById(`tab-${tabId}`).classList.remove('hidden');

    document.querySelectorAll('.tab-btn').forEach(btn => {
      if (btn.dataset.tab === tabId) {
        btn.classList.add('bg-white', 'text-slate-900', 'shadow-sm');
        btn.classList.remove('text-slate-300', 'hover:text-white');
      } else {
        btn.classList.remove('bg-white', 'text-slate-900', 'shadow-sm');
        btn.classList.add('text-slate-300', 'hover:text-white');
      }
    });

    document.querySelectorAll('.tab-btn-mobile').forEach(btn => {
      if (btn.dataset.tab === tabId) {
        btn.classList.add('bg-white', 'text-slate-900');
        btn.classList.remove('text-slate-300');
      } else {
        btn.classList.remove('bg-white', 'text-slate-900');
        btn.classList.add('text-slate-300');
      }
    });

    if (tabId === 'empresas') renderCompaniesTab();
    lucide.createIcons();
  }

  function renderCompanyLoadPills() {
    const el = document.getElementById('company-load-pills');
    if (!el) return;
    const selectedCid = document.getElementById('erp-company-select')?.value || 'jdr';
    el.innerHTML = state.companies.map(c => {
      const g = state.gastosByCompany[c.id] || {};
      const total = ['admin', 'ventas', 'no_op', 'costos'].reduce((acc, cat) =>
        acc + (g[cat] || []).reduce((a, b) => a + Math.abs(b || 0), 0), 0
      );
      const hasData = total > 0;
      const isSelected = c.id === selectedCid;
      const cls = isSelected
        ? 'bg-slate-900 text-white border-slate-900'
        : (hasData ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100');
      return `<button type="button" data-pick-comp="${c.id}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${cls}">
        <span>${hasData ? '✓' : '○'}</span>
        <span>${c.short}</span>
      </button>`;
    }).join('');

    el.querySelectorAll('[data-pick-comp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.pickComp;
        const sel = document.getElementById('erp-company-select');
        if (sel) sel.value = cid;
        if (erpPreview) {
          erpPreview.companyId = cid;
          renderErpPreview();
        }
        renderCompanyLoadPills();
      });
    });
  }

  function renderAll() {
    renderKPIs();
    renderCharts();
    renderMoversAndNotes();
    renderConsolidadoTable();
    if (activeTab === 'empresas') renderCompaniesTab();
    renderAudit();
    renderErpPreview();
    renderAdjustments();
    renderCompanyLoadPills();
    lucide.createIcons();
  }

  // Init listeners
  document.addEventListener('DOMContentLoaded', () => {
    // Check auth gate session
    if (sessionStorage.getItem(AUTH_SESSION_KEY) === '1') {
      unlockApp();
    }
    document.getElementById('auth-form').addEventListener('submit', async e => {
      e.preventDefault();
      const val = document.getElementById('auth-password').value;
      const err = document.getElementById('auth-error');
      const h = await sha256Hex(val);
      if (h === AUTH_HASH) {
        err.classList.add('hidden');
        unlockApp();
      } else {
        err.classList.remove('hidden');
        document.getElementById('auth-password').select();
      }
    });
    document.getElementById('btn-logout').addEventListener('click', lockApp);

    populateCompareSelects();
    const adjMonthSel = document.getElementById('adj-month');
    state.months.forEach((m, idx) => adjMonthSel.add(new Option(m, idx)));

    // PUC Rule checkboxes
    document.getElementById('rule-ex-5160').addEventListener('change', e => { pucRules.ex5160 = e.target.checked; renderErpPreview(); });
    document.getElementById('rule-ex-5165').addEventListener('change', e => { pucRules.ex5165 = e.target.checked; renderErpPreview(); });
    document.getElementById('rule-ex-54').addEventListener('change', e => { pucRules.ex54 = e.target.checked; renderErpPreview(); });
    document.getElementById('rule-prorrate-511570').addEventListener('change', e => { pucRules.prorrate511570 = e.target.checked; renderErpPreview(); });

    // Reset to zero button
    document.getElementById('btn-reset-zero').addEventListener('click', () => {
      state = JSON.parse(JSON.stringify(window.INITIAL_DATA));
      erpPreview = null;
      adjustments = [];
      selectedPeriod = 'ytd';
      compareFrom = 6;
      compareTo = 7;
      localStorage.removeItem(LS_STATE_KEY);
      document.getElementById('source-file-label').textContent = `Fuente: ${state.sourceFile}`;
      document.getElementById('status-pill').innerHTML = `<span class="w-2 h-2 rounded-full bg-sky-500"></span> Base en 0 · Lista para cargar descarga ERP`;
      document.getElementById('upload-status').classList.add('hidden');
      populateCompareSelects();
      renderAll();
    });

    // Sync erpPreview.companyId whenever user changes target company dropdown
    document.getElementById('erp-company-select').addEventListener('change', e => {
      if (erpPreview) {
        erpPreview.companyId = e.target.value;
        renderErpPreview();
      }
      renderCompanyLoadPills();
    });

    // Apply ERP Preview to Consolidado
    document.getElementById('btn-apply-erp').addEventListener('click', () => {
      if (!erpPreview) return;
      ensurePerCompanyErpIngresos();
      const grouped = computeErpGrouped(erpPreview);
      // Always read the currently selected company from the dropdown!
      const cid = document.getElementById('erp-company-select').value;
      erpPreview.companyId = cid;

      state.gastosByCompany[cid] = {
        admin: grouped.admin,
        ventas: grouped.ventas,
        no_op: grouped.no_op,
        costos: grouped.costos
      };

      // Store Cuenta 4 per company (NEVER overwrites other companies!)
      const includeIng4 = document.getElementById('rule-include-ing4').checked;
      if (includeIng4) {
        const erpIngGroup = state.ingresos.find(i => i.id === 'ing_erp');
        if (erpIngGroup && erpIngGroup.children) {
          const compChild = erpIngGroup.children.find(ch => ch.id === `erp_ing_${cid}`);
          if (compChild) {
            compChild.values = grouped.ingresos.slice();
          }
        }
      }

      const prevMonths = state.activeMonthsCount || 0;
      const newMonths = erpPreview.monthsDetected || 11;
      // Keep the max months loaded across companies (or set to newMonths if coming from 12-month zero state)
      const hadAnyData = state.companies.some(c => c.id !== cid && ['admin','ventas','no_op','costos'].some(cat => (state.gastosByCompany[c.id]?.[cat] || []).some(v => v !== 0)));
      state.activeMonthsCount = hadAnyData ? Math.max(prevMonths, newMonths) : newMonths;
      compareFrom = Math.max(0, state.activeMonthsCount - 2);
      compareTo = Math.max(0, state.activeMonthsCount - 1);

      const compName = state.companies.find(c => c.id === cid)?.name || cid;
      state.sourceFile = `Consolidado Multi-Empresa (Último: ${compName})`;
      document.getElementById('source-file-label').textContent = `Fuente: ${state.sourceFile}`;
      document.getElementById('status-pill').innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Guardado: ${compName} sumado al consolidado`;

      const status = document.getElementById('upload-status');
      status.classList.remove('hidden', 'bg-rose-50', 'text-rose-700');
      status.classList.add('bg-emerald-50', 'text-emerald-800', 'border', 'border-emerald-200');
      status.innerHTML = `<strong>¡${compName} sumado al Consolidado!</strong> Sus costos, gastos${includeIng4 ? ' e ingresos (Cuenta 4)' : ''} se guardaron en su propia empresa sin borrar las demás.`;

      populateCompareSelects();
      persistState(true);
      renderAll();
    });

    // Add new Managerial Adjustment
    document.getElementById('add-adj-form').addEventListener('submit', e => {
      e.preventDefault();
      const amount = parseFloat(document.getElementById('adj-amount').value);
      const reason = document.getElementById('adj-reason').value.trim();
      if (isNaN(amount) || !reason) return;
      adjustments.unshift({
        id: 'adj-' + Date.now(),
        companyId: document.getElementById('adj-company').value,
        month: parseInt(document.getElementById('adj-month').value, 10),
        category: document.getElementById('adj-cat').value,
        puc: '',
        amount,
        reason,
        active: true
      });
      document.getElementById('adj-amount').value = '';
      document.getElementById('adj-reason').value = '';
      persistState(true);
      renderAll();
    });

    // Google Sheets Modal bindings
    const gsModal = document.getElementById('gsheets-modal');
    const gsUrlInp = document.getElementById('gsheets-url-input');
    const gsPinInp = document.getElementById('gsheets-pin-input');
    const gsMsg = document.getElementById('gsheets-msg');

    document.getElementById('btn-gsheets-modal').addEventListener('click', () => {
      gsUrlInp.value = gsheetsUrl;
      gsPinInp.value = gsheetsPin;
      gsMsg.classList.add('hidden');
      gsModal.classList.remove('hidden');
      lucide.createIcons();
    });
    document.getElementById('btn-close-gsheets').addEventListener('click', () => gsModal.classList.add('hidden'));
    gsModal.addEventListener('click', e => { if (e.target === gsModal) gsModal.classList.add('hidden'); });

    document.getElementById('btn-gsheets-save').addEventListener('click', async () => {
      gsheetsUrl = normalizeAppsScriptUrl(gsUrlInp.value);
      gsUrlInp.value = gsheetsUrl;
      gsheetsPin = gsPinInp.value.trim();
      if (!gsheetsUrl) {
        gsMsg.className = 'rounded-xl p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200';
        gsMsg.textContent = 'Pega primero la URL de tu Google Apps Script (terminada en /exec).';
        return;
      }
      localStorage.setItem(LS_GSHEETS_URL, gsheetsUrl);
      localStorage.setItem(LS_GSHEETS_PIN, gsheetsPin);
      await syncPushToGoogleSheets(true);
    });

    document.getElementById('btn-gsheets-pull').addEventListener('click', async () => {
      gsheetsUrl = normalizeAppsScriptUrl(gsUrlInp.value);
      gsUrlInp.value = gsheetsUrl;
      gsheetsPin = gsPinInp.value.trim();
      if (!gsheetsUrl) {
        gsMsg.className = 'rounded-xl p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200';
        gsMsg.textContent = 'Pega primero la URL de tu Google Apps Script.';
        return;
      }
      localStorage.setItem(LS_GSHEETS_URL, gsheetsUrl);
      localStorage.setItem(LS_GSHEETS_PIN, gsheetsPin);
      await syncPullFromGoogleSheets(true);
    });

    document.getElementById('btn-gsheets-share').addEventListener('click', () => {
      const url = gsUrlInp.value.trim() || gsheetsUrl;
      if (!url) {
        gsMsg.className = 'rounded-xl p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200';
        gsMsg.textContent = 'Primero pega la URL de Google Apps Script.';
        return;
      }
      const share = `${window.location.origin}${window.location.pathname}?api=${encodeURIComponent(url)}`;
      navigator.clipboard.writeText(share).then(() => {
        gsMsg.className = 'rounded-xl p-3 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
        gsMsg.textContent = '¡Enlace conectado copiado! Cualquier persona que lo abra cargará los datos directo de tu Google Sheet.';
      });
    });

    document.getElementById('btn-copy-script').addEventListener('click', async () => {
      try {
        const res = await fetch('google-apps-script.gs');
        const code = await res.text();
        await navigator.clipboard.writeText(code);
        gsMsg.className = 'rounded-xl p-3 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
        gsMsg.textContent = '¡Código de Google Apps Script copiado al portapapeles! Pégalo en Extensiones → Apps Script de tu Google Sheet.';
      } catch (err) {
        gsMsg.className = 'rounded-xl p-3 text-xs bg-rose-50 text-rose-700 border border-rose-200';
        gsMsg.textContent = 'No se pudo copiar automáticamente; abre google-apps-script.gs desde el repositorio.';
      }
    });

    // If state was restored from localStorage, update labels
    if (localStorage.getItem(LS_STATE_KEY)) {
      document.getElementById('source-file-label').textContent = `Fuente: ${state.sourceFile}`;
      document.getElementById('status-pill').innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Guardado automático activo`;
    }
    // If Google Sheets URL is already configured, pull latest on boot!
    if (gsheetsUrl) {
      syncPullFromGoogleSheets(false);
    }

    document.querySelectorAll('.tab-btn, .tab-btn-mobile').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('period-select').addEventListener('change', e => {
      selectedPeriod = e.target.value;
      renderAll();
    });

    document.getElementById('compare-from').addEventListener('change', e => {
      compareFrom = parseInt(e.target.value, 10);
      renderAll();
    });

    document.getElementById('compare-to').addEventListener('change', e => {
      compareTo = parseInt(e.target.value, 10);
      renderAll();
    });

    document.getElementById('unit-select').addEventListener('change', e => {
      unitMode = e.target.value;
      renderAll();
    });

    document.getElementById('company-cat-filter').addEventListener('change', e => {
      companyCatFilter = e.target.value;
      renderCompaniesTab();
    });

    document.getElementById('btn-toggle-edit').addEventListener('click', () => {
      editMode = !editMode;
      const btn = document.getElementById('btn-toggle-edit');
      if (editMode) {
        btn.classList.add('bg-sky-600', 'text-white', 'border-sky-600');
        btn.classList.remove('bg-white', 'text-slate-700', 'border-slate-300');
        btn.querySelector('span').textContent = 'Editando (Clic para terminar)';
        expandedGroups.add('funeraria');
        expandedGroups.add('juridica');
      } else {
        btn.classList.remove('bg-sky-600', 'text-white', 'border-sky-600');
        btn.classList.add('bg-white', 'text-slate-700', 'border-slate-300');
        btn.querySelector('span').textContent = 'Modo Edición (Ingresos)';
      }
      renderConsolidadoTable();
      lucide.createIcons();
    });

    document.getElementById('btn-expand-all').addEventListener('click', () => {
      const all = ['funeraria', 'juridica', 'admin', 'ventas', 'no_op', 'costos'];
      if (expandedGroups.size === all.length) expandedGroups.clear();
      else all.forEach(g => expandedGroups.add(g));
      renderConsolidadoTable();
      lucide.createIcons();
    });

    document.getElementById('add-note-form').addEventListener('submit', e => {
      e.preventDefault();
      const inp = document.getElementById('new-note-text');
      const txt = inp.value.trim();
      if (!txt) return;
      if (!state.customNotes) state.customNotes = [];
      state.customNotes.push({ tag: 'Gerencia · Nuevo', text: txt });
      inp.value = '';
      persistState(true);
      renderMoversAndNotes();
    });

    document.getElementById('btn-export-xlsx').addEventListener('click', exportCleanExcel);

    // Drag & Drop Excel
    const dz = document.getElementById('dropzone');
    const fi = document.getElementById('file-input');
    dz.addEventListener('click', () => fi.click());
    fi.addEventListener('change', e => {
      if (e.target.files[0]) {
        handleExcelFile(e.target.files[0]);
        e.target.value = '';
      }
    });
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dropzone-active'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dropzone-active'));
    dz.addEventListener('drop', e => {
      e.preventDefault();
      dz.classList.remove('dropzone-active');
      if (e.dataTransfer.files[0]) handleExcelFile(e.dataTransfer.files[0]);
    });

    renderAll();
  });
})();
