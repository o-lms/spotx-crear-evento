/* SpotX · 5-Step Zero-Scroll Event Creation Carousel (Zero innerHTML, 100% blank start) */
(function () {
  'use strict';

  const STORAGE_KEY = 'spotx_carousel_event_v3_blank';
  const THEME_KEY = 'spotx_event_studio_theme_v1';
  const ACCENT_KEY = 'spotx_event_studio_accent_v1';

  const VENUES = {
    eris: { id: 'eris', name: 'ERIS', city: 'Vigo', code: 'E', hasVip: false, vipCatalog: [] },
    sol: {
      id: 'sol', name: 'SOL Vigo', city: 'Vigo', code: 'S', hasVip: true,
      vipCatalog: [
        { id: 'vip-pista', name: 'Mesa VIP Pista', capacity: 6, price: 120, bottles: '1 botella + 10 refrescos' },
        { id: 'vip-cabina', name: 'Palco Cabina DJ', capacity: 8, price: 180, bottles: '2 botellas + 15 refrescos' },
        { id: 'vip-escenario', name: 'Zona Escenario', capacity: 10, price: 250, bottles: '2 botellas premium' },
      ],
    },
  };

  const MUSIC_OPTS = ['Reggaeton', 'Comercial', 'Electrónica', 'Techno', 'House', 'Urban', 'Hits 2000s/2010s', 'Latina'];
  const DRESS_OPTS = ['Arreglado', 'Elegante', 'Smart casual', 'Casual', 'Sin etiqueta'];
  const VIBE_OPTS = ['Universitario', 'Joven', '+21', 'Selecto', 'Mixto'];

  let uid = 1;
  const nextId = (p) => `${p}_${Date.now()}_${uid++}`;

  function isoOffset(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function nextWeekday(targetDay) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    const diff = (targetDay - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + diff);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function blankState() {
    return {
      step: 0,
      sub: 'tramos',
      revMode: 'card',
      venueId: 'eris',
      name: '',
      minAge: 18,
      date: '',
      startTime: '00:30',
      endTime: '06:00',
      untilClose: true,
      madrugada: true,
      tramos: [],
      listas: [],
      vipIds: [],
      posterUrl: '',
      music: '',
      dress: '',
      vibe: '',
      description: '',
      showAttendance: true,
    };
  }

  let state = loadState();
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let editingRef = null; // { kind: 'tramo'|'lista', id }
  let toastTimer = null;
  let confirmFn = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? Object.assign(blankState(), JSON.parse(raw)) : blankState();
    } catch {
      return blankState();
    }
  }

  function saveState(silent) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const now = new Date();
      document.getElementById('footerStatus').textContent =
        `Borrador guardado · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (!silent) showToast('Borrador guardado');
    } catch {}
  }

  function h(tag, attrs, children) {
    const el = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = Boolean(v);
        else if (k === 'disabled') el.disabled = Boolean(v);
        else el.setAttribute(k, String(v));
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach((c) => {
        if (c === null || c === undefined || c === false) return;
        el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return el;
  }

  function fmtEur(n) {
    return Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
  }

  function calcMoney(t) {
    const price = Math.max(0, Number(t.price) || 0);
    const fv = Math.max(0, Number(t.fee) || 0);
    let feeEur = 0;
    if (price > 0) {
      feeEur = t.feeType === 'porcentaje' ? Math.min(5.0, Math.round(price * (fv / 100) * 100) / 100) : Math.round(fv * 100) / 100;
    }
    return { price, feeEur, buyer: Math.round((price + feeEur) * 100) / 100 };
  }

  function fmtDate(iso) {
    if (!iso) return 'Sin fecha';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12);
    const ds = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const ms = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${ds[dt.getDay()]}, ${dt.getDate()} ${ms[dt.getMonth()]}`;
  }

  function fmtSched() {
    const s = state.startTime || '00:30';
    return `${s}${state.madrugada ? '*' : ''} – ${state.untilClose ? 'Cierre' : (state.endTime || '06:00')}`;
  }

  function showToast(msg, undoFn) {
    const t = document.getElementById('toast');
    document.getElementById('toastText').textContent = msg;
    const u = document.getElementById('toastUndo');
    if (undoFn) {
      u.classList.remove('hidden');
      u.onclick = () => { undoFn(); t.classList.add('hidden'); };
    } else {
      u.classList.add('hidden');
      u.onclick = null;
    }
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), undoFn ? 5000 : 2600);
  }

  function makeDemoPoster(kind) {
    const c = document.createElement('canvas');
    c.width = 900; c.height = 560;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 900, 560);
    if (kind === 'sapphire') { g.addColorStop(0, '#071330'); g.addColorStop(0.55, '#1D4ED8'); g.addColorStop(1, '#0EA5E9'); }
    else { g.addColorStop(0, '#1E0836'); g.addColorStop(0.55, '#9333EA'); g.addColorStop(1, '#EC4899'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 560);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.font = '800 128px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(kind === 'sapphire' ? 'ERIS' : 'MIDNIGHT', 450, 325);
    return c.toDataURL('image/png');
  }

  // =========================================================================
  // CAROUSEL NAVIGATION (Zero-scroll horizontal slide)
  // =========================================================================
  function goStep(idx, validateCurrent) {
    const target = Math.max(0, Math.min(4, idx));
    if (validateCurrent && target > state.step) {
      if (state.step === 0 && !state.name.trim()) {
        document.getElementById('errName').classList.remove('hidden');
        document.getElementById('evName').focus();
        return;
      }
      if (state.step === 1 && !state.date) {
        document.getElementById('errDate').classList.remove('hidden');
        showToast('Elige un día en el calendario');
        return;
      }
      if (state.step === 2) {
        const valid = state.tramos.filter((t) => t.name.trim()).length + state.listas.filter((l) => l.name.trim()).length;
        if (valid === 0) {
          showToast('Añade al menos 1 tramo o lista gratis');
          return;
        }
      }
    }
    state.step = target;
    const vp = document.querySelector('.stage-viewport');
    if (vp) vp.scrollLeft = 0;
    document.getElementById('carouselTrack').style.transform = `translateX(-${target * 20}%)`;
    const activeSlide = document.querySelector(`.slide[data-slide="${target}"]`);
    if (activeSlide) activeSlide.scrollTop = 0;
    renderStepperAndFooter();
    if (target === 4) renderReview();
    if (target === 0 && window.innerWidth > 820) setTimeout(() => document.getElementById('evName').focus(), 220);
    saveState(true);
  }

  const STEP_NAMES = ['Evento', 'Cuándo', 'Entradas', 'Estilo (opcional)', 'Publicar'];

  function renderStepperAndFooter() {
    const hasName = Boolean(state.name.trim());
    const hasDate = Boolean(state.date);
    const hasAccess = (state.tramos.filter((t) => t.name.trim()).length + state.listas.filter((l) => l.name.trim()).length) > 0;
    const hasStyle = Boolean(state.posterUrl || state.music || state.description);
    const doneFlags = [hasName, hasDate, hasAccess, hasStyle, hasName && hasDate && hasAccess];

    document.querySelectorAll('.cs-step').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.classList.toggle('active', s === state.step);
      btn.classList.toggle('done', s !== state.step && doneFlags[s]);
      btn.querySelector('.cs-num').textContent = (s !== state.step && doneFlags[s]) ? '✓' : String(s + 1);
    });

    // Mobile 5-segment progress bar
    document.querySelectorAll('.mob-bar').forEach((bar) => {
      const s = Number(bar.dataset.step);
      bar.classList.toggle('active', s === state.step);
      bar.classList.toggle('done', s !== state.step && doneFlags[s]);
    });
    const mobLbl = document.getElementById('mobStepLabel');
    if (mobLbl) mobLbl.textContent = `Paso ${state.step + 1} de 5 · ${STEP_NAMES[state.step] || ''}`;
    const mobHint = document.getElementById('mobStepHint');
    if (mobHint) mobHint.textContent = state.step === 4 ? 'Listo para publicar' : 'Desliza ← →';

    const prev = document.getElementById('btnPrev');
    const next = document.getElementById('btnNext');
    prev.disabled = state.step === 0;
    if (state.step === 4) {
      next.textContent = 'Publicar evento ✓';
    } else if (state.step === 3) {
      next.textContent = 'Ver resumen →';
    } else {
      next.textContent = 'Siguiente →';
    }
  }

  // =========================================================================
  // SLIDE 2: INLINE CALENDAR
  // =========================================================================
  function renderCalendar() {
    // Quick day chips
    const qBox = document.getElementById('quickDays');
    qBox.textContent = '';
    const opts = [
      { l: 'Hoy', iso: isoOffset(0) },
      { l: 'Mañana', iso: isoOffset(1) },
      { l: 'Viernes', iso: nextWeekday(5) },
      { l: 'Sábado', iso: nextWeekday(6) },
      { l: '31 dic', iso: `${new Date().getFullYear()}-12-31` },
    ];
    const seen = new Set();
    opts.forEach((o) => {
      if (seen.has(o.iso)) return;
      seen.add(o.iso);
      qBox.appendChild(h('button', {
        type: 'button',
        class: 'qd-chip' + (state.date === o.iso ? ' active' : ''),
        text: o.l,
        onClick: () => {
          state.date = o.iso;
          const [y, m] = o.iso.split('-').map(Number);
          calYear = y; calMonth = m - 1;
          document.getElementById('errDate').classList.add('hidden');
          renderAll();
          saveState(true);
        },
      }));
    });

    const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    document.getElementById('calMonthLabel').textContent = `${months[calMonth]} ${calYear}`;

    const grid = document.getElementById('calGrid');
    grid.textContent = '';
    const first = new Date(calYear, calMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayIso = isoOffset(0);

    for (let i = 0; i < startOffset; i++) {
      grid.appendChild(h('span', { class: 'cal-day blank' }));
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isPast = iso < todayIso;
      grid.appendChild(h('button', {
        type: 'button',
        class: 'cal-day' + (iso === todayIso ? ' today' : '') + (iso === state.date ? ' selected' : ''),
        disabled: isPast,
        text: String(d),
        onClick: () => {
          state.date = iso;
          document.getElementById('errDate').classList.add('hidden');
          renderAll();
          saveState(true);
        },
      }));
    }

    document.getElementById('whenLiveBadge').textContent = state.date ? `${fmtDate(state.date)} · ${fmtSched()}` : 'Elige un día';
    document.getElementById('madStar').textContent = `${state.startTime || '00:30'}*`;
  }

  // =========================================================================
  // SLIDE 3: COMPACT TRAMOS / LISTAS / VIP + SLIDE-OVER EDITOR
  // =========================================================================
  function setSub(sub) {
    state.sub = sub;
    document.querySelectorAll('.seg-tab').forEach((b) => b.classList.toggle('active', b.dataset.sub === sub));
    document.querySelectorAll('.subview').forEach((v) => v.classList.toggle('active', v.dataset.subview === sub));
  }

  function addTramo(kind, openAfter) {
    const map = {
      anticipada: { name: 'Anticipada', price: 8, fee: 0.5, feeType: 'numero', capacity: 150, drinks: 1, openBar: false, note: 'Incluye 1 consumición' },
      general:    { name: 'General', price: 10, fee: 0.5, feeType: 'numero', capacity: 200, drinks: 1, openBar: false, note: 'Incluye 1 consumición' },
      vip:        { name: 'Entrada VIP', price: 15, fee: 0.5, feeType: 'numero', capacity: 60, drinks: 2, openBar: false, note: 'Acceso preferente + 2 copas' },
      blank:      { name: '', price: 0, fee: 0.5, feeType: 'numero', capacity: '', drinks: 0, openBar: false, note: '' },
    };
    const item = Object.assign({
      id: nextId('tr'), noteHidden: false, maxPerPurchase: 10, maxPerUser: '',
      hidden: false, soldOut: false, closeAtPctEnabled: false, closeAtPct: 90,
      closeAtDateEnabled: false, closeAtDate: '',
    }, map[kind] || map.blank);
    state.tramos.push(item);
    setSub('tramos');
    renderAll();
    saveState(true);
    if (openAfter || kind === 'blank') openDrawer('tramo', item.id);
  }

  function addLista(kind, openAfter) {
    const map = {
      early: { name: 'Lista gratis hasta 01:30', capacity: 100, note: 'Acceso gratis antes de la 01:30 con QR' },
      rrpp:  { name: 'Lista RRPP / Invitados', capacity: 80, note: 'Solo con enlace de RRPP' },
      blank: { name: '', capacity: '', note: '' },
    };
    const item = Object.assign({
      id: nextId('li'), noteHidden: false, maxPerPurchase: 1, maxPerUser: 1,
      hidden: false, soldOut: false, closeAtPctEnabled: false, closeAtPct: 90,
      closeAtDateEnabled: false, closeAtDate: '',
    }, map[kind] || map.blank);
    state.listas.push(item);
    setSub('listas');
    renderAll();
    saveState(true);
    if (openAfter || kind === 'blank') openDrawer('lista', item.id);
  }

  function renderAccess() {
    const v = VENUES[state.venueId];
    document.getElementById('cntTramos').textContent = String(state.tramos.length);
    document.getElementById('cntListas').textContent = String(state.listas.length);
    const vipCnt = v.hasVip ? state.vipIds.filter((id) => v.vipCatalog.some((z) => z.id === id)).length : 0;
    document.getElementById('cntVip').textContent = String(vipCnt);

    // TRAMOS
    const tb = document.getElementById('tramosRows');
    tb.textContent = '';
    if (!state.tramos.length) {
      tb.appendChild(h('div', { class: 'empty-starter' }, [
        h('h3', { text: 'Añade tu primer tramo en 1 clic' }),
        h('p', { text: 'Elige una base rápida o crea uno personalizado; luego puedes editar cualquier detalle tocando la fila.' }),
        h('div', { class: 'starter-grid' }, [
          h('button', { type: 'button', class: 'starter-btn', onClick: () => addTramo('anticipada', false) }, [
            h('strong', { text: 'Anticipada · 8 €' }),
            h('span', { text: '+0,50 € gg · 1 copa · 150 uds' }),
          ]),
          h('button', { type: 'button', class: 'starter-btn', onClick: () => addTramo('general', false) }, [
            h('strong', { text: 'General · 10 €' }),
            h('span', { text: '+0,50 € gg · 1 copa · 200 uds' }),
          ]),
          h('button', { type: 'button', class: 'starter-btn', onClick: () => addTramo('blank', true) }, [
            h('strong', { text: '+ Personalizado' }),
            h('span', { text: 'Precio, copas y aforo a tu gusto' }),
          ]),
        ]),
      ]));
    } else {
      state.tramos.forEach((t, idx) => {
        const m = calcMoney(t);
        const drinks = t.openBar ? 'Barra libre' : (t.drinks > 0 ? `${t.drinks} ${t.drinks === 1 ? 'copa' : 'copas'}` : 'Sin copa');
        const cap = t.capacity ? `${t.capacity} uds` : 'Sin límite';
        const row = h('div', { class: 'compact-row' + (!t.name.trim() ? ' incomplete' : '') }, [
          h('div', { class: 'cr-left', onClick: () => openDrawer('tramo', t.id) }, [
            h('span', { class: 'cr-badge', text: String(idx + 1) }),
            h('div', null, [
              h('div', { class: 'cr-title', text: t.name.trim() || 'Tramo sin nombre (pulsa para editar)' }),
              h('div', { class: 'cr-meta num', text: `${cap} · ${drinks}` + (t.hidden ? ' · Oculto' : '') + (t.soldOut ? ' · Agotado' : '') }),
            ]),
          ]),
          h('div', { class: 'cr-right' }, [
            h('div', { class: 'cr-prices num' }, [
              h('div', { class: 'cr-buyer', text: `${fmtEur(m.buyer)}` }),
              h('div', { class: 'cr-club', text: `Sala ${fmtEur(m.price)}` }),
            ]),
            h('button', { type: 'button', class: 'ico-btn edit', text: 'Editar', onClick: () => openDrawer('tramo', t.id) }),
            h('button', {
              type: 'button', class: 'ico-btn', title: 'Duplicar', text: '⧉',
              onClick: () => {
                state.tramos.splice(idx + 1, 0, Object.assign({}, t, { id: nextId('tr'), name: `${t.name || 'Tramo'} 2` }));
                renderAll(); saveState(true); showToast('Tramo duplicado');
              },
            }),
            h('button', {
              type: 'button', class: 'ico-btn danger', title: 'Eliminar', text: '×',
              onClick: () => {
                const rem = state.tramos.splice(idx, 1)[0];
                renderAll(); saveState(true);
                showToast(`«${rem.name || 'Tramo'}» eliminado`, () => { state.tramos.splice(idx, 0, rem); renderAll(); saveState(true); });
              },
            }),
          ]),
        ]);
        tb.appendChild(row);
      });
    }

    // LISTAS (with 100% clean Spanish labels — zero copy-paste bugs!)
    const lb = document.getElementById('listasRows');
    lb.textContent = '';
    if (!state.listas.length) {
      lb.appendChild(h('div', { class: 'empty-starter' }, [
        h('h3', { text: 'Sin listas gratuitas' }),
        h('p', { text: 'Opcional si ya tienes tramos. El asistente solo deja su email para recibir su QR gratuito.' }),
        h('button', { type: 'button', class: 'btn-secondary', text: '+ Añadir lista gratis hasta 01:30', onClick: () => addLista('early', false) }),
      ]));
    } else {
      state.listas.forEach((l, idx) => {
        const cap = l.capacity ? `${l.capacity} uds` : 'Sin límite';
        lb.appendChild(h('div', { class: 'compact-row' + (!l.name.trim() ? ' incomplete' : '') }, [
          h('div', { class: 'cr-left', onClick: () => openDrawer('lista', l.id) }, [
            h('span', { class: 'cr-badge', text: `L${idx + 1}` }),
            h('div', null, [
              h('div', { class: 'cr-title', text: l.name.trim() || 'Lista sin nombre' }),
              h('div', { class: 'cr-meta num', text: `Gratis · ${cap}` + (l.hidden ? ' · Oculta' : '') + (l.soldOut ? ' · Agotada' : '') }),
            ]),
          ]),
          h('div', { class: 'cr-right' }, [
            h('button', { type: 'button', class: 'ico-btn edit', text: 'Editar', onClick: () => openDrawer('lista', l.id) }),
            h('button', {
              type: 'button', class: 'ico-btn danger', title: 'Eliminar lista', text: '×',
              onClick: () => {
                const rem = state.listas.splice(idx, 1)[0];
                renderAll(); saveState(true);
                showToast(`Lista eliminada`, () => { state.listas.splice(idx, 0, rem); renderAll(); saveState(true); });
              },
            }),
          ]),
        ]));
      });
    }

    // VIP
    const vb = document.getElementById('vipRows');
    vb.textContent = '';
    if (!v.hasVip) {
      vb.appendChild(h('div', { class: 'empty-starter' }, [
        h('h3', { text: `${v.name} no tiene reservados configurados todavía` }),
        h('p', { text: 'Puedes continuar sin problema. Cuando configures mesas VIP en tu sala, aparecerán aquí para activarlas en 1 clic.' }),
        h('button', { type: 'button', class: 'btn-secondary', text: 'Ver ejemplo en SOL Vigo', onClick: () => switchVenue('sol') }),
      ]));
    } else {
      const g = h('div', { class: 'vip-grid' });
      v.vipCatalog.forEach((z) => {
        const on = state.vipIds.includes(z.id);
        g.appendChild(h('div', { class: 'vip-tile' + (on ? ' on' : '') }, [
          h('div', { class: 'tp-row-between' }, [
            h('strong', { text: z.name }),
            h('label', { class: 'switch' }, [
              h('input', {
                type: 'checkbox', checked: on,
                onChange: (e) => {
                  if (e.target.checked) { if (!state.vipIds.includes(z.id)) state.vipIds.push(z.id); }
                  else state.vipIds = state.vipIds.filter((x) => x !== z.id);
                  renderAll(); saveState(true);
                },
              }),
              h('span', { class: 'slider' }),
            ]),
          ]),
          h('div', { class: 'muted-xs num', text: `${z.capacity} pers · ${fmtEur(z.price)} · ${z.bottles}` }),
        ]));
      });
      vb.appendChild(g);
    }

    // Bottom bar summary inside Slide 3
    let cap = 0, unlim = false, maxRev = 0;
    state.tramos.forEach((t) => {
      const c = parseInt(t.capacity, 10);
      if (!c) unlim = true; else { cap += c; maxRev += c * (Number(t.price) || 0); }
    });
    state.listas.forEach((l) => { const c = parseInt(l.capacity, 10); if (!c) unlim = true; else cap += c; });
    const totalItems = state.tramos.length + state.listas.length;
    document.getElementById('s3SumLeft').textContent = totalItems
      ? `${state.tramos.length} ${state.tramos.length === 1 ? 'tramo' : 'tramos'} · ${state.listas.length} ${state.listas.length === 1 ? 'lista' : 'listas'} · Aforo ${unlim ? (cap ? cap + '+' : 'sin límite') : cap + ' uds'}`
      : 'Añade al menos 1 tramo o lista gratis para continuar';
    document.getElementById('s3SumRight').textContent = maxRev > 0 ? `Ingreso máx. sala: ${fmtEur(maxRev)}` : '';
  }

  // Slide-Over Drawer for clean editing of any Tramo or Lista
  function openDrawer(kind, id) {
    editingRef = { kind, id };
    const list = kind === 'tramo' ? state.tramos : state.listas;
    const item = list.find((x) => x.id === id);
    if (!item) return;

    const isL = kind === 'lista';
    document.getElementById('drawerTitle').textContent = isL ? 'Configurar lista gratuita' : 'Configurar tramo de entrada';
    const body = document.getElementById('drawerBody');
    body.textContent = '';

    // Name
    const nameIn = h('input', {
      type: 'text', class: 'std-input', value: item.name,
      placeholder: isL ? 'Ej. Lista gratis hasta 01:30' : 'Ej. Entrada Anticipada',
      onInput: (e) => { item.name = e.target.value; renderAccess(); saveState(true); },
    });
    body.appendChild(h('div', { class: 'd-field' }, [
      h('label', { class: 'field-lbl', text: isL ? 'Nombre de la lista' : 'Nombre del tramo' }),
      nameIn,
    ]));

    if (!isL) {
      // Price + Fee + Live Buyer/Club Breakdown
      const buyerEl = h('strong', { class: 'buyer num', text: fmtEur(calcMoney(item).buyer) });
      const clubEl = h('strong', { class: 'club num', text: fmtEur(calcMoney(item).price) });
      const feeEl = h('strong', { class: 'num', text: fmtEur(calcMoney(item).feeEur) });
      const refreshMoney = () => {
        const m = calcMoney(item);
        buyerEl.textContent = fmtEur(m.buyer);
        clubEl.textContent = fmtEur(m.price);
        feeEl.textContent = fmtEur(m.feeEur);
        renderAccess();
        saveState(true);
      };

      const priceIn = h('input', {
        type: 'number', class: 'std-input num', min: '0', step: '0.5', value: item.price,
        onInput: (e) => { item.price = Math.max(0, Number(e.target.value) || 0); refreshMoney(); },
      });
      const feeIn = h('input', {
        type: 'number', class: 'std-input num', min: '0', step: item.feeType === 'porcentaje' ? '0.5' : '0.1', value: item.fee,
        onInput: (e) => { item.fee = Math.max(0, Number(e.target.value) || 0); refreshMoney(); },
      });
      const feeTog = h('div', { class: 'fee-toggle' }, [
        h('button', { type: 'button', class: 'ft-b' + (item.feeType === 'numero' ? ' active' : ''), text: '€', onClick: () => { item.feeType = 'numero'; openDrawer(kind, id); } }),
        h('button', { type: 'button', class: 'ft-b' + (item.feeType === 'porcentaje' ? ' active' : ''), text: '%', onClick: () => { item.feeType = 'porcentaje'; openDrawer(kind, id); } }),
      ]);

      body.appendChild(h('div', { class: 'd-row-2' }, [
        h('div', { class: 'd-field' }, [h('label', { class: 'field-lbl', text: 'Precio sala (€)' }), priceIn]),
        h('div', { class: 'd-field' }, [h('label', { class: 'field-lbl', text: 'Gastos de gestión' }), h('div', { class: 'fee-wrap' }, [feeIn, feeTog])]),
      ]));

      body.appendChild(h('div', { class: 'money-preview' }, [
        h('div', { class: 'mp-c' }, [h('span', { text: 'Comprador paga' }), buyerEl]),
        h('div', { class: 'mp-c' }, [h('span', { text: 'Para tu sala' }), clubEl]),
        h('div', { class: 'mp-c' }, [h('span', { text: 'Gastos gestión' }), feeEl]),
      ]));

      // Quick drinks pills
      body.appendChild(h('div', { class: 'd-field' }, [
        h('label', { class: 'field-lbl', text: 'Consumiciones incluidas' }),
        h('div', { class: 'pill-group' }, [
          ...[0, 1, 2, 3].map((d) => h('button', {
            type: 'button', class: 'sel-pill sm' + (!item.openBar && Number(item.drinks) === d ? ' active' : ''),
            text: d === 0 ? 'Sin copa' : (d === 1 ? '1 copa' : `${d} copas`),
            onClick: () => { item.openBar = false; item.drinks = d; openDrawer(kind, id); renderAccess(); saveState(true); },
          })),
          h('button', {
            type: 'button', class: 'sel-pill sm' + (item.openBar ? ' active' : ''), text: 'Barra libre',
            onClick: () => { item.openBar = !item.openBar; openDrawer(kind, id); renderAccess(); saveState(true); },
          }),
        ]),
      ]));
    }

    // Capacity
    body.appendChild(h('div', { class: 'd-field' }, [
      h('label', { class: 'field-lbl', text: isL ? 'Aforo de la lista (vacío = sin límite)' : 'Aforo del tramo (vacío = sin límite)' }),
      h('input', {
        type: 'number', class: 'std-input num', min: '1', value: item.capacity, placeholder: 'Sin límite',
        onInput: (e) => { item.capacity = e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value, 10) || ''); renderAccess(); saveState(true); },
      }),
    ]));

    // Note
    body.appendChild(h('div', { class: 'd-field' }, [
      h('label', { class: 'field-lbl', text: isL ? 'Condiciones de la lista' : 'Nota del tramo (opcional)' }),
      h('input', {
        type: 'text', class: 'std-input', value: item.note,
        placeholder: isL ? 'Ej. Entrada gratis antes de la 01:30' : 'Ej. Incluye 1 consumición hasta cierre',
        onInput: (e) => { item.note = e.target.value; saveState(true); },
      }),
    ]));

    // Collapsible Advanced
    const advPanel = h('div', { class: 'adv-panel hidden' });
    const sw = (lbl, checked, fn) => h('div', { class: 'tp-row-between' }, [
      h('span', { class: 'muted-xs', text: lbl }),
      h('label', { class: 'switch' }, [h('input', { type: 'checkbox', checked, onChange: (e) => fn(e.target.checked) }), h('span', { class: 'slider' })]),
    ]);
    advPanel.appendChild(h('div', { class: 'd-row-2' }, [
      h('div', { class: 'd-field' }, [
        h('label', { class: 'muted-xs', text: 'Máx. por compra' }),
        h('input', { type: 'number', class: 'std-input num', min: '1', value: item.maxPerPurchase, onInput: (e) => { item.maxPerPurchase = e.target.value; saveState(true); } }),
      ]),
      h('div', { class: 'd-field' }, [
        h('label', { class: 'muted-xs', text: 'Máx. por usuario' }),
        h('input', { type: 'number', class: 'std-input num', min: '1', value: item.maxPerUser, placeholder: 'Sin límite', onInput: (e) => { item.maxPerUser = e.target.value; saveState(true); } }),
      ]),
    ]));
    advPanel.appendChild(sw(isL ? 'Ocultar lista al público' : 'Ocultar tramo al público', item.hidden, (v) => { item.hidden = v; renderAccess(); saveState(true); }));
    advPanel.appendChild(sw(isL ? 'Marcar como agotada' : 'Marcar como agotado', item.soldOut, (v) => { item.soldOut = v; renderAccess(); saveState(true); }));
    advPanel.appendChild(sw('Cerrar al alcanzar % vendido (90 %)', item.closeAtPctEnabled, (v) => { item.closeAtPctEnabled = v; saveState(true); }));
    advPanel.appendChild(sw('Cerrar venta en fecha/hora', item.closeAtDateEnabled, (v) => { item.closeAtDateEnabled = v; saveState(true); }));

    const advToggle = h('button', {
      type: 'button', class: 'adv-btn', text: '▸ Ajustes avanzados (límites, visibilidad, cierre automático)',
      onClick: () => {
        const open = advPanel.classList.toggle('hidden');
        advToggle.textContent = open ? '▸ Ajustes avanzados (límites, visibilidad, cierre automático)' : '▾ Ocultar ajustes avanzados';
      },
    });
    body.appendChild(advToggle);
    body.appendChild(advPanel);

    document.getElementById('editorDrawer').classList.remove('hidden');
    if (!item.name.trim()) setTimeout(() => nameIn.focus(), 60);
  }

  function closeDrawer() {
    document.getElementById('editorDrawer').classList.add('hidden');
    editingRef = null;
    renderAll();
  }

  // =========================================================================
  // SLIDE 4: CARTEL & 1-CLICK STYLE CHIPS
  // =========================================================================
  function renderStyleSlide() {
    const v = VENUES[state.venueId];
    const hasP = Boolean(state.posterUrl);
    document.getElementById('posterDrop').classList.toggle('has-img', hasP);
    document.getElementById('posterImg').classList.toggle('hidden', !hasP);
    document.getElementById('posterEmpty').classList.toggle('hidden', hasP);
    document.getElementById('posterBtns').classList.toggle('hidden', !hasP);
    if (hasP) document.getElementById('posterImg').src = state.posterUrl;
    document.getElementById('p4Title').textContent = state.name.trim() || 'Tu evento';
    document.getElementById('p4Meta').textContent = `${v.name} · ${state.date ? fmtDate(state.date) + ' · ' + fmtSched() : 'Sin fecha'}`;

    const paintChips = (id, opts, key, multi) => {
      const box = document.getElementById(id);
      box.textContent = '';
      const cur = (state[key] || '').split('·').map((s) => s.trim()).filter(Boolean);
      opts.forEach((opt) => {
        const active = cur.includes(opt);
        box.appendChild(h('button', {
          type: 'button', class: 'tag-chip' + (active ? ' active' : ''), text: opt,
          onClick: () => {
            let next = cur.slice();
            if (active) next = next.filter((x) => x !== opt);
            else next = multi ? [...next, opt] : [opt];
            state[key] = next.join(' · ').slice(0, 60);
            renderAll(); saveState(true);
          },
        }));
      });
    };
    paintChips('musicChips', MUSIC_OPTS, 'music', true);
    paintChips('dressChips', DRESS_OPTS, 'dress', false);
    paintChips('vibeChips', VIBE_OPTS, 'vibe', false);
  }

  // =========================================================================
  // SLIDE 5: REVIEW & PUBLISH
  // =========================================================================
  function renderReview() {
    const v = VENUES[state.venueId];
    const hasP = Boolean(state.posterUrl);
    document.getElementById('revImg').classList.toggle('hidden', !hasP);
    document.getElementById('revPh').classList.toggle('hidden', hasP);
    if (hasP) document.getElementById('revImg').src = state.posterUrl;
    document.getElementById('revPhClub').textContent = v.name;

    const title = state.name.trim() || 'Tu evento';
    document.getElementById('revTitle').textContent = title;
    document.getElementById('revPlace').textContent = `${v.name} · ${v.city}`;
    document.getElementById('revWhen').textContent = state.date ? `${fmtDate(state.date)} · ${fmtSched()}` : 'Sin fecha';

    const vis = [
      ...state.tramos.filter((t) => !t.hidden).map((t) => ({ kind: 't', item: t, m: calcMoney(t) })),
      ...state.listas.filter((l) => !l.hidden).map((l) => ({ kind: 'l', item: l, m: { price: 0, feeEur: 0, buyer: 0 } })),
    ];
    const prices = vis.map((x) => x.m.buyer);
    const priceTxt = !prices.length ? 'Sin entradas' : (Math.min(...prices) === 0 ? (Math.max(...prices) === 0 ? 'Gratis' : `Gratis – ${fmtEur(Math.max(...prices))}`) : `Desde ${fmtEur(Math.min(...prices))}`);
    document.getElementById('revPrice').textContent = priceTxt;

    const ch = document.getElementById('revChips');
    ch.textContent = '';
    [state.minAge > 0 ? `+${state.minAge}` : 'Libre', state.music, state.dress, state.vibe].filter(Boolean).slice(0, 4).forEach((tx) => {
      ch.appendChild(h('span', { class: 'cf-chip', text: tx }));
    });

    // Tickets preview
    document.getElementById('revCoTitle').textContent = title;
    document.getElementById('revCoAge').textContent = state.minAge > 0 ? `+${state.minAge}` : 'Libre';
    const coList = document.getElementById('revCoList');
    coList.textContent = '';
    if (!vis.length) {
      coList.appendChild(h('div', { class: 'tp-item' }, [h('small', { text: 'Añade tramos o listas en el Paso 3' })]));
    } else {
      vis.forEach((x) => {
        const isL = x.kind === 'l';
        const sub = isL ? 'Lista gratis · 0,00 € gastos' : (x.item.openBar ? 'Barra libre' : (x.item.drinks ? `${x.item.drinks} ${x.item.drinks === 1 ? 'copa' : 'copas'}` : 'Entrada estándar'));
        coList.appendChild(h('div', { class: 'tp-item' }, [
          h('div', null, [h('strong', { text: x.item.name || 'Sin nombre' }), h('small', { text: sub })]),
          h('div', { class: 'p num', text: isL || x.m.buyer === 0 ? 'Gratis' : fmtEur(x.m.buyer) }),
        ]));
      });
    }

    // Editable summary rows
    const rows = document.getElementById('revRows');
    rows.textContent = '';
    const dataRows = [
      { k: 'Evento y edad', v: `${state.name.trim() || 'Falta nombre'} · ${state.minAge > 0 ? '+' + state.minAge : 'Sin restricción'}`, step: 0 },
      { k: 'Fecha y horario', v: state.date ? `${fmtDate(state.date)} · ${fmtSched()}` : 'Falta fecha', step: 1 },
      { k: 'Entradas y listas', v: `${state.tramos.length} ${state.tramos.length === 1 ? 'tramo' : 'tramos'} · ${state.listas.length} ${state.listas.length === 1 ? 'lista' : 'listas'}`, step: 2 },
      { k: 'Cartel y estilo', v: [state.posterUrl ? 'Con cartel' : 'Sin cartel', state.music, state.dress, state.vibe].filter(Boolean).join(' · '), step: 3 },
    ];
    dataRows.forEach((r) => {
      rows.appendChild(h('div', { class: 'rev-row' }, [
        h('div', { class: 'rr-l' }, [h('span', { class: 'rr-k', text: r.k }), h('span', { class: 'rr-v', text: r.v })]),
        h('button', { type: 'button', class: 'rr-edit', text: 'Editar', onClick: () => goStep(r.step) }),
      ]));
    });

    let cap = 0, unlim = false, maxRev = 0;
    state.tramos.forEach((t) => { const c = parseInt(t.capacity, 10); if (!c) unlim = true; else { cap += c; maxRev += c * (Number(t.price) || 0); } });
    state.listas.forEach((l) => { const c = parseInt(l.capacity, 10); if (!c) unlim = true; else cap += c; });
    document.getElementById('revCap').textContent = !vis.length ? '—' : (unlim ? (cap ? `${cap}+ uds` : 'Sin límite') : `${cap} uds`);
    document.getElementById('revMax').textContent = maxRev > 0 ? fmtEur(maxRev) : '0,00 €';
  }

  function publishEvent() {
    if (!state.name.trim()) { goStep(0); document.getElementById('errName').classList.remove('hidden'); return; }
    if (!state.date) { goStep(1); document.getElementById('errDate').classList.remove('hidden'); return; }
    const hasAccess = (state.tramos.filter((t) => t.name.trim()).length + state.listas.filter((l) => l.name.trim()).length) > 0;
    if (!hasAccess) { goStep(2); showToast('Añade al menos 1 tramo o lista antes de publicar'); return; }

    const v = VENUES[state.venueId];
    const slug = state.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'evento';
    document.getElementById('pubTitle').textContent = state.name.trim();
    document.getElementById('pubMeta').textContent = `${v.name} · ${fmtDate(state.date)} · ${fmtSched()} · ${state.minAge > 0 ? '+' + state.minAge : 'Sin restricción'}`;
    document.getElementById('pubUrl').textContent = `https://app.spotx.media/${v.id}/${slug}`;
    document.getElementById('pubJson').textContent = JSON.stringify({
      sala: v.name, nombre: state.name.trim(), fecha: state.date,
      hora_inicio: state.startTime, hora_cierre: state.untilClose ? 'CIERRE' : state.endTime,
      madrugada: state.madrugada, edad_minima: state.minAge,
      tramos: state.tramos.map((t) => ({ nombre: t.name, precio_sala: t.price, gastos: t.fee, tipo_gasto: t.feeType, precio_comprador: calcMoney(t).buyer, aforo: t.capacity || null, barra_libre: t.openBar, copas: t.drinks })),
      listas: state.listas.map((l) => ({ nombre: l.name, aforo: l.capacity || null })),
      reservados: v.hasVip ? state.vipIds : [],
      detalles: { musica: state.music, vestimenta: state.dress, ambiente: state.vibe, descripcion: state.description, afluencia: state.showAttendance },
    }, null, 2);
    document.getElementById('publishModal').classList.remove('hidden');
  }

  function runAiParser(raw) {
    const txt = (raw || '').trim();
    if (!txt) return;
    const low = txt.toLowerCase();
    const monthsMap = { ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3, abr: 4, abril: 4, may: 5, mayo: 5, jun: 6, junio: 6, jul: 7, julio: 7, ago: 8, agosto: 8, sep: 9, septiembre: 9, oct: 10, octubre: 10, nov: 11, noviembre: 11, dic: 12, diciembre: 12 };
    const dm = low.match(/\b(\d{1,2})\s*(?:de\s+)?(ene|enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\b/);
    if (dm) {
      const y = new Date().getFullYear();
      state.date = `${y}-${String(monthsMap[dm[2]]).padStart(2, '0')}-${String(Number(dm[1])).padStart(2, '0')}`;
      calYear = y; calMonth = monthsMap[dm[2]] - 1;
    } else if (low.includes('viernes')) state.date = nextWeekday(5);
    else if (low.includes('sábado') || low.includes('sabado')) state.date = nextWeekday(6);
    else if (low.includes('mañana')) state.date = isoOffset(1);
    else if (low.includes('hoy')) state.date = isoOffset(0);

    const tm = low.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (tm) {
      const hh = Number(tm[1]);
      state.startTime = `${String(hh).padStart(2, '0')}:${tm[2]}`;
      state.madrugada = hh >= 0 && hh <= 5;
    }
    const am = low.match(/\+(\d{2})/);
    if (am) state.minAge = Number(am[1]);

    const tRegex = /(anticipada|general|vip|taquilla|promo)[^€\d]{0,16}(\d+(?:[.,]\d+)?)\s*€?(?:[^,y\n]{0,22}?(\d+)\s*copas?|[^,y\n]{0,20}?(barra libre))?/gi;
    const found = [];
    let m;
    while ((m = tRegex.exec(txt)) !== null) {
      const nm = m[1].trim();
      const openBar = Boolean(m[4]);
      const drinks = openBar ? 0 : (m[3] ? Number(m[3]) : (low.includes('con copa') ? 1 : 0));
      found.push({
        id: nextId('tr'), name: nm.charAt(0).toUpperCase() + nm.slice(1).toLowerCase(),
        price: parseFloat(m[2].replace(',', '.')) || 0, fee: 0.5, feeType: 'numero', capacity: 150,
        openBar, drinks, note: openBar ? 'Barra libre' : (drinks ? `Incluye ${drinks} ${drinks === 1 ? 'copa' : 'copas'}` : ''),
        noteHidden: false, maxPerPurchase: 10, maxPerUser: '', hidden: false, soldOut: false,
        closeAtPctEnabled: false, closeAtPct: 90, closeAtDateEnabled: false, closeAtDate: '',
      });
    }
    if (found.length) state.tramos = found;
    if (low.includes('lista gratis') || low.includes('lista gratuita')) addLista('early', false);

    let title = txt
      .replace(/\b(hoy|mañana|jueves|viernes|sábado|sabado)\b/gi, '')
      .replace(/\b\d{1,2}\s*(?:de\s+)?(ene|enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\b/gi, '')
      .replace(/\bde\s+\d{1,2}:\d{2}\s*(?:a\s+cierre|a\s+\d{1,2}:\d{2})?/gi, '')
      .replace(/\b\d{1,2}:\d{2}\b/g, '').replace(/\+\d{2}/g, '')
      .replace(/(anticipada|general|vip|taquilla|promo|lista gratis)[^]*/i, '')
      .replace(/[,.;]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (title.length >= 3) state.name = title.slice(0, 100);

    syncControls();
    renderAll();
    document.getElementById('aiModal').classList.add('hidden');
    goStep(4);
    showToast('SpotFLOW IA rellenó los 5 pasos — revisa y publica');
  }

  function resetAll() {
    state = blankState();
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    syncControls();
    renderAll();
    goStep(0);
    showToast('Evento en blanco — empieza desde cero');
  }

  function switchVenue(vid) {
    if (!VENUES[vid]) return;
    state.venueId = vid;
    syncControls();
    renderAll();
    saveState(true);
  }

  function syncControls() {
    const v = VENUES[state.venueId];
    document.getElementById('railClubCode').textContent = v.code;
    document.getElementById('s1ClubName').textContent = v.name;
    document.querySelectorAll('.vp-opt').forEach((b) => b.classList.toggle('active', b.dataset.venue === state.venueId));

    document.getElementById('evName').value = state.name;
    document.getElementById('evNameCount').textContent = `${state.name.length}/100`;
    document.querySelectorAll('#agePills .sel-pill').forEach((b) => b.classList.toggle('active', Number(b.dataset.age) === Number(state.minAge)));
    document.getElementById('evCustomAge').value = [0, 16, 18, 21].includes(Number(state.minAge)) ? '' : String(state.minAge);

    document.getElementById('evStartTime').value = state.startTime;
    document.querySelectorAll('#startPresets .sel-pill').forEach((b) => b.classList.toggle('active', b.dataset.start === state.startTime));
    document.getElementById('evEndTime').value = state.endTime;
    document.getElementById('evEndTime').disabled = state.untilClose;
    document.getElementById('btnCloseAuto').classList.toggle('active', state.untilClose);
    document.getElementById('btnCloseFixed').classList.toggle('active', !state.untilClose);
    document.getElementById('evMadrugada').checked = state.madrugada;

    document.getElementById('evDesc').value = state.description;
    document.getElementById('evShowAttendance').checked = state.showAttendance;
  }

  function renderAll() {
    renderStepperAndFooter();
    renderCalendar();
    renderAccess();
    renderStyleSlide();
    renderReview();
  }

  function applyTheme(t, a) {
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.setAttribute('data-accent', a);
    localStorage.setItem(THEME_KEY, t);
    localStorage.setItem(ACCENT_KEY, a);
    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) metaTheme.setAttribute('content', t === 'light' ? '#F2F4F8' : (t === 'dark' ? '#06070B' : '#040208'));
    document.querySelectorAll('#themeGroup .sel-pill').forEach((b) => b.classList.toggle('active', b.dataset.setTheme === t));
    document.querySelectorAll('#accentGroup .swatch').forEach((b) => b.classList.toggle('active', b.dataset.setAccent === a));
  }

  function bindTouchSwipe() {
    const stage = document.querySelector('.stage-viewport');
    if (!stage) return;
    let sx = 0, sy = 0, tracking = false;

    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { tracking = false; return; }
      const target = e.target;
      // Do not hijack swipe from inputs, horizontal pill scrollers, or open modals/drawers
      if (
        !document.getElementById('editorDrawer').classList.contains('hidden') ||
        document.querySelector('.modal-backdrop:not(.hidden)') ||
        target.closest('input, textarea, select, .quick-days, .time-pills, .quick-add-bar')
      ) {
        tracking = false;
        return;
      }
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    stage.addEventListener('touchend', (e) => {
      if (!tracking || !e.changedTouches.length) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.55) {
        if (dx < 0 && state.step < 4) goStep(state.step + 1, true);
        else if (dx > 0 && state.step > 0) goStep(state.step - 1, false);
      }
    }, { passive: true });
  }

  function bind() {
    document.querySelectorAll('.cs-step').forEach((b) => b.addEventListener('click', () => goStep(Number(b.dataset.step), false)));
    document.querySelectorAll('.mob-bar').forEach((b) => b.addEventListener('click', () => goStep(Number(b.dataset.step), false)));
    bindTouchSwipe();
    document.getElementById('btnPrev').addEventListener('click', () => goStep(state.step - 1, false));
    document.getElementById('btnNext').addEventListener('click', () => {
      if (state.step === 4) publishEvent();
      else goStep(state.step + 1, true);
    });
    document.getElementById('btnSkipStep4').addEventListener('click', () => goStep(4, false));

    // Venue switch
    document.querySelectorAll('.vp-opt').forEach((b) => b.addEventListener('click', () => switchVenue(b.dataset.venue)));
    document.getElementById('btnRailVenue').addEventListener('click', () => switchVenue(state.venueId === 'eris' ? 'sol' : 'eris'));

    // Slide 1
    const nameIn = document.getElementById('evName');
    nameIn.addEventListener('input', (e) => {
      state.name = e.target.value;
      document.getElementById('evNameCount').textContent = `${state.name.length}/100`;
      if (state.name.trim()) document.getElementById('errName').classList.add('hidden');
      renderStepperAndFooter();
      renderStyleSlide();
      saveState(true);
    });
    nameIn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); goStep(1, true); }
    });
    document.querySelectorAll('#agePills .sel-pill').forEach((b) => b.addEventListener('click', () => {
      state.minAge = Number(b.dataset.age);
      syncControls(); saveState(true);
    }));
    document.getElementById('evCustomAge').addEventListener('input', (e) => {
      const n = parseInt(e.target.value, 10);
      if (n >= 14 && n <= 35) {
        state.minAge = n;
        document.querySelectorAll('#agePills .sel-pill').forEach((b) => b.classList.remove('active'));
        saveState(true);
      }
    });
    document.getElementById('btnDuplicateLast').addEventListener('click', () => {
      state.venueId = 'sol';
      state.name = 'Sábado en SOL · Nueva Edición';
      state.date = nextWeekday(6);
      state.startTime = '00:30'; state.madrugada = true; state.untilClose = true; state.minAge = 18;
      state.posterUrl = './assets/demo-poster-nochebuena.png';
      state.music = 'Reggaeton · Comercial'; state.dress = 'Arreglado'; state.vibe = 'Joven';
      state.tramos = [
        { id: nextId('tr'), name: 'Anticipada', price: 8, fee: 0.5, feeType: 'numero', capacity: 150, openBar: false, drinks: 1, note: '1 copa incluida', noteHidden: false, maxPerPurchase: 10, maxPerUser: '', hidden: false, soldOut: false, closeAtPctEnabled: false, closeAtPct: 90, closeAtDateEnabled: false, closeAtDate: '' },
        { id: nextId('tr'), name: 'General', price: 10, fee: 0.5, feeType: 'numero', capacity: 250, openBar: false, drinks: 1, note: '1 copa incluida', noteHidden: false, maxPerPurchase: 10, maxPerUser: '', hidden: false, soldOut: false, closeAtPctEnabled: false, closeAtPct: 90, closeAtDateEnabled: false, closeAtDate: '' },
      ];
      syncControls(); renderAll(); goStep(4);
      showToast('Último evento duplicado — listo para revisar');
    });

    // Slide 2
    document.getElementById('calPrev').addEventListener('click', () => {
      calMonth -= 1; if (calMonth < 0) { calMonth = 11; calYear -= 1; }
      renderCalendar();
    });
    document.getElementById('calNext').addEventListener('click', () => {
      calMonth += 1; if (calMonth > 11) { calMonth = 0; calYear += 1; }
      renderCalendar();
    });
    document.querySelectorAll('#startPresets .sel-pill').forEach((b) => b.addEventListener('click', () => {
      state.startTime = b.dataset.start;
      const hh = Number(state.startTime.split(':')[0]);
      state.madrugada = hh >= 0 && hh <= 5;
      syncControls(); renderCalendar(); saveState(true);
    }));
    document.getElementById('evStartTime').addEventListener('change', (e) => {
      state.startTime = e.target.value || '00:30';
      const hh = Number(state.startTime.split(':')[0]);
      state.madrugada = hh >= 0 && hh <= 5;
      syncControls(); renderCalendar(); saveState(true);
    });
    document.getElementById('btnCloseAuto').addEventListener('click', () => { state.untilClose = true; syncControls(); renderCalendar(); saveState(true); });
    document.getElementById('btnCloseFixed').addEventListener('click', () => { state.untilClose = false; syncControls(); renderCalendar(); saveState(true); });
    document.getElementById('evEndTime').addEventListener('change', (e) => { state.endTime = e.target.value || '06:00'; renderCalendar(); saveState(true); });
    document.getElementById('evMadrugada').addEventListener('change', (e) => { state.madrugada = e.target.checked; renderCalendar(); saveState(true); });

    // Slide 3
    document.querySelectorAll('.seg-tab').forEach((b) => b.addEventListener('click', () => setSub(b.dataset.sub)));
    document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => addTramo(b.dataset.add, b.dataset.add === 'blank')));
    document.querySelectorAll('[data-add-lista]').forEach((b) => b.addEventListener('click', () => addLista(b.dataset.addLista, b.dataset.addLista === 'blank')));

    // Drawer controls
    document.getElementById('btnCloseDrawer').addEventListener('click', closeDrawer);
    document.getElementById('btnSaveDrawer').addEventListener('click', closeDrawer);
    document.getElementById('editorDrawer').addEventListener('click', (e) => { if (e.target.id === 'editorDrawer') closeDrawer(); });
    document.getElementById('btnDeleteItem').addEventListener('click', () => {
      if (!editingRef) return;
      const list = editingRef.kind === 'tramo' ? state.tramos : state.listas;
      const idx = list.findIndex((x) => x.id === editingRef.id);
      if (idx >= 0) list.splice(idx, 1);
      closeDrawer();
      saveState(true);
      showToast('Eliminado');
    });

    // Slide 4 Poster + Description
    const drop = document.getElementById('posterDrop');
    const fi = document.getElementById('posterFileInput');
    drop.addEventListener('click', (e) => { if (!e.target.closest('button')) fi.click(); });
    document.getElementById('btnChangePoster').addEventListener('click', () => fi.click());
    document.getElementById('btnRemovePoster').addEventListener('click', () => { state.posterUrl = ''; renderStyleSlide(); saveState(true); });
    fi.addEventListener('change', () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { state.posterUrl = String(r.result || ''); renderStyleSlide(); saveState(true); };
      r.readAsDataURL(f);
    });
    drop.addEventListener('dragover', (e) => e.preventDefault());
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f || !f.type.startsWith('image/')) return;
      const r = new FileReader();
      r.onload = () => { state.posterUrl = String(r.result || ''); renderStyleSlide(); saveState(true); };
      r.readAsDataURL(f);
    });
    document.querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', () => {
      state.posterUrl = b.dataset.demo === 'nochebuena' ? './assets/demo-poster-nochebuena.png' : makeDemoPoster(b.dataset.demo);
      renderStyleSlide(); saveState(true);
    }));
    document.getElementById('evDesc').addEventListener('input', (e) => { state.description = e.target.value; saveState(true); });
    document.getElementById('evShowAttendance').addEventListener('change', (e) => { state.showAttendance = e.target.checked; saveState(true); });
    document.getElementById('btnGenDesc').addEventListener('click', () => {
      const v = VENUES[state.venueId];
      state.description = `${state.name.trim() || 'Nueva fiesta'} en ${v.name} (${v.city}) el ${fmtDate(state.date)} · ${fmtSched()}. ${state.music ? 'Música: ' + state.music + '. ' : ''}${state.minAge > 0 ? 'Acceso +' + state.minAge + ' con DNI.' : ''}`;
      syncControls(); saveState(true); showToast('Descripción redactada');
    });

    // Slide 5 Preview Toggle
    document.getElementById('btnPvCard').addEventListener('click', () => {
      document.getElementById('btnPvCard').classList.add('active');
      document.getElementById('btnPvTickets').classList.remove('active');
      document.getElementById('revCardMode').classList.remove('hidden');
      document.getElementById('revTicketsMode').classList.add('hidden');
    });
    document.getElementById('btnPvTickets').addEventListener('click', () => {
      document.getElementById('btnPvTickets').classList.add('active');
      document.getElementById('btnPvCard').classList.remove('active');
      document.getElementById('revTicketsMode').classList.remove('hidden');
      document.getElementById('revCardMode').classList.add('hidden');
    });

    // AI Modal, Appearance, Reset, Publish
    const openAi = () => { document.getElementById('aiModal').classList.remove('hidden'); setTimeout(() => document.getElementById('aiInput').focus(), 60); };
    document.getElementById('btnOpenAi').addEventListener('click', openAi);
    document.getElementById('btnShortcutAi').addEventListener('click', openAi);
    document.getElementById('btnRunAi').addEventListener('click', () => runAiParser(document.getElementById('aiInput').value));

    document.getElementById('btnAppearance').addEventListener('click', () => document.getElementById('appearanceModal').classList.remove('hidden'));
    document.querySelectorAll('#themeGroup .sel-pill').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.setTheme, document.documentElement.getAttribute('data-accent') || 'yellow')));
    document.querySelectorAll('#accentGroup .swatch').forEach((b) => b.addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') || 'spotx', b.dataset.setAccent)));

    document.getElementById('btnSaveDraft').addEventListener('click', () => saveState(false));
    document.getElementById('btnReset').addEventListener('click', () => {
      if (!state.name && !state.date && !state.tramos.length && !state.listas.length) { resetAll(); return; }
      confirmFn = resetAll;
      document.getElementById('confirmModal').classList.remove('hidden');
    });
    document.getElementById('confirmOk').addEventListener('click', () => {
      document.getElementById('confirmModal').classList.add('hidden');
      if (confirmFn) confirmFn();
    });
    document.getElementById('btnPublishNew').addEventListener('click', () => {
      document.getElementById('publishModal').classList.add('hidden');
      resetAll();
    });
    document.getElementById('btnCopyUrl').addEventListener('click', () => {
      if (navigator.clipboard) navigator.clipboard.writeText(document.getElementById('pubUrl').textContent).catch(() => {});
      showToast('Enlace copiado');
    });

    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.close).classList.add('hidden')));
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.classList.add('hidden'); }));
    document.querySelectorAll('[data-toast]').forEach((b) => b.addEventListener('click', () => showToast(b.dataset.toast)));
  }

  function syncMobileChromeHeights() {
    if (window.innerWidth > 820) {
      document.documentElement.style.removeProperty('--mob-header-h');
      document.documentElement.style.removeProperty('--mob-footer-h');
      return;
    }
    const header = document.querySelector('.top-shell');
    const footer = document.querySelector('.bottom-bar');
    if (header) document.documentElement.style.setProperty('--mob-header-h', `${Math.ceil(header.getBoundingClientRect().height)}px`);
    if (footer) document.documentElement.style.setProperty('--mob-footer-h', `${Math.ceil(footer.getBoundingClientRect().height)}px`);
  }

  applyTheme(localStorage.getItem(THEME_KEY) || 'spotx', localStorage.getItem(ACCENT_KEY) || 'yellow');
  bind();
  syncControls();
  renderAll();
  goStep(state.step || 0, false);
  syncMobileChromeHeights();
  window.addEventListener('resize', syncMobileChromeHeights);
  window.addEventListener('orientationchange', () => setTimeout(syncMobileChromeHeights, 120));
})();
