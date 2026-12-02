// Letterbloom: swipe words out of a 5x5 letter bed and every word you plant
// grows a flower in the garden below. Nature words bloom golden, rare letters
// grow orchids, and a word that starts where the last one ended keeps the
// pollination chain alive for double petals. Fill the bed with 12 flowers to
// complete a season, or race the 90-second challenge for 120 petals.

import { WORD_SET, NATURE_SET, PREFIX_SET } from './wordlist.js';
import { makeRng, rngInt, rngWeighted } from './random.js';
import { Garden, SEASONS } from './garden.js';
import { popSound, unpopSound, bloomSound, thudSound, winSound, beeSound, setSound } from './audio.js';

const $ = (id) => document.getElementById(id);
const SIZE = 5, GOAL_FLOWERS = 12, CHALLENGE_SECS = 90, CHALLENGE_GOAL = 120;

// Letter values reward the rare tiles, Scrabble-style.
const VALUES = { a:1,b:3,c:3,d:2,e:1,f:4,g:2,h:4,i:1,j:8,k:5,l:1,m:3,n:1,o:1,p:3,q:10,r:1,s:1,t:1,u:1,v:4,w:4,x:8,y:4,z:10 };
const RARE = new Set(['j','q','x','z','k','v']);
// A gardener's letter bag: common letters often, vowels guaranteed by weight.
const BAG = [['e',12],['a',9],['i',9],['o',8],['n',7],['r',7],['t',7],['l',6],['s',6],['u',5],
  ['d',4],['g',4],['b',3],['c',3],['m',3],['p',3],['f',3],['h',3],['v',2],['w',2],['y',2],
  ['k',2],['j',1],['x',1],['q',1],['z',1]];

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Math.random() * 1e9) | 0;
const shot = params.get('shot');
const rng = makeRng(seed);

const state = {
  grid: [], sel: [], typed: '', dragging: false,
  petals: 0, streak: 0, lastWord: '', flowers: 0, season: 0,
  found: [], natureFound: new Set(), hints: 3, shuffles: 2,
  mode: 'zen', timeLeft: 0, timerId: null, over: false, sound: true,
  bestWord: '', bestScore: 0, chains: 0, goldens: 0,
};

const garden = new Garden($('scene'), rng);

function drawLetter() { return rngWeighted(rng, BAG); }

function newGrid() {
  state.grid = Array.from({ length: SIZE * SIZE }, drawLetter);
  // Guarantee a playable bed: at least six vowels, re-rolled in place.
  let vowels = state.grid.filter((c) => 'aeiou'.includes(c)).length;
  for (let i = 0; vowels < 6 && i < 25; i++) {
    if (!'aeiou'.includes(state.grid[i])) { state.grid[i] = 'aeiou'[rngInt(rng, 0, 4)]; vowels++; }
  }
  renderGrid();
}

function renderGrid() {
  const g = $('grid');
  g.innerHTML = '';
  state.grid.forEach((ch, i) => {
    const t = document.createElement('div');
    t.className = 'tile';
    t.dataset.i = i;
    t.innerHTML = ch.toUpperCase() + '<span class="pts">' + VALUES[ch] + '</span>';
    g.appendChild(t);
  });
  drawPath();
}

function tileEl(i) { return $('grid').children[i]; }

function wordOf(path) { return path.map((i) => state.grid[i]).join(''); }

function comboMult() { return Math.min(4, 1 + Math.floor(state.streak / 3)); }

function scoreWord(word) {
  let base = 0;
  for (const ch of word) base += VALUES[ch];
  let pts = base * (word.length - 2); // longer words bloom bigger
  const golden = NATURE_SET.has(word);
  if (golden) pts = Math.round(pts * 1.5);
  const chain = state.lastWord && word[0] === state.lastWord[state.lastWord.length - 1];
  if (chain) pts *= 2;
  return { pts: pts * comboMult(), golden, chain: !!chain, orchid: [...word].some((c) => RARE.has(c)) };
}

function refreshRibbon() {
  const word = state.typed || wordOf(state.sel);
  const ribbon = $('ribbon'), wEl = $('ribbon-word'), pEl = $('ribbon-points');
  ribbon.className = '';
  if (!word) {
    wEl.textContent = 'Swipe or type a word…';
    pEl.textContent = '';
    return;
  }
  wEl.textContent = word.toUpperCase();
  if (word.length >= 3 && WORD_SET.has(word)) {
    const s = scoreWord(word);
    ribbon.className = 'valid';
    pEl.textContent = '+' + s.pts + ' petals' + (s.golden ? ' ✿ golden!' : '') + (s.chain ? ' 🔗 chain ×2' : '');
  } else {
    ribbon.className = word.length >= 3 ? 'invalid' : '';
    pEl.textContent = word.length < 3 ? '3+ letters' : 'not in the dictionary';
  }
}

function drawPath() {
  const svg = $('path-svg');
  const tray = $('tray').getBoundingClientRect();
  svg.setAttribute('viewBox', '0 0 ' + tray.width + ' ' + tray.height);
  let pts = '';
  for (const i of state.sel) {
    const r = tileEl(i).getBoundingClientRect();
    pts += (r.left - tray.left + r.width / 2) + ',' + (r.top - tray.top + r.height / 2) + ' ';
  }
  svg.innerHTML = state.sel.length > 1
    ? '<polyline points="' + pts + '" fill="none" stroke="#e85d8a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>'
    : '';
  for (let i = 0; i < 25; i++) tileEl(i).classList.toggle('sel', state.sel.includes(i));
}

function setSel(path) {
  state.sel = path;
  state.typed = '';
  drawPath();
  refreshRibbon();
}

function clearSel() { setSel([]); state.typed = ''; refreshRibbon(); }

// Swipe input: press a tile and drag through neighbours (diagonals count);
// dragging back over the previous tile un-picks it, like tracing a vine.
function neighbors(i) {
  const x = i % SIZE, y = (i / SIZE) | 0, out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE) out.push(ny * SIZE + nx);
  }
  return out;
}

function tileAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const t = el && el.closest ? el.closest('.tile') : null;
  return t ? Number(t.dataset.i) : -1;
}

function onDown(e) {
  if (state.over) return;
  const i = tileAt(e.clientX, e.clientY);
  if (i < 0) return;
  state.dragging = true;
  setSel([i]);
  popSound(0);
}

function onMove(e) {
  if (!state.dragging) return;
  const i = tileAt(e.clientX, e.clientY);
  if (i < 0) return;
  const sel = state.sel;
  if (sel.length > 1 && i === sel[sel.length - 2]) { sel.pop(); unpopSound(); }
  else if (!sel.includes(i) && neighbors(sel[sel.length - 1]).includes(i)) {
    sel.push(i); popSound(sel.length - 1);
  } else return;
  state.typed = '';
  drawPath(); refreshRibbon();
}

function onUp() {
  if (!state.dragging) return;
  state.dragging = false;
  if (state.sel.length >= 3) plantWord();
  else if (state.sel.length) clearSel();
}

// Typing: letters build a word and the grid lights the first path that spells
// it; Enter plants, Backspace trims, Esc clears.
function findPath(word) {
  const used = new Array(25).fill(false);
  const path = [];
  function dfs(i, k) {
    if (state.grid[i] !== word[k]) return false;
    used[i] = true; path.push(i);
    if (k === word.length - 1) return true;
    for (const n of neighbors(i)) if (!used[n] && dfs(n, k + 1)) return true;
    used[i] = false; path.pop();
    return false;
  }
  for (let i = 0; i < 25; i++) { path.length = 0; used.fill(false); if (dfs(i, 0)) return path.slice(); }
  return null;
}

function onKey(e) {
  if (state.over || $('overlay').classList.contains('open')) return;
  if (e.key === 'Enter') { plantWord(); return; }
  if (e.key === 'Escape') { clearSel(); return; }
  if (e.key === 'Backspace') {
    state.typed = state.typed.slice(0, -1);
    const p = state.typed ? findPath(state.typed) : [];
    state.sel = p || [];
    drawPath(); refreshRibbon();
    return;
  }
  if (/^[a-zA-Z]$/.test(e.key)) {
    const next = state.typed + e.key.toLowerCase();
    const p = findPath(next);
    if (p) { state.typed = next; state.sel = p; popSound(next.length - 1); }
    else { state.typed = next; state.sel = []; }
    drawPath(); refreshRibbon();
  }
}

function toast(msg) { $('toast').textContent = msg; }

function comboBanner(text, ms = 1400) {
  const b = $('combo-banner');
  b.textContent = text;
  b.classList.add('show');
  setTimeout(() => b.classList.remove('show'), ms);
}

function scorePop(x, y, text) {
  const el = document.createElement('div');
  el.className = 'score-pop';
  el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function refreshStats() {
  $('stat-petals').textContent = state.petals;
  $('stat-combo').textContent = '×' + comboMult();
  $('stat-goal').textContent = state.flowers + '/' + GOAL_FLOWERS + ' ✿';
  $('stat-season').textContent = SEASONS[state.season].name;
  $('hint-count').textContent = state.hints;
  $('shuffle-count').textContent = state.shuffles;
  $('chain-text').innerHTML = state.lastWord
    ? 'Next word starts with <b>' + state.lastWord[state.lastWord.length - 1].toUpperCase() + '</b> for double petals!'
    : 'Find a word to start the chain.';
}

function plantWord() {
  const word = state.typed || wordOf(state.sel);
  if (state.over || !word) return;
  if (word.length < 3 || !WORD_SET.has(word)) {
    thudSound();
    $('tray').classList.remove('shake'); void $('tray').offsetWidth;
    $('tray').classList.add('shake');
    toast(word.length < 3 ? 'Words need 3+ letters.' : '"' + word.toUpperCase() + '" is not in the dictionary.');
    state.streak = 0;
    refreshStats();
    return;
  }
  const s = scoreWord(word);
  state.petals += s.pts;
  state.streak++;
  if (s.chain) state.chains++;
  if (s.golden) { state.goldens++; state.natureFound.add(word); }
  if (s.pts > state.bestScore) { state.bestScore = s.pts; state.bestWord = word; }
  state.lastWord = word;
  state.found.unshift({ word, pts: s.pts, golden: s.golden });

  const kind = s.golden ? 'golden' : s.orchid ? 'orchid' : 'normal';
  const size = Math.min(1, 0.3 + (word.length - 3) * 0.14);
  garden.plant(kind, size, performance.now());
  state.flowers++;
  bloomSound(s.golden, s.chain);
  if (comboMult() >= 2 && state.streak % 3 === 0) { comboBanner('Combo ×' + comboMult() + '!'); garden.beeFly(performance.now()); }

  const tray = $('tray').getBoundingClientRect();
  scorePop(tray.left + tray.width / 2 - 30, tray.top - 8, '+' + s.pts);
  toast(s.golden ? '✿ Golden bloom! "' + word.toUpperCase() + '" is a nature word.'
    : s.chain ? '🔗 Chain kept! "' + word.toUpperCase() + '" doubles the petals.'
    : '"' + word.toUpperCase() + '" blooms!');

  // The picked tiles pop and the bed refills with fresh letters.
  for (const i of state.sel) tileEl(i).classList.add('pop');
  const picked = state.sel.slice();
  setTimeout(() => { for (const i of picked) state.grid[i] = drawLetter(); renderGrid(); }, 240);
  clearSel();
  renderFound();
  refreshStats();

  if (state.mode === 'zen' && state.flowers >= GOAL_FLOWERS) endGame(true);
  if (state.mode === 'challenge' && state.petals >= CHALLENGE_GOAL) endGame(true);
}

function renderFound() {
  $('found-list').innerHTML = state.found.map((f) =>
    '<span class="chip' + (f.golden ? ' golden' : '') + '">' + f.word.toUpperCase() + '<small>+' + f.pts + '</small></span>').join('');
}

// The bee hint searches the bed for a findable word, preferring one that keeps
// the chain alive, and glows its path for a few seconds.
function findHintWord() {
  const used = new Array(25).fill(false);
  const path = [];
  let best = null;
  const wantStart = state.lastWord ? state.lastWord[state.lastWord.length - 1] : null;
  function dfs(i, word) {
    if (best && best.word.length >= 6 && (!wantStart || best.word[0] === wantStart)) return;
    used[i] = true; path.push(i);
    const w = word + state.grid[i];
    if (w.length >= 3 && WORD_SET.has(w)) {
      const cand = { word: w, path: path.slice() };
      if (!best || cand.word.length > best.word.length ||
          (wantStart && cand.word[0] === wantStart && best.word[0] !== wantStart)) best = cand;
    }
    if (w.length < 7 && PREFIX_SET.has(w)) for (const n of neighbors(i)) if (!used[n]) dfs(n, w);
    used[i] = false; path.pop();
  }
  for (let i = 0; i < 25; i++) dfs(i, '');
  return best;
}

function useHint() {
  if (state.over || state.hints <= 0) return;
  const hint = findHintWord();
  if (!hint) { toast('The bee found nothing — try a shuffle!'); return; }
  state.hints--;
  beeSound();
  garden.beeFly(performance.now());
  setSel(hint.path);
  for (const i of hint.path) tileEl(i).classList.add('hint-glow');
  toast('🐝 The bee smells "' + hint.word.toUpperCase() + '"…');
  setTimeout(() => { for (const i of hint.path) tileEl(i).classList.remove('hint-glow'); }, 3200);
  refreshStats();
}

function useShuffle() {
  if (state.over || state.shuffles <= 0) return;
  state.shuffles--;
  clearSel();
  newGrid();
  toast('Fresh soil, fresh letters.');
  refreshStats();
}

function startGame(mode) {
  state.mode = mode;
  state.petals = 0; state.streak = 0; state.lastWord = ''; state.flowers = 0;
  state.found = []; state.hints = 3; state.shuffles = 2; state.over = false;
  state.bestWord = ''; state.bestScore = 0; state.chains = 0; state.goldens = 0;
  garden.setSeason(state.season);
  newGrid();
  clearSel();
  renderFound();
  refreshStats();
  $('btn-zen').classList.toggle('active', mode === 'zen');
  $('btn-challenge').classList.toggle('active', mode === 'challenge');
  clearInterval(state.timerId);
  if (mode === 'challenge') {
    state.timeLeft = CHALLENGE_SECS;
    $('timer-bar').style.width = '100%';
    state.timerId = setInterval(() => {
      state.timeLeft -= 0.2;
      $('timer-bar').style.width = Math.max(0, state.timeLeft / CHALLENGE_SECS * 100) + '%';
      if (state.timeLeft <= 0) endGame(state.petals >= CHALLENGE_GOAL);
    }, 200);
    toast('90 seconds — reach ' + CHALLENGE_GOAL + ' petals!');
  } else {
    $('timer-bar').style.width = '100%';
    toast('Zen garden: bloom ' + GOAL_FLOWERS + ' flowers, no clock.');
  }
}

function endGame(won) {
  if (state.over) return;
  state.over = true;
  clearInterval(state.timerId);
  toast(won ? '✿ Full bloom! Every flower in the bed is open.' : 'The season turns — plant again?');
  if (won) winSound();
  const seasonName = SEASONS[state.season].name;
  const nextSeason = SEASONS[(state.season + 1) % 4].name;
  openOverlay(
    '<div class="panel"><h1><span class="fl">✿</span> ' + (won ? 'Garden in full bloom!' : 'The season turns…') + '</h1>' +
    '<div class="tagline">' + (won
      ? (state.mode === 'zen' ? 'All ' + GOAL_FLOWERS + ' flowers bloomed in ' + seasonName + '. The bees approve.'
        : 'You reached ' + CHALLENGE_GOAL + ' petals with time to spare!')
      : 'Time ran out at ' + state.petals + ' of ' + CHALLENGE_GOAL + ' petals. The garden believes in you.') + '</div>' +
    '<div class="stat-row">' +
    statBox(state.petals, 'Petals') + statBox(state.found.length, 'Words bloomed') +
    statBox(state.goldens, 'Golden blooms') + statBox(state.chains, 'Chains kept') +
    statBox(state.bestWord ? state.bestWord.toUpperCase() + ' +' + state.bestScore : '—', 'Best word') +
    '</div>' +
    '<button class="big-btn" id="ov-next">' + (state.mode === 'zen' ? 'Plant ' + nextSeason + ' →' : 'Try again') + '</button>' +
    '<button class="big-btn alt" id="ov-herb">Open the herbarium</button></div>');
  $('ov-next').onclick = () => {
    if (state.mode === 'zen') state.season = (state.season + 1) % 4;
    closeOverlay(); startGame(state.mode);
  };
  $('ov-herb').onclick = openHerbarium;
}

function statBox(v, k) { return '<div class="stat-box"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>'; }

function openOverlay(html) {
  const o = $('overlay');
  o.innerHTML = html;
  o.classList.add('open');
}
function closeOverlay() { $('overlay').classList.remove('open'); $('overlay').innerHTML = ''; }

function openHowto() {
  openOverlay(
    '<div class="panel"><h1><span class="fl">✿</span> Letterbloom</h1>' +
    '<div class="tagline">A word garden: every word you find plants a flower.</div>' +
    '<div class="howto-grid">' +
    howto('🖱️', 'Swipe or type', 'Drag through neighbouring letters (diagonals count), or just type a word and press Enter. Release or hit <b>Plant word</b> to bloom it.') +
    howto('🌸', 'Words become flowers', 'Each word plants a flower in the bed below. Longer words and rare letters (J, Q, X, Z…) earn more petals and grow bigger blooms.') +
    howto('⛓️', 'The pollination chain', 'A word that <b>starts with the last letter</b> of your previous word keeps the chain alive and earns <b>double petals</b>. Three words in a row raise your combo multiplier.') +
    howto('🌼', 'Golden nature words', 'Words from nature — <b>rain, leaf, bloom, fern, acorn…</b> — bloom golden and pay half again. Collect them all in the herbarium.') +
    howto('🐝', 'Bee hints & shuffles', 'Stuck? The bee glows a findable word (3 per garden). Shuffle re-deals the bed (2 per garden).') +
    howto('🏆', 'Two ways to play', '<b>Zen garden:</b> no clock, bloom 12 flowers to complete the season. <b>90s challenge:</b> reach 120 petals before the timer bar empties.') +
    '</div>' +
    '<button class="big-btn" id="ov-play">Start planting ✿</button></div>');
  $('ov-play').onclick = closeOverlay;
}

function howto(ico, title, body) {
  return '<div class="howto-item"><span class="ico">' + ico + '</span><b>' + title + '.</b> ' + body + '</div>';
}

function openHerbarium() {
  const total = NATURE_SET.size, got = state.natureFound.size;
  const sample = [...NATURE_SET].slice(0, 12);
  const cards = sample.map((w) => {
    const has = state.natureFound.has(w);
    return '<div class="herb-card' + (has ? '' : ' locked') + '"><span class="herb-count">' + (has ? '✿' : '?') + '</span>' +
      '<div class="herb-name">' + (has ? w : '· · ·') + '</div>' +
      '<div class="herb-how">' + (has ? 'Bloomed golden in your garden.' : 'Not yet found — it hides in the letter bed.') + '</div></div>';
  }).join('');
  openOverlay(
    '<div class="panel"><h1><span class="fl">✿</span> Herbarium</h1>' +
    '<div class="tagline">Golden nature words collected: ' + got + ' of ' + total + '. Find one in the bed and it blooms gold.</div>' +
    '<div class="herb-grid">' + cards + '</div>' +
    '<button class="big-btn" id="ov-back">Back to the garden</button></div>');
  $('ov-back').onclick = closeOverlay;
}

// Screenshot states (?shot=cover|howto|play|end&seed=7) stage the garden the
// way a good round looks mid-play, so the cover shows the game at its best.
function demoPlant(kind, size, word, pts) {
  garden.plant(kind, size, performance.now() - 3000);
  state.flowers++;
  state.petals += pts;
  if (word) state.found.unshift({ word, pts, golden: kind === 'golden' });
  if (kind === 'golden') { state.goldens++; if (word) state.natureFound.add(word); }
}

function stageWord(word, cells) {
  cells.forEach((c, k) => { state.grid[c] = word[k]; });
  renderGrid();
  setSel(cells);
}

function setupShot() {
  startGame('zen');
  if (shot === 'howto') {
    demoPlant('normal', 0.6, 'petal', 22); demoPlant('golden', 0.8, 'rain', 18);
    demoPlant('normal', 0.5, 'sun', 9); demoPlant('orchid', 0.9, 'jazz', 40);
    demoPlant('normal', 0.7, 'fern', 16);
    openHowto();
  } else if (shot === 'end') {
    const words = [['bloom', 'golden', 34], ['petal', 'normal', 22], ['rain', 'golden', 18], ['garden', 'normal', 30],
      ['jazz', 'orchid', 44], ['leaf', 'golden', 20], ['sunny', 'normal', 15], ['fern', 'golden', 16],
      ['tulip', 'normal', 24], ['acorn', 'golden', 21], ['quiz', 'orchid', 38], ['spring', 'normal', 27]];
    for (const [w, k, p] of words) demoPlant(k, 0.45 + w.length * 0.07, w, p);
    state.bestWord = 'jazz'; state.bestScore = 44; state.chains = 5;
    renderFound(); refreshStats();
    endGame(true);
  } else { // cover + play: a garden mid-bloom, one word glowing on the bed
    demoPlant('golden', 0.85, 'rain', 18); demoPlant('normal', 0.6, 'petal', 22);
    demoPlant('orchid', 0.95, 'jazz', 44); demoPlant('normal', 0.5, 'sun', 9);
    demoPlant('golden', 0.7, 'leaf', 20); demoPlant('normal', 0.65, 'tulip', 24);
    demoPlant('normal', 0.55, 'bulb', 14); demoPlant('golden', 0.8, 'fern', 16);
    if (shot === 'cover') demoPlant('normal', 0.75, 'acorn', 21);
    state.streak = 6; state.chains = 3;
    state.bestWord = 'jazz'; state.bestScore = 44;
    state.lastWord = 'bulb';
    renderFound(); refreshStats();
    stageWord('bloom', [0, 1, 2, 3, 4]);
    toast('🔗 Chain kept! "BLOOM" doubles the petals.');
    setTimeout(() => comboBanner('Combo ×3!', 2600), 1100);
    garden.beeFly(performance.now() - 900);
  }
  refreshStats();
}

function wire() {
  const tray = $('tray');
  tray.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('keydown', onKey);
  $('btn-plant').onclick = plantWord;
  $('btn-clear').onclick = clearSel;
  $('btn-hint').onclick = useHint;
  $('btn-shuffle').onclick = useShuffle;
  $('btn-howto').onclick = openHowto;
  $('btn-herbarium').onclick = openHerbarium;
  $('btn-zen').onclick = () => startGame('zen');
  $('btn-challenge').onclick = () => startGame('challenge');
  $('btn-sound').onclick = () => {
    state.sound = !state.sound;
    setSound(state.sound);
    $('btn-sound').textContent = 'Sound: ' + (state.sound ? 'on' : 'off');
  };
  $('overlay').addEventListener('pointerdown', (e) => { if (e.target === $('overlay')) closeOverlay(); });
}

let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  garden.draw(now, dt);
  requestAnimationFrame(loop);
}

wire();
if (shot) setupShot();
else { startGame('zen'); openHowto(); }
requestAnimationFrame(loop);
