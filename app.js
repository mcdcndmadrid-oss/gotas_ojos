(() => {
  const DOSES = [
    { key: 'desayuno', label: 'Desayuno', time: '08:00' },
    { key: 'comida', label: 'Comida', time: '14:00' },
    { key: 'merienda', label: 'Merienda', time: '17:30' },
    { key: 'cena', label: 'Cena', time: '21:00' },
  ];

  const START_KEY = 'gotasStartDate';
  const START_DOSE_KEY = 'gotasStartDose';
  const LOG_KEY = 'gotasLog';
  const DEFAULT_START = '2026-08-26';
  const DEFAULT_START_DOSE = 'comida';

  const RANGE_BEFORE = 3;
  const RANGE_AFTER = 60;

  function getStartDate() {
    return localStorage.getItem(START_KEY) || DEFAULT_START;
  }

  function setStartDate(iso) {
    localStorage.setItem(START_KEY, iso);
  }

  function getStartDose() {
    return localStorage.getItem(START_DOSE_KEY) || DEFAULT_START_DOSE;
  }

  function setStartDose(key) {
    localStorage.setItem(START_DOSE_KEY, key);
  }

  function getLog() {
    try {
      return JSON.parse(localStorage.getItem(LOG_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveLog(log) {
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  }

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(d, n) {
    const nd = new Date(d);
    nd.setDate(nd.getDate() + n);
    return nd;
  }

  function dayNumberFor(iso) {
    const start = parseISODate(getStartDate());
    const d = parseISODate(iso);
    const diffMs = d.setHours(0,0,0,0) - start.setHours(0,0,0,0);
    return Math.round(diffMs / 86400000) + 1;
  }

  function dosesForDayNumber(n) {
    if (n < 1) return [];
    let doses;
    if (n <= 4) doses = DOSES;
    else if (n <= 8) doses = DOSES.filter(d => d.key !== 'merienda');
    else if (n <= 12) doses = DOSES.filter(d => d.key === 'desayuno' || d.key === 'cena');
    else doses = DOSES.filter(d => d.key === 'desayuno');

    if (n === 1) {
      const startIdx = DOSES.findIndex(d => d.key === getStartDose());
      if (startIdx > 0) {
        doses = doses.filter(d => DOSES.findIndex(x => x.key === d.key) >= startIdx);
      }
    }
    return doses;
  }

  function freqLabel(n) {
    if (n < 1) return '';
    if (n <= 4) return '4 veces al día';
    if (n <= 8) return '3 veces al día';
    if (n <= 12) return '2 veces al día';
    return '1 vez al día';
  }

  function phaseForDay(n) {
    if (n < 1) return 0;
    if (n <= 4) return 4;
    if (n <= 8) return 3;
    if (n <= 12) return 2;
    return 1;
  }

  const WEEKDAY_FMT = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  function formatDateLabel(d) {
    return WEEKDAY_FMT.format(d);
  }

  function nowHHMM() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  const carousel = document.getElementById('carousel');
  const todayISO = toISODate(new Date());

  function buildRange() {
    const start = parseISODate(getStartDate());
    const today = new Date();
    const rangeStart = addDays(start < today ? start : today, -RANGE_BEFORE);
    const rangeEnd = addDays(start > today ? start : today, RANGE_AFTER);
    const dates = [];
    let cur = rangeStart;
    while (cur <= rangeEnd) {
      dates.push(toISODate(cur));
      cur = addDays(cur, 1);
    }
    return dates;
  }

  function renderDoseCard(iso, dose, log) {
    const entry = log[iso] || {};
    const takenAt = entry[dose.key];
    const card = document.createElement('div');
    card.className = 'dose-card' + (takenAt ? ' done' : '');

    const info = document.createElement('div');
    info.className = 'dose-info';
    const name = document.createElement('div');
    name.className = 'dose-name';
    name.textContent = dose.label;
    const timeEl = document.createElement('div');
    timeEl.className = 'dose-time' + (takenAt ? ' done-time' : '');
    timeEl.textContent = takenAt ? `Puesta a las ${takenAt}` : `Sobre las ${dose.time}`;
    info.appendChild(name);
    info.appendChild(timeEl);

    const btn = document.createElement('button');
    btn.className = 'check-btn' + (takenAt ? ' done' : '');
    btn.textContent = '✓';
    btn.setAttribute('aria-label', takenAt ? 'Desmarcar toma' : 'Marcar toma');
    btn.addEventListener('click', () => {
      const log = getLog();
      if (!log[iso]) log[iso] = {};
      if (log[iso][dose.key]) {
        delete log[iso][dose.key];
      } else {
        log[iso][dose.key] = nowHHMM();
      }
      saveLog(log);
      renderPanel(iso);
    });

    card.appendChild(info);
    card.appendChild(btn);
    return card;
  }

  function renderPanel(iso) {
    const existing = carousel.querySelector(`[data-date="${iso}"]`);
    if (!existing) return;
    existing.innerHTML = '';
    fillPanel(existing, iso);
  }

  function fillPanel(panel, iso) {
    const d = parseISODate(iso);
    const n = dayNumberFor(iso);
    const doses = dosesForDayNumber(n);
    const log = getLog();

    const phase = phaseForDay(n);
    if (phase > 0) {
      panel.dataset.phase = String(phase);
    } else {
      delete panel.dataset.phase;
    }

    const dateLabel = document.createElement('div');
    dateLabel.className = 'date-label';
    dateLabel.textContent = formatDateLabel(d);
    panel.appendChild(dateLabel);

    if (n >= 1) {
      const dayNum = document.createElement('div');
      dayNum.className = 'day-number';
      dayNum.textContent = `Día ${n}`;
      panel.appendChild(dayNum);

      const freq = document.createElement('div');
      freq.className = 'freq-label';
      freq.textContent = freqLabel(n);
      panel.appendChild(freq);
    }

    if (doses.length === 0) {
      const msg = document.createElement('div');
      msg.className = 'no-doses';
      msg.textContent = n < 1
        ? 'El tratamiento todavía no ha empezado.'
        : 'Sin tomas programadas.';
      panel.appendChild(msg);
      return;
    }

    const list = document.createElement('div');
    list.className = 'dose-list';
    doses.forEach(dose => list.appendChild(renderDoseCard(iso, dose, log)));
    panel.appendChild(list);

    const doneCount = doses.filter(d2 => (log[iso] || {})[d2.key]).length;
    const progress = document.createElement('div');
    progress.className = 'progress';
    progress.textContent = `${doneCount} de ${doses.length} tomas hechas`;
    panel.appendChild(progress);
  }

  function render() {
    const dates = buildRange();
    carousel.innerHTML = '';
    dates.forEach(iso => {
      const panel = document.createElement('div');
      panel.className = 'day-panel';
      panel.dataset.date = iso;
      fillPanel(panel, iso);
      carousel.appendChild(panel);
    });
    scrollToToday(false);
    updateActiveStates();
  }

  function scrollToToday(smooth = true) {
    const target = carousel.querySelector(`[data-date="${todayISO}"]`);
    if (target) {
      target.scrollIntoView({ inline: 'center', block: 'nearest', behavior: smooth ? 'smooth' : 'instant' });
    }
  }

  let updateQueued = false;
  function updateActiveStates() {
    if (updateQueued) return;
    updateQueued = true;
    requestAnimationFrame(() => {
      updateQueued = false;
      const panels = Array.from(carousel.children);
      const center = carousel.scrollLeft + carousel.clientWidth / 2;
      let closestIdx = 0;
      let closestDist = Infinity;
      panels.forEach((p, i) => {
        const panelCenter = p.offsetLeft + p.offsetWidth / 2;
        const dist = Math.abs(panelCenter - center);
        if (dist < closestDist) { closestDist = dist; closestIdx = i; }
      });
      panels.forEach((p, i) => {
        p.classList.remove('is-current', 'is-neighbor');
        if (i === closestIdx) p.classList.add('is-current');
        else if (Math.abs(i - closestIdx) === 1) p.classList.add('is-neighbor');
      });
    });
  }

  carousel.addEventListener('scroll', updateActiveStates, { passive: true });

  document.getElementById('today-btn').addEventListener('click', () => scrollToToday(true));

  const settingsDialog = document.getElementById('settings');
  const settingsBtn = document.getElementById('settings-btn');
  const startDateInput = document.getElementById('start-date-input');
  const startDoseInput = document.getElementById('start-dose-input');

  settingsBtn.addEventListener('click', () => {
    startDateInput.value = getStartDate();
    startDoseInput.value = getStartDose();
    settingsDialog.showModal();
  });

  document.getElementById('settings-cancel').addEventListener('click', () => settingsDialog.close());
  document.getElementById('settings-save').addEventListener('click', () => {
    if (startDateInput.value) {
      setStartDate(startDateInput.value);
    }
    if (startDoseInput.value) {
      setStartDose(startDoseInput.value);
    }
    render();
    settingsDialog.close();
  });

  render();
  window.addEventListener('resize', () => { scrollToToday(false); updateActiveStates(); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
