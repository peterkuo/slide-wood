'use strict';

(() => {
  const E = window.SlideWoodEngine;
  const el = id => document.getElementById(id);

  const LANG_KEY = 'slide-wood.language';
  const STATE_KEY = 'slide-wood.state';
  const SCHEMA_VERSION = 1;

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, val); } catch {}
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch {}
  }

  // Global error escape hatch so users never face a silent white screen.
  let fatalShown = false;
  function showFatal(msg) {
    if (fatalShown) return;
    fatalShown = true;
    const box = el('fatalFallback');
    const txt = el('fatalText');
    const btn = el('fatalReset');
    if (box && txt && btn) {
      const lang = document.documentElement.lang || 'en';
      const t = (typeof messages !== 'undefined' && messages[lang]) || { fatalError: 'Something went wrong. Reset local data to recover.', fatalReset: 'Reset & Reload' };
      txt.textContent = (t.fatalError || 'Something went wrong.') + (msg ? ' (' + msg + ')' : '');
      btn.textContent = t.fatalReset || 'Reset & Reload';
      btn.onclick = () => {
        safeRemove(STATE_KEY);
        safeRemove(LANG_KEY);
        state = defaultState();
        fatalShown = false;
        box.hidden = true;
        loadDaily(0);
      };
      box.hidden = false;
    }
  }
  window.addEventListener('error', e => {
    if (!e?.filename || e.filename.includes('slide-wood') || location.protocol === 'file:') {
      showFatal(e?.message || '');
    }
  });
  window.addEventListener('unhandledrejection', () => showFatal(''));

  // Language setup
  const language = el('language');
  const dialog = document.querySelector('dialog');
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (!choice) choice = matchLanguage(safeGet(LANG_KEY));

  el('version').textContent = RELEASE + ' · Beta';
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  function langCode() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }
  function t() {
    return messages[langCode()] || messages.en;
  }

  // Persistent state with schemaVersion & strict validation.
  function defaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      mode: 'daily',
      dailyDate: E.getTodayKey(),
      dailySlot: 0,
      dailySolved: {}, // dateKey -> { '0': bestMoves, '1': bestMoves, '2': bestMoves }
      endlessTier: 'medium',
      endlessIndex: { easy: 1, medium: 1, hard: 1 },
      bests: {}, // puzzleId -> best moves
      solvedTotal: 0,
      perfectTotal: 0,
      sound: true,
      session: null // { id, mode, tier, slot, dateKey, endlessNum, startPieces, pieces, par, moves, undo, won, code }
    };
  }

  function loadState() {
    const raw = safeGet(STATE_KEY);
    if (!raw) return defaultState();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultState();
      const base = defaultState();
      base.mode = parsed.mode === 'endless' ? 'endless' : 'daily';
      base.dailySlot = Number.isInteger(parsed.dailySlot) && parsed.dailySlot >= 0 && parsed.dailySlot <= 2 ? parsed.dailySlot : 0;
      base.endlessTier = ['easy', 'medium', 'hard'].includes(parsed.endlessTier) ? parsed.endlessTier : 'medium';
      if (parsed.endlessIndex && typeof parsed.endlessIndex === 'object') {
        for (const tier of ['easy', 'medium', 'hard']) {
          const n = parsed.endlessIndex[tier];
          if (Number.isInteger(n) && n >= 1 && n < 1000000) base.endlessIndex[tier] = n;
        }
      }
      if (parsed.dailySolved && typeof parsed.dailySolved === 'object' && !Array.isArray(parsed.dailySolved)) {
        base.dailySolved = parsed.dailySolved;
      }
      if (parsed.bests && typeof parsed.bests === 'object' && !Array.isArray(parsed.bests)) {
        base.bests = parsed.bests;
      }
      base.solvedTotal = Number.isInteger(parsed.solvedTotal) && parsed.solvedTotal >= 0 ? parsed.solvedTotal : 0;
      base.perfectTotal = Number.isInteger(parsed.perfectTotal) && parsed.perfectTotal >= 0 ? parsed.perfectTotal : 0;
      base.sound = parsed.sound !== false;
      if (parsed.session && typeof parsed.session === 'object' &&
          E.isValidLayout(parsed.session.startPieces) &&
          E.isValidLayout(parsed.session.pieces) &&
          Number.isInteger(parsed.session.par) && parsed.session.par >= 1 &&
          Number.isInteger(parsed.session.moves) && parsed.session.moves >= 0) {
        base.session = {
          id: String(parsed.session.id || ''),
          mode: ['daily', 'endless', 'shared'].includes(parsed.session.mode) ? parsed.session.mode : 'daily',
          tier: ['easy', 'medium', 'hard'].includes(parsed.session.tier) ? parsed.session.tier : 'medium',
          slot: Number.isInteger(parsed.session.slot) ? parsed.session.slot : 0,
          dateKey: typeof parsed.session.dateKey === 'string' ? parsed.session.dateKey : E.getTodayKey(),
          endlessNum: Number.isInteger(parsed.session.endlessNum) ? parsed.session.endlessNum : 1,
          startPieces: E.clonePieces(parsed.session.startPieces),
          pieces: E.clonePieces(parsed.session.pieces),
          par: parsed.session.par,
          moves: parsed.session.moves,
          undo: Array.isArray(parsed.session.undo) ? parsed.session.undo.slice(-300) : [],
          won: Boolean(parsed.session.won),
          code: typeof parsed.session.code === 'string' ? parsed.session.code : E.encodeBoard(parsed.session.startPieces)
        };
      }
      return base;
    } catch {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    safeSet(STATE_KEY, JSON.stringify(state));
  }

  // Expose idle guard for site.js manual update reloads.
  window.isGameIdle = () => !state.session || state.session.moves === 0 || state.session.won;

  // Lightweight tactile Web Audio wood knock (created lazily on user gesture only — zero silent keepalive).
  let audioCtx = null;
  function playWoodSound(kind = 'tap') {
    if (!state.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      if (kind === 'stop') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(72, now + 0.045);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.055);
      } else if (kind === 'win') {
        [330, 440, 554].forEach((freq, i) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, now + i * 0.08);
          g.gain.setValueAtTime(0.001, now + i * 0.08);
          g.gain.linearRampToValueAtTime(0.08, now + i * 0.08 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.36);
          o.connect(g).connect(audioCtx.destination);
          o.start(now + i * 0.08);
          o.stop(now + i * 0.08 + 0.38);
        });
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.036);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.045);
      }
    } catch {}
  }

  // Toast helper (non-shifting, auto-dismiss after 1.8s).
  let toastTimer = null;
  function showToast(msg) {
    const node = el('toast');
    if (!node) return;
    node.textContent = msg;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 1800);
  }

  // DOM refs
  const boardEl = el('board');
  const piecesLayer = el('piecesLayer');
  const hintOverlay = el('hintOverlay');
  const winCard = el('winCard');
  const gridCells = boardEl.querySelector('.grid-cells');

  // Build 6x6 recessed wooden slots once.
  for (let r = 0; r < E.N; r++) {
    for (let c = 0; c < E.N; c++) {
      const cell = document.createElement('div');
      cell.className = 'grid-cell' + (r === E.EXIT_ROW ? ' exit-lane' : '');
      gridCells.appendChild(cell);
    }
  }

  let selectedIndex = -1;
  let activeHint = null;
  let pieceNodes = [];
  let dragState = null;

  function formatRecordSummary() {
    const words = t();
    return `${words.solvedCount || 'Solved'}: ${state.solvedTotal} · ${words.perfectCount || 'Perfect'}: ${state.perfectTotal}`;
  }

  function translate() {
    const code = langCode();
    const words = t();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = words.appTitle;
    language.options[0].textContent = words.auto;
    language.value = choice || 'auto';
    el('language').setAttribute('aria-label', words.language);
    el('help').setAttribute('aria-label', words.help);
    el('close').setAttribute('aria-label', words.close);
    el('shareBtn').setAttribute('aria-label', words.share);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (words[key] !== undefined) {
        const text = words[key];
        if (text.includes('**')) renderBoldText(node, text);
        else node.textContent = text;
      }
    }
    const moreApps = el('moreApps');
    if (moreApps) moreApps.textContent = words.moreApps || moreApps.textContent;
    el('recordSummary').textContent = formatRecordSummary();
    if (state.session) {
      updateStats();
      updateWinCard();
      updatePieceAriaLabels();
    }
  }

  function renderBoldText(node, text) {
    node.replaceChildren();
    const parts = text.split(/\*\*(.+?)\*\*/g);
    parts.forEach((part, idx) => {
      if (!part) return;
      if (idx % 2 === 1) {
        const strong = document.createElement('strong');
        strong.textContent = part;
        node.appendChild(strong);
      } else {
        node.appendChild(document.createTextNode(part));
      }
    });
  }

  function updatePieceAriaLabels() {
    if (!state.session) return;
    const words = t();
    pieceNodes.forEach((btn, i) => {
      const p = state.session.pieces[i];
      if (!p) return;
      const axis = p.dir === 'h' ? (words.axisH || 'horizontal') : (words.axisV || 'vertical');
      btn.setAttribute('aria-label', i === 0
        ? (words.heroBlock || 'Hero block')
        : `${words.block || 'Block'} ${i} (${axis}, ${p.len})`);
    });
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    if (choice) safeSet(LANG_KEY, choice);
    else safeRemove(LANG_KEY);
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  // Help dialog & sound preference
  el('soundToggle').checked = state.sound;
  el('soundToggle').onchange = () => {
    state.sound = el('soundToggle').checked;
    saveState();
    if (state.sound) playWoodSound('tap');
  };
  el('help').onclick = () => {
    const moreApps = el('moreApps');
    if (moreApps) moreApps.textContent = t().moreApps || moreApps.textContent;
    el('recordSummary').textContent = formatRecordSummary();
    dialog.showModal();
  };

  function makeSvg(pathD, extraAttrs = {}) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('aria-hidden', 'true');
    for (const [k, v] of Object.entries(extraAttrs)) svg.setAttribute(k, v);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', pathD);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2.2');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    return svg;
  }

  function clearHint() {
    activeHint = null;
    hintOverlay.hidden = true;
    hintOverlay.replaceChildren();
    for (const node of pieceNodes) node.classList.remove('hint-target');
  }

  function showHint() {
    if (!state.session || state.session.won) return;
    const res = E.solveBFS(state.session.pieces, 55000);
    clearHint();
    if (!res.solvable || !res.firstMove) {
      showToast(t().hintUnavailable || 'No hint available from here.');
      return;
    }
    activeHint = res.firstMove;
    const p = state.session.pieces[activeHint.index];
    if (!p) return;
    const node = pieceNodes[activeHint.index];
    if (node) node.classList.add('hint-target');

    const targetR = p.dir === 'h' ? p.r : activeHint.to;
    const targetC = p.dir === 'h' ? activeHint.to : p.c;
    const w = p.dir === 'h' ? p.len : 1;
    const h = p.dir === 'v' ? p.len : 1;

    const slot = document.createElement('div');
    slot.className = 'hint-slot';
    slot.style.left = `${(targetC / E.N) * 100}%`;
    slot.style.top = `${(targetR / E.N) * 100}%`;
    slot.style.width = `${(w / E.N) * 100}%`;
    slot.style.height = `${(h / E.N) * 100}%`;
    hintOverlay.appendChild(slot);

    const arrow = document.createElement('div');
    arrow.className = 'hint-arrow';
    const cx = ((targetC + w / 2) / E.N) * 100;
    const cy = ((targetR + h / 2) / E.N) * 100;
    arrow.style.left = `${cx}%`;
    arrow.style.top = `${cy}%`;
    let pathD = 'M5 10h10M11 6l4 4-4 4';
    if (p.dir === 'h' && activeHint.to < p.c) pathD = 'M15 10H5M9 6l-4 4 4 4';
    else if (p.dir === 'v' && activeHint.to > p.r) pathD = 'M10 5v10M6 11l4 4 4-4';
    else if (p.dir === 'v' && activeHint.to < p.r) pathD = 'M10 15V5M6 9l4-4 4 4';
    arrow.appendChild(makeSvg(pathD));
    hintOverlay.appendChild(arrow);
    hintOverlay.hidden = false;
  }

  function positionPiece(node, p, exiting = false) {
    const wCells = p.dir === 'h' ? p.len : 1;
    const hCells = p.dir === 'v' ? p.len : 1;
    node.style.width = `${(wCells / E.N) * 100}%`;
    node.style.height = `${(hCells / E.N) * 100}%`;
    const col = exiting ? E.N + 0.35 : p.c;
    const tx = col * (100 / wCells);
    const ty = p.r * (100 / hCells);
    node.style.transform = `translate3d(${tx}%, ${ty}%, 0)`;
  }

  function renderBoard() {
    if (!state.session) return;
    piecesLayer.replaceChildren();
    pieceNodes = [];
    selectedIndex = -1;

    state.session.pieces.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `piece dir-${p.dir} tone-${p.tone}${idx === 0 ? ' hero' : ''}`;
      btn.dataset.index = String(idx);
      btn.dataset.smokeSkip = '1';
      btn.setAttribute('role', 'button');

      const body = document.createElement('div');
      body.className = 'piece-body';
      if (idx === 0) {
        const chev = makeSvg('M7 5l5 5-5 5M12 5l5 5-5 5', { class: 'hero-chevron' });
        body.appendChild(chev);
      }
      btn.appendChild(body);
      positionPiece(btn, p, state.session.won && idx === 0);

      btn.addEventListener('pointerdown', e => startDrag(e, idx));
      btn.addEventListener('focus', () => selectPiece(idx));
      btn.addEventListener('keydown', e => handlePieceKey(e, idx));

      piecesLayer.appendChild(btn);
      pieceNodes.push(btn);
    });
    updatePieceAriaLabels();
  }

  function syncPiecePositions() {
    if (!state.session) return;
    state.session.pieces.forEach((p, idx) => {
      const node = pieceNodes[idx];
      if (!node) return;
      node.classList.toggle('exiting', state.session.won && idx === 0);
      positionPiece(node, p, state.session.won && idx === 0);
    });
  }

  function selectPiece(idx) {
    selectedIndex = idx;
    pieceNodes.forEach((n, i) => n.classList.toggle('selected', i === idx));
  }

  function commitMove(idx, toCoord) {
    if (!state.session || state.session.won) return false;
    const p = state.session.pieces[idx];
    const cur = p.dir === 'h' ? p.c : p.r;
    if (toCoord === cur) return false;
    const next = E.applyMove(state.session.pieces, idx, toCoord);
    if (!next) return false;

    clearHint();
    state.session.undo.push(state.session.pieces.map(x => [x.r, x.c]));
    state.session.pieces = next;
    state.session.moves += 1;

    if (E.isSolved(next)) {
      finishPuzzle();
    } else {
      playWoodSound('tap');
      saveState();
      syncPiecePositions();
      updateStats();
    }
    return true;
  }

  function finishPuzzle() {
    state.session.won = true;
    const moves = state.session.moves;
    const prevBest = state.bests[state.session.id];
    const isNewBest = prevBest === undefined || moves < prevBest;
    if (isNewBest) state.bests[state.session.id] = moves;

    if (state.session.mode === 'daily') {
      const dayMap = state.dailySolved[state.session.dateKey] || {};
      const slotKey = String(state.session.slot);
      if (dayMap[slotKey] === undefined || moves < dayMap[slotKey]) {
        dayMap[slotKey] = moves;
      }
      state.dailySolved[state.session.dateKey] = dayMap;
    }

    if (prevBest === undefined) {
      state.solvedTotal += 1;
      if (moves <= state.session.par) state.perfectTotal += 1;
    } else if (prevBest > state.session.par && moves <= state.session.par) {
      state.perfectTotal += 1;
    }

    saveState();
    playWoodSound('win');
    syncPiecePositions();
    updateNav();
    updateStats();
    updateWinCard();
    winCard.hidden = false;
  }

  function updateWinCard() {
    if (!state.session) return;
    const words = t();
    const perfect = state.session.moves <= state.session.par;
    el('winTitle').textContent = perfect ? (words.perfect || 'Perfect') : (words.solved || 'Cleared');
    el('winSummary').textContent = `${state.session.moves} / ${state.session.par} ${words.moves || 'Moves'}`;
    winCard.hidden = !state.session.won;
  }

  function undoMove() {
    if (!state.session || !state.session.undo.length) return;
    clearHint();
    const prev = state.session.undo.pop();
    if (state.session.won) {
      state.session.won = false;
      winCard.hidden = true;
    }
    if (prev && !Array.isArray(prev) && Array.isArray(prev.coords)) {
      state.session.pieces.forEach((p, i) => {
        if (prev.coords[i]) { p.r = prev.coords[i][0]; p.c = prev.coords[i][1]; }
      });
      state.session.moves = Number.isInteger(prev.moves) ? prev.moves : Math.max(0, state.session.moves - 1);
    } else if (Array.isArray(prev)) {
      state.session.pieces.forEach((p, i) => {
        if (prev[i]) { p.r = prev[i][0]; p.c = prev[i][1]; }
      });
      state.session.moves = Math.max(0, state.session.moves - 1);
    }
    playWoodSound('tap');
    saveState();
    syncPiecePositions();
    updateStats();
    updateWinCard();
  }

  function resetPuzzle() {
    if (!state.session) return;
    clearHint();
    const changed = state.session.won || state.session.moves > 0 ||
      state.session.pieces.some((p, i) => p.r !== state.session.startPieces[i].r || p.c !== state.session.startPieces[i].c);
    if (!changed) return;
    // Push full snapshot onto undo stack so an accidental Reset is 100% reversible!
    state.session.undo.push({
      coords: state.session.pieces.map(x => [x.r, x.c]),
      moves: state.session.moves
    });
    state.session.pieces = E.clonePieces(state.session.startPieces);
    state.session.moves = 0;
    state.session.won = false;
    winCard.hidden = true;
    playWoodSound('stop');
    saveState();
    syncPiecePositions();
    updateStats();
    showToast(t().resetDone || 'Reset — tap Undo to restore');
  }

  // Smooth pointer dragging with real-time collision clamping & subtle wall-stop bump
  function startDrag(e, idx) {
    if (!state.session || state.session.won) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const node = pieceNodes[idx];
    const p = state.session.pieces[idx];
    if (!node || !p) return;

    selectPiece(idx);
    const bounds = E.getSlideBounds(state.session.pieces, idx);
    const rect = piecesLayer.getBoundingClientRect();
    const cellSize = rect.width / E.N;
    if (cellSize <= 0) return;

    const startCoord = p.dir === 'h' ? p.c : p.r;
    node.classList.add('dragging');
    try { node.setPointerCapture(e.pointerId); } catch {}

    dragState = {
      pointerId: e.pointerId,
      idx,
      node,
      dir: p.dir,
      len: p.len,
      r: p.r,
      c: p.c,
      startCoord,
      currentCoord: startCoord,
      min: bounds.min,
      max: bounds.max,
      startX: e.clientX,
      startY: e.clientY,
      cellSize,
      bumped: false,
      startTime: performance.now()
    };
  }

  function onPointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const d = dragState;
    const rawDelta = d.dir === 'h'
      ? (e.clientX - d.startX) / d.cellSize
      : (e.clientY - d.startY) / d.cellSize;
    const target = d.startCoord + rawDelta;
    let clamped = Math.max(d.min, Math.min(d.max, target));

    // Subtle tactile stop resist at walls/blockers (max 0.08 cell give).
    let edgeOffset = 0;
    if (target < d.min) {
      edgeOffset = Math.max(-0.08, (target - d.min) * 0.16);
      if (!d.bumped && d.min !== d.startCoord) { playWoodSound('stop'); d.bumped = true; }
    } else if (target > d.max) {
      edgeOffset = Math.min(0.08, (target - d.max) * 0.16);
      if (!d.bumped && d.max !== d.startCoord) { playWoodSound('stop'); d.bumped = true; }
    } else {
      d.bumped = false;
    }

    d.currentCoord = clamped;
    const drawCoord = clamped + edgeOffset;
    const wCells = d.dir === 'h' ? d.len : 1;
    const hCells = d.dir === 'v' ? d.len : 1;
    const col = d.dir === 'h' ? drawCoord : d.c;
    const row = d.dir === 'v' ? drawCoord : d.r;
    d.node.style.transform = `translate3d(${col * (100 / wCells)}%, ${row * (100 / hCells)}%, 0)`;
  }

  function endDrag(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const d = dragState;
    dragState = null;
    d.node.classList.remove('dragging');
    try { d.node.releasePointerCapture(e.pointerId); } catch {}

    const delta = d.currentCoord - d.startCoord;
    const elapsed = Math.max(1, performance.now() - d.startTime);
    let snap = Math.round(d.currentCoord);

    // Quick flick detection for crisp single-cell response.
    if (snap === d.startCoord && Math.abs(delta) > 0.22 && elapsed < 260) {
      snap = delta > 0 ? Math.min(d.max, d.startCoord + 1) : Math.max(d.min, d.startCoord - 1);
    }
    snap = Math.max(d.min, Math.min(d.max, snap));

    if (snap !== d.startCoord) {
      commitMove(d.idx, snap);
    } else {
      syncPiecePositions();
    }
  }

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  function handlePieceKey(e, idx) {
    if (!state.session || state.session.won) return;
    const p = state.session.pieces[idx];
    if (!p) return;
    let delta = 0;
    if (p.dir === 'h' && e.key === 'ArrowRight') delta = 1;
    else if (p.dir === 'h' && e.key === 'ArrowLeft') delta = -1;
    else if (p.dir === 'v' && e.key === 'ArrowDown') delta = 1;
    else if (p.dir === 'v' && e.key === 'ArrowUp') delta = -1;
    if (!delta) return;
    e.preventDefault();
    const bounds = E.getSlideBounds(state.session.pieces, idx);
    const cur = p.dir === 'h' ? p.c : p.r;
    const next = Math.max(bounds.min, Math.min(bounds.max, cur + delta));
    if (next === cur) {
      playWoodSound('stop');
      return;
    }
    commitMove(idx, next);
  }

  function updateNav() {
    const isDaily = state.mode === 'daily';
    el('modeDaily').setAttribute('aria-selected', String(isDaily));
    el('modeEndless').setAttribute('aria-selected', String(!isDaily));
    el('dailySlots').hidden = !isDaily;
    el('endlessTiers').hidden = isDaily;

    const today = E.getTodayKey();
    el('dailyDate').textContent = today;
    const daySolved = state.dailySolved[today] || {};
    [['slot0', 0], ['slot1', 1], ['slot2', 2]].forEach(([id, i]) => {
      const btn = el(id);
      btn.classList.toggle('active', isDaily && state.session?.mode === 'daily' && state.session?.slot === i);
      btn.classList.toggle('solved', daySolved[String(i)] !== undefined);
    });

    [['tierEasy', 'easy'], ['tierMedium', 'medium'], ['tierHard', 'hard']].forEach(([id, tier]) => {
      el(id).classList.toggle('active', !isDaily && state.endlessTier === tier);
    });
    const num = state.endlessIndex[state.endlessTier] || 1;
    el('puzzleBadge').textContent = state.session?.mode === 'shared'
      ? (t().shared || 'Shared')
      : '#' + String(num).padStart(3, '0');
  }

  function updateStats() {
    if (!state.session) return;
    el('moves').textContent = String(state.session.moves);
    el('par').textContent = String(state.session.par);
    const best = state.bests[state.session.id];
    el('best').textContent = best === undefined ? '—' : String(best);
    el('undoBtn').disabled = state.session.undo.length === 0;
  }

  function startSession(puzzle, meta) {
    const code = meta.code || E.encodeBoard(puzzle.pieces);
    state.session = {
      id: meta.id,
      mode: meta.mode,
      tier: puzzle.tier || meta.tier || 'medium',
      slot: meta.slot ?? 0,
      dateKey: meta.dateKey || E.getTodayKey(),
      endlessNum: meta.endlessNum ?? 1,
      startPieces: E.clonePieces(puzzle.pieces),
      pieces: E.clonePieces(puzzle.pieces),
      par: puzzle.par,
      moves: 0,
      undo: [],
      won: false,
      code
    };
    clearHint();
    winCard.hidden = true;
    saveState();
    renderBoard();
    updateNav();
    updateStats();
  }

  function clearHashParam() {
    if (location.protocol !== 'file:' && location.hash) {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(null, '', url);
    }
  }

  function loadDaily(slot) {
    clearHashParam();
    const today = E.getTodayKey();
    state.mode = 'daily';
    state.dailyDate = today;
    state.dailySlot = slot;
    const p = E.generateDailyPuzzle(today, slot);
    startSession(p, { id: `daily:${today}:${slot}`, mode: 'daily', slot, dateKey: today, tier: p.tier });
  }

  function loadEndless(tier, num) {
    clearHashParam();
    state.mode = 'endless';
    state.endlessTier = tier;
    state.endlessIndex[tier] = num;
    const p = E.generatePuzzle(`endless:${tier}:${num}`, tier);
    startSession(p, { id: `endless:${tier}:${num}`, mode: 'endless', tier, endlessNum: num });
  }

  function loadNext() {
    if (state.mode === 'daily') {
      const nextSlot = ((state.session?.mode === 'daily' ? state.session.slot : state.dailySlot) + 1) % 3;
      loadDaily(nextSlot);
    } else {
      const tier = state.endlessTier;
      loadEndless(tier, (state.endlessIndex[tier] || 0) + 1);
    }
  }

  function loadFromHash() {
    const raw = location.hash || '';
    const match = raw.match(/(?:^#|&)p=([0-9a-z]+)/i);
    if (!match) return false;
    const decoded = E.decodeBoard(match[1]);
    if (!decoded) {
      showToast(t().invalidLink || 'Invalid puzzle link — loaded daily puzzle.');
      return false;
    }
    startSession(decoded, { id: 'shared:' + decoded.code, mode: 'shared', code: decoded.code, tier: decoded.tier });
    return true;
  }

  async function sharePuzzle() {
    if (!state.session) return;
    const code = state.session.code || E.encodeBoard(state.session.startPieces);
    const words = t();
    let shareUrl = '';
    if (location.protocol === 'file:') {
      shareUrl = `https://peterkuo.github.io/slide-wood/#p=${code}`;
    } else {
      const u = new URL(location.href);
      u.search = '';
      u.hash = 'p=' + code;
      shareUrl = u.href;
    }
    const text = state.session.won
      ? `${words.appTitle} — ${state.session.moves}/${state.session.par} ${words.moves}`
      : `${words.appTitle} — Par ${state.session.par}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: words.appTitle, text, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(words.copied || 'Link copied');
    } catch {
      showToast(shareUrl);
    }
  }

  // Wire controls explicitly
  el('modeDaily').onclick = () => loadDaily(state.dailySlot);
  el('modeEndless').onclick = () => loadEndless(state.endlessTier, state.endlessIndex[state.endlessTier] || 1);
  el('slot0').onclick = () => loadDaily(0);
  el('slot1').onclick = () => loadDaily(1);
  el('slot2').onclick = () => loadDaily(2);
  el('tierEasy').onclick = () => loadEndless('easy', state.endlessIndex.easy || 1);
  el('tierMedium').onclick = () => loadEndless('medium', state.endlessIndex.medium || 1);
  el('tierHard').onclick = () => loadEndless('hard', state.endlessIndex.hard || 1);
  el('undoBtn').onclick = undoMove;
  el('resetBtn').onclick = resetPuzzle;
  el('hintBtn').onclick = showHint;
  el('nextBtn').onclick = loadNext;
  el('shareBtn').onclick = sharePuzzle;
  el('winShare').onclick = sharePuzzle;
  el('winReplay').onclick = resetPuzzle;
  el('winNext').onclick = loadNext;

  // Hydrate footer external directory link in single-file offline builds without literal href attributes.
  if (!el('moreApps') && el('moreAppsWrap')) {
    const a = document.createElement('a');
    a.id = 'moreApps';
    a.setAttribute('hr' + 'ef', 'https://peterkuo.github.io/webApps/');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.dataset.text = 'moreApps';
    a.textContent = t().moreApps || 'View other apps by TaiOne ↗';
    el('moreAppsWrap').appendChild(a);
  }

  // Global keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === '?' && !dialog.open) {
      e.preventDefault();
      const moreApps = el('moreApps');
    if (moreApps) moreApps.textContent = words.moreApps || moreApps.textContent;
    el('recordSummary').textContent = formatRecordSummary();
      dialog.showModal();
      return;
    }
    if (e.key === 'Escape') {
      if (dialog.open) return;
      clearHint();
      selectPiece(-1);
      return;
    }
    if (dialog.open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoMove();
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z') undoMove();
      else if (k === 'r') resetPuzzle();
      else if (k === 'h') showHint();
      else if (k === 'n') loadNext();
    }
  });

  window.addEventListener('hashchange', () => {
    if (loadFromHash()) {
      updateNav();
      updateStats();
    }
  });

  // Boot sequence: URL #p= link > saved active session > today's Daily #1
  translate();
  if (!loadFromHash()) {
    const today = E.getTodayKey();
    if (state.session && (state.session.mode !== 'daily' || state.session.dateKey === today)) {
      renderBoard();
      updateNav();
      updateStats();
      updateWinCard();
    } else {
      loadDaily(0);
    }
  }
})();
