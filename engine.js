'use strict';

// Pure 6x6 Rush Hour engine: deterministic PRNG, reverse random walk generator,
// exact BFS shortest-path solver (piece-move metric), and URL-safe board codec.
(function (root) {
  const N = 6;
  const EXIT_ROW = 2;
  const GOAL_COL = 4;

  const TIERS = {
    easy: { minPar: 5, maxPar: 8, minPieces: 9, maxPieces: 12, revCap: 1500, maxLayouts: 24, bfsCap: 45000 },
    medium: { minPar: 9, maxPar: 13, minPieces: 11, maxPieces: 13, revCap: 3200, maxLayouts: 32, bfsCap: 65000 },
    hard: { minPar: 14, maxPar: 28, minPieces: 11, maxPieces: 14, revCap: 6500, maxLayouts: 45, bfsCap: 85000 }
  };

  // BFS-verified fallback boards (par 4 / 11 / 24).
  const FALLBACKS = {
    easy: [
      { id: 'hero', r: 2, c: 0, len: 2, dir: 'h', tone: 0 },
      { id: 'p1', r: 1, c: 3, len: 2, dir: 'v', tone: 7 },
      { id: 'p2', r: 5, c: 4, len: 2, dir: 'h', tone: 3 },
      { id: 'p3', r: 2, c: 5, len: 2, dir: 'v', tone: 7 },
      { id: 'p4', r: 1, c: 4, len: 2, dir: 'h', tone: 2 },
      { id: 'p5', r: 3, c: 2, len: 3, dir: 'v', tone: 8 },
      { id: 'p6', r: 3, c: 3, len: 2, dir: 'v', tone: 3 },
      { id: 'p7', r: 2, c: 4, len: 2, dir: 'v', tone: 7 },
      { id: 'p8', r: 0, c: 2, len: 2, dir: 'v', tone: 3 },
      { id: 'p9', r: 4, c: 0, len: 2, dir: 'v', tone: 7 }
    ],
    medium: [
      { id: 'hero', r: 2, c: 0, len: 2, dir: 'h', tone: 0 },
      { id: 'p1', r: 2, c: 5, len: 3, dir: 'v', tone: 8 },
      { id: 'p2', r: 0, c: 0, len: 3, dir: 'h', tone: 5 },
      { id: 'p3', r: 0, c: 5, len: 2, dir: 'v', tone: 7 },
      { id: 'p4', r: 2, c: 4, len: 3, dir: 'v', tone: 4 },
      { id: 'p5', r: 1, c: 3, len: 2, dir: 'h', tone: 3 },
      { id: 'p6', r: 4, c: 2, len: 2, dir: 'h', tone: 1 },
      { id: 'p7', r: 4, c: 1, len: 2, dir: 'v', tone: 7 },
      { id: 'p8', r: 1, c: 2, len: 2, dir: 'v', tone: 3 },
      { id: 'p9', r: 1, c: 0, len: 2, dir: 'h', tone: 1 },
      { id: 'p10', r: 3, c: 0, len: 2, dir: 'v', tone: 3 },
      { id: 'p11', r: 3, c: 1, len: 3, dir: 'h', tone: 6 },
      { id: 'p12', r: 5, c: 3, len: 2, dir: 'h', tone: 1 }
    ],
    hard: [
      { id: 'hero', r: 2, c: 1, len: 2, dir: 'h', tone: 0 },
      { id: 'p1', r: 0, c: 4, len: 2, dir: 'h', tone: 2 },
      { id: 'p2', r: 0, c: 0, len: 2, dir: 'v', tone: 3 },
      { id: 'p3', r: 5, c: 2, len: 3, dir: 'h', tone: 6 },
      { id: 'p4', r: 4, c: 5, len: 2, dir: 'v', tone: 3 },
      { id: 'p5', r: 0, c: 2, len: 2, dir: 'v', tone: 7 },
      { id: 'p6', r: 1, c: 3, len: 3, dir: 'h', tone: 5 },
      { id: 'p7', r: 4, c: 1, len: 2, dir: 'v', tone: 7 },
      { id: 'p8', r: 3, c: 1, len: 2, dir: 'h', tone: 3 },
      { id: 'p9', r: 3, c: 4, len: 2, dir: 'v', tone: 7 },
      { id: 'p10', r: 2, c: 3, len: 3, dir: 'v', tone: 4 },
      { id: 'p11', r: 2, c: 0, len: 2, dir: 'v', tone: 7 }
    ]
  };

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clonePieces(pieces) {
    return pieces.map(p => ({ id: p.id, r: p.r, c: p.c, len: p.len, dir: p.dir, tone: p.tone }));
  }

  function assignTone(piece, index) {
    if (index === 0) return 0;
    if (piece.dir === 'h') {
      return piece.len === 3 ? (index % 2 === 0 ? 5 : 6) : ((index % 3) + 1);
    }
    return piece.len === 3 ? (index % 2 === 0 ? 4 : 8) : (index % 2 === 0 ? 3 : 7);
  }

  function buildGrid(pieces, target) {
    const grid = target || new Int8Array(N * N);
    grid.fill(-1);
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (p.dir === 'h') {
        const base = p.r * N + p.c;
        for (let k = 0; k < p.len; k++) grid[base + k] = i;
      } else {
        for (let k = 0; k < p.len; k++) grid[(p.r + k) * N + p.c] = i;
      }
    }
    return grid;
  }

  function isValidLayout(pieces) {
    if (!Array.isArray(pieces) || pieces.length < 1 || pieces.length > 18) return false;
    const hero = pieces[0];
    if (!hero || hero.dir !== 'h' || hero.len !== 2 || hero.r !== EXIT_ROW) return false;
    const grid = new Int8Array(N * N);
    grid.fill(-1);
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (!p || (p.dir !== 'h' && p.dir !== 'v') || (p.len !== 2 && p.len !== 3)) return false;
      if (!Number.isInteger(p.r) || !Number.isInteger(p.c)) return false;
      if (p.r < 0 || p.c < 0) return false;
      if (p.dir === 'h' && p.c + p.len > N) return false;
      if (p.dir === 'v' && p.r + p.len > N) return false;
      if (i > 0 && p.dir === 'h' && p.r === EXIT_ROW && p.c > hero.c) return false;
      for (let k = 0; k < p.len; k++) {
        const rr = p.dir === 'h' ? p.r : p.r + k;
        const cc = p.dir === 'h' ? p.c + k : p.c;
        const idx = rr * N + cc;
        if (grid[idx] !== -1) return false;
        grid[idx] = i;
      }
    }
    return true;
  }

  function isSolved(pieces) {
    return pieces[0].c >= GOAL_COL;
  }

  function getSlideBounds(pieces, index, grid) {
    const g = grid || buildGrid(pieces);
    const p = pieces[index];
    if (p.dir === 'h') {
      let minC = p.c;
      while (minC > 0 && g[p.r * N + (minC - 1)] === -1) minC--;
      let maxC = p.c;
      while (maxC + p.len < N && g[p.r * N + (maxC + p.len)] === -1) maxC++;
      return { min: minC, max: maxC };
    }
    let minR = p.r;
    while (minR > 0 && g[(minR - 1) * N + p.c] === -1) minR--;
    let maxR = p.r;
    while (maxR + p.len < N && g[(maxR + p.len) * N + p.c] === -1) maxR++;
    return { min: minR, max: maxR };
  }

  function isExitClear(pieces) {
    const hero = pieces[0];
    if (hero.c >= GOAL_COL) return true;
    const g = buildGrid(pieces);
    for (let c = hero.c + hero.len; c < N; c++) {
      if (g[EXIT_ROW * N + c] !== -1) return false;
    }
    return true;
  }

  function stateKey(coords) {
    let s = '';
    for (let i = 0; i < coords.length; i++) s += coords[i];
    return s;
  }

  // Exact BFS shortest-path solver under Rush Hour piece-move metric.
  // Moving one piece any unobstructed distance along its axis counts as 1 move.
  function solveBFS(pieces, maxStates = 55000) {
    if (!isValidLayout(pieces)) return { solvable: false, par: -1, firstMove: null, states: 0 };
    const m = pieces.length;
    const fixed = new Int8Array(m);
    const lens = new Int8Array(m);
    const isH = new Uint8Array(m);
    const startCoords = new Uint8Array(m);

    for (let i = 0; i < m; i++) {
      const p = pieces[i];
      isH[i] = p.dir === 'h' ? 1 : 0;
      lens[i] = p.len;
      fixed[i] = isH[i] ? p.r : p.c;
      startCoords[i] = isH[i] ? p.c : p.r;
    }

    if (startCoords[0] >= GOAL_COL) {
      return { solvable: true, par: 0, firstMove: null, states: 1 };
    }

    // Fast exit-clear check for depth 1.
    const grid = new Int8Array(N * N);
    const fill = coords => {
      grid.fill(-1);
      for (let i = 0; i < m; i++) {
        const len = lens[i];
        const fix = fixed[i];
        const pos = coords[i];
        if (isH[i]) {
          const base = fix * N + pos;
          for (let k = 0; k < len; k++) grid[base + k] = i;
        } else {
          for (let k = 0; k < len; k++) grid[(pos + k) * N + fix] = i;
        }
      }
    };

    const startKey = stateKey(startCoords);
    const visited = new Set();
    visited.add(startKey);

    const qCoords = [startCoords];
    const qDist = [0];
    const qFirst = [-1]; // packed (pieceIdx << 4) | toCoord
    let head = 0;

    while (head < qCoords.length) {
      const cur = qCoords[head];
      const d = qDist[head];
      const first = qFirst[head];
      head++;

      fill(cur);

      // Quick winning test: if hero can slide straight to GOAL_COL right now.
      let clear = true;
      for (let c = cur[0] + 2; c < N; c++) {
        if (grid[EXIT_ROW * N + c] !== -1) { clear = false; break; }
      }
      if (clear) {
        const movePacked = first !== -1 ? first : GOAL_COL;
        return {
          solvable: true,
          par: d + 1,
          firstMove: {
            index: movePacked >> 4,
            to: movePacked & 15,
            dir: isH[movePacked >> 4] ? 'h' : 'v'
          },
          states: visited.size
        };
      }

      if (visited.size >= maxStates) {
        return { solvable: false, truncated: true, par: -1, firstMove: null, states: visited.size };
      }

      for (let i = 0; i < m; i++) {
        const pos = cur[i];
        const len = lens[i];
        const fix = fixed[i];
        const horiz = isH[i];

        let minP = pos;
        let maxP = pos;
        if (horiz) {
          const rowBase = fix * N;
          while (minP > 0 && grid[rowBase + minP - 1] === -1) minP--;
          while (maxP + len < N && grid[rowBase + maxP + len] === -1) maxP++;
        } else {
          while (minP > 0 && grid[(minP - 1) * N + fix] === -1) minP--;
          while (maxP + len < N && grid[(maxP + len) * N + fix] === -1) maxP++;
        }

        // Try farther slides first for slightly shallower branching hits.
        for (let np = minP; np <= maxP; np++) {
          if (np === pos) continue;
          const next = new Uint8Array(cur);
          next[i] = np;
          const k = stateKey(next);
          if (visited.has(k)) continue;
          visited.add(k);
          qCoords.push(next);
          qDist.push(d + 1);
          qFirst.push(first !== -1 ? first : ((i << 4) | np));
        }
      }
    }

    return { solvable: false, truncated: false, par: -1, firstMove: null, states: visited.size };
  }

  function applyMove(pieces, index, toCoord) {
    const p = pieces[index];
    if (!p) return null;
    const bounds = getSlideBounds(pieces, index);
    if (toCoord < bounds.min || toCoord > bounds.max) return null;
    const cur = p.dir === 'h' ? p.c : p.r;
    if (toCoord === cur) return null;
    const next = clonePieces(pieces);
    if (p.dir === 'h') next[index].c = toCoord;
    else next[index].r = toCoord;
    return next;
  }

  function createSolvedLayout(rng, cfg) {
    const target = cfg.minPieces + Math.floor(rng() * (cfg.maxPieces - cfg.minPieces + 1));
    const pieces = [{ id: 'hero', r: EXIT_ROW, c: GOAL_COL, len: 2, dir: 'h', tone: 0 }];
    const grid = new Int8Array(N * N);
    buildGrid(pieces, grid);

    let guard = 0;
    while (pieces.length < target && guard < 180) {
      guard++;
      const dir = rng() < 0.57 ? 'v' : 'h';
      const len = rng() < 0.28 ? 3 : 2;
      let r, c;
      if (dir === 'h') {
        r = Math.floor(rng() * N);
        if (r === EXIT_ROW) continue; // Keep exit lane clear of non-hero horizontal pieces.
        c = Math.floor(rng() * (N - len + 1));
      } else {
        // Favor columns 2..5 so vertical blockers can slide across the exit lane during scrambling.
        c = rng() < 0.68 ? (2 + Math.floor(rng() * 4)) : Math.floor(rng() * N);
        r = Math.floor(rng() * (N - len + 1));
      }

      let free = true;
      for (let k = 0; k < len; k++) {
        const rr = dir === 'h' ? r : r + k;
        const cc = dir === 'h' ? c + k : c;
        if (grid[rr * N + cc] !== -1) { free = false; break; }
      }
      if (!free) continue;

      const idx = pieces.length;
      const p = { id: 'p' + idx, r, c, len, dir, tone: 1 };
      p.tone = assignTone(p, idx);
      pieces.push(p);
      for (let k = 0; k < len; k++) {
        const rr = dir === 'h' ? r : r + k;
        const cc = dir === 'h' ? c + k : c;
        grid[rr * N + cc] = idx;
      }
    }
    return pieces;
  }

  function reverseRandomWalk(pieces, steps, rng) {
    const cur = clonePieces(pieces);
    const grid = new Int8Array(N * N);
    let lastPiece = -1;
    for (let s = 0; s < steps; s++) {
      buildGrid(cur, grid);
      const candidates = [];
      for (let i = 0; i < cur.length; i++) {
        const p = cur[i];
        const b = getSlideBounds(cur, i, grid);
        const pos = p.dir === 'h' ? p.c : p.r;
        if (b.min === pos && b.max === pos) continue;
        const weight = i === lastPiece ? 0.35 : (i === 0 && pos >= 3 ? 2.2 : 1.0);
        for (let np = b.min; np <= b.max; np++) {
          if (np === pos) continue;
          let extra = 1.0;
          // Encourage pulling vertical pieces across row 2 once hero leaves the right edge.
          if (p.dir === 'v' && p.c > cur[0].c + 1 && np <= EXIT_ROW && np + p.len - 1 >= EXIT_ROW) {
            extra = 2.0;
          }
          // Encourage pushing hero further left early on.
          if (i === 0 && np < pos) extra = 1.8;
          candidates.push({ i, np, w: weight * extra });
        }
      }
      if (!candidates.length) break;
      let total = 0;
      for (let k = 0; k < candidates.length; k++) total += candidates[k].w;
      let pick = rng() * total;
      let chosen = candidates[candidates.length - 1];
      for (let k = 0; k < candidates.length; k++) {
        pick -= candidates[k].w;
        if (pick <= 0) { chosen = candidates[k]; break; }
      }
      if (cur[chosen.i].dir === 'h') cur[chosen.i].c = chosen.np;
      else cur[chosen.i].r = chosen.np;
      lastPiece = chosen.i;
    }
    return cur;
  }

  // Sample deep reachable states from a solved configuration via reverse BFS,
  // then verify true shortest distance back to ANY winning state via forward BFS.
  function mineDeepStates(solvedPieces, cap, rng) {
    const m = solvedPieces.length;
    const fixed = new Int8Array(m);
    const lens = new Int8Array(m);
    const isH = new Uint8Array(m);
    const start = new Uint8Array(m);
    for (let i = 0; i < m; i++) {
      const p = solvedPieces[i];
      isH[i] = p.dir === 'h' ? 1 : 0;
      lens[i] = p.len;
      fixed[i] = isH[i] ? p.r : p.c;
      start[i] = isH[i] ? p.c : p.r;
    }

    const grid = new Int8Array(N * N);
    const visited = new Set();
    visited.add(stateKey(start));
    const q = [start];
    const qDepth = [0];
    let head = 0;
    const pool = [];

    while (head < q.length && visited.size < cap) {
      const cur = q[head];
      const d = qDepth[head];
      head++;

      grid.fill(-1);
      for (let i = 0; i < m; i++) {
        const len = lens[i], fix = fixed[i], pos = cur[i];
        if (isH[i]) {
          const base = fix * N + pos;
          for (let k = 0; k < len; k++) grid[base + k] = i;
        } else {
          for (let k = 0; k < len; k++) grid[(pos + k) * N + fix] = i;
        }
      }

      // Collect non-trivial blocked states with hero pulled back left.
      if (d >= 4 && cur[0] <= 2) {
        let blocked = false;
        for (let c = cur[0] + 2; c < N; c++) {
          if (grid[EXIT_ROW * N + c] !== -1) { blocked = true; break; }
        }
        if (blocked) pool.push({ coords: cur, d });
      }

      for (let i = 0; i < m; i++) {
        const pos = cur[i], len = lens[i], fix = fixed[i], horiz = isH[i];
        let minP = pos, maxP = pos;
        if (horiz) {
          const base = fix * N;
          while (minP > 0 && grid[base + minP - 1] === -1) minP--;
          while (maxP + len < N && grid[base + maxP + len] === -1) maxP++;
        } else {
          while (minP > 0 && grid[(minP - 1) * N + fix] === -1) minP--;
          while (maxP + len < N && grid[(maxP + len) * N + fix] === -1) maxP++;
        }
        for (let np = minP; np <= maxP; np++) {
          if (np === pos) continue;
          const next = new Uint8Array(cur);
          next[i] = np;
          const k = stateKey(next);
          if (visited.has(k)) continue;
          visited.add(k);
          q.push(next);
          qDepth.push(d + 1);
          if (visited.size >= cap) break;
        }
        if (visited.size >= cap) break;
      }
    }

    if (!pool.length) return [];
    // Sort deepest first, then shuffle within the top slice for variety.
    pool.sort((a, b) => b.d - a.d);
    const slice = pool.slice(0, Math.min(28, pool.length));
    for (let i = slice.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = slice[i]; slice[i] = slice[j]; slice[j] = tmp;
    }
    return slice.slice(0, 6).map(item =>
      solvedPieces.map((p, i) => ({
        ...p,
        r: p.dir === 'v' ? item.coords[i] : p.r,
        c: p.dir === 'h' ? item.coords[i] : p.c
      }))
    );
  }

  function generatePuzzle(seedStr, tier = 'medium') {
    const cfg = TIERS[tier] || TIERS.medium;
    const rng = mulberry32(hashSeed(String(seedStr) + ':' + tier));
    let bestNear = null;

    for (let attempt = 0; attempt < cfg.maxLayouts; attempt++) {
      const solved = createSolvedLayout(rng, cfg);
      const candidates = mineDeepStates(solved, cfg.revCap, rng);
      for (const board of candidates) {
        const res = solveBFS(board, cfg.bfsCap);
        if (!res.solvable) continue;

        if (res.par >= cfg.minPar && res.par <= cfg.maxPar) {
          return { pieces: board, par: res.par, tier, seed: String(seedStr), states: res.states };
        }
        const dist = res.par < cfg.minPar ? cfg.minPar - res.par : res.par - cfg.maxPar;
        if (res.par >= 4 && (!bestNear || dist < bestNear.dist || (dist === bestNear.dist && res.par > bestNear.par))) {
          bestNear = { pieces: board, par: res.par, tier, seed: String(seedStr), states: res.states, dist };
        }
      }
    }

    if (bestNear) {
      return { pieces: bestNear.pieces, par: bestNear.par, tier, seed: String(seedStr), states: bestNear.states };
    }

    const fb = clonePieces(FALLBACKS[tier] || FALLBACKS.medium);
    const fbRes = solveBFS(fb, 100000);
    return { pieces: fb, par: fbRes.solvable ? fbRes.par : 8, tier, seed: String(seedStr), fallback: true };
  }

  function getTodayKey(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function generateDailyPuzzle(dateKey, slotIndex) {
    const slot = Math.max(0, Math.min(2, slotIndex | 0));
    const tier = slot === 0 ? 'easy' : slot === 1 ? 'medium' : 'hard';
    const puzzle = generatePuzzle(`daily:${dateKey}:${slot}`, tier);
    return { ...puzzle, mode: 'daily', dateKey, slot };
  }

  // Compact URL-safe encoding: 2 base36 chars per piece.
  // code = ((dir==='v'?2:0) + (len===3?1:0)) * 36 + (r * 6 + c)  (0..143)
  function encodeBoard(pieces) {
    let out = '';
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      const kind = (p.dir === 'v' ? 2 : 0) + (p.len === 3 ? 1 : 0);
      const val = kind * 36 + (p.r * N + p.c);
      out += val.toString(36).padStart(2, '0');
    }
    return out;
  }

  function decodeBoard(code) {
    if (typeof code !== 'string' || !/^[0-9a-z]{2,36}$/i.test(code) || code.length % 2 !== 0) {
      return null;
    }
    const s = code.toLowerCase();
    const pieces = [];
    for (let i = 0; i < s.length; i += 2) {
      const val = parseInt(s.slice(i, i + 2), 36);
      if (!Number.isFinite(val) || val < 0 || val >= 144) return null;
      const kind = Math.floor(val / 36);
      const cell = val % 36;
      const p = {
        id: i === 0 ? 'hero' : 'p' + (i / 2),
        r: Math.floor(cell / N),
        c: cell % N,
        len: (kind & 1) ? 3 : 2,
        dir: (kind & 2) ? 'v' : 'h',
        tone: 0
      };
      p.tone = assignTone(p, i / 2);
      pieces.push(p);
    }
    if (!isValidLayout(pieces)) return null;
    const res = solveBFS(pieces, 75000);
    if (!res.solvable) return null;
    return { pieces, par: res.par, code: s, tier: res.par <= 9 ? 'easy' : res.par <= 15 ? 'medium' : 'hard' };
  }

  const api = {
    N,
    EXIT_ROW,
    GOAL_COL,
    TIERS,
    FALLBACKS,
    hashSeed,
    mulberry32,
    clonePieces,
    buildGrid,
    isValidLayout,
    isSolved,
    isExitClear,
    getSlideBounds,
    applyMove,
    solveBFS,
    generatePuzzle,
    generateDailyPuzzle,
    getTodayKey,
    encodeBoard,
    decodeBoard
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SlideWoodEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
