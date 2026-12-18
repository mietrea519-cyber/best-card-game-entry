// ui.js — renders the Emberfall table and runs the turn flow:
// your play phase, lane clashes, the Warden's animated reply, repeat.


const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = newMatch(Number(params.get('seed')) || 20261218);
let busy = false;
let bannerTimer = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, params.get('test') ? 1 : ms));

function showBanner(text, ms = 1150) {
  if (!text) return;
  const el = $('banner');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function cardHtml(card, opts = {}) {
  const suit = SUITS[card.suit];
  const kw = (card.keywords || []).map((k) => `<span class="kw">${k.toUpperCase()}</span>`).join('');
  const atk = opts.atk ?? card.atk;
  const hp = opts.hp ?? card.hp;
  const stats = card.kind === 'spell'
    ? `<div class="stats"><span class="stat atk">${card.damage ? '✹ ' + card.damage : '✦'}</span><span class="stat hp">SPELL</span></div>`
    : `<div class="stats"><span class="stat atk${opts.boosted ? ' boosted' : ''}">⚔ ${atk}</span>` +
      `<span class="stat hp${hp < card.hp ? ' hurt' : ''}">♥ ${hp}</span></div>`;
  return `<span class="cost">${card.cost}</span><span class="suit-glyph">${suit.glyph}</span>` +
    (opts.shield ? '<span class="shield-badge">🛡</span>' : '') +
    `<div class="card-art">${card.art}</div><div class="card-name">${card.name}</div>` +
    `<div class="kw-row">${kw}</div><div class="card-text">${card.text}</div>${stats}`;
}

function render() {
  const { player, enemy } = state;
  $('enemy-life').textContent = Math.max(0, enemy.life);
  $('player-life').textContent = Math.max(0, player.life);
  $('enemy-life').classList.toggle('low', enemy.life <= 7);
  $('player-life').classList.toggle('low', player.life <= 7);
  $('enemy-intent').textContent = wardenIntent(state);
  $('enemy-piles').innerHTML = `deck <b>${enemy.deck.length}</b> · turn <b>${state.turn}</b>`;
  $('player-piles').innerHTML = `deck <b>${player.deck.length}</b><br>hand <b>${player.hand.length}</b>`;
  $('player-note').textContent = state.phase === 'play' ? 'your move — play cards, then END TURN'
    : state.phase === 'over' ? 'the duel is decided'
    : state.phase === 'title' ? 'ready when you are' : 'the Warden acts…';
  $('enemy-hand').innerHTML = enemy.hand.map(() => '<div class="card-back">✦</div>').join('');
  $('energy-pips').innerHTML = Array.from({ length: player.maxEnergy },
    (_, i) => `<span class="pip${i < player.energy ? ' full' : ''}"></span>`).join('');
  $('energy-label').textContent = `${player.energy} / ${player.maxEnergy} energy`;
  $('end-turn').disabled = busy || state.phase !== 'play';
  $('log').innerHTML = state.log.map((l) => `<div>${l}</div>`).join('');

  const selected = state.selected >= 0 ? cardById(player.hand[state.selected]) : null;
  for (const [rowId, side, isPlayer] of [['enemy-row', enemy, false], ['player-row', player, true]]) {
    const row = $(rowId);
    row.innerHTML = '';
    for (let lane = 0; lane < LANES; lane++) {
      const slot = document.createElement('div');
      slot.className = 'lane-slot';
      slot.innerHTML = `<span class="lane-num">LANE ${lane + 1}</span>`;
      const c = side.board[lane];
      if (c) {
        const el = document.createElement('div');
        const atk = effectiveAtk(side, c);
        el.className = `card creature-card suit-${c.suit}` +
          (c.justPlayed ? ' summon-pop' : '') + (!c.ready ? ' dazed' : '') +
          (resonanceSuits(side).includes(c.suit) ? ' resonant' : '') +
          (isPlayer && c.ready && state.phase === 'play' ? ' ready-glow' : '');
        el.dataset.lane = lane; el.dataset.side = isPlayer ? 'player' : 'enemy';
        el.innerHTML = cardHtml(cardById(c.cardId), { atk, hp: c.hp, shield: c.shield, boosted: atk > c.atk });
        slot.appendChild(el);
      }
      if (state.phase === 'play' && !busy && selected) {
        if (isPlayer && selected.kind === 'creature' && !c) slot.classList.add('targetable');
        if (selected.kind === 'spell' && selected.target !== 'none' && c) slot.classList.add('spell-target');
      }
      slot.addEventListener('click', () => onLaneClick(isPlayer, lane));
      row.appendChild(slot);
    }
  }

  const hand = $('hand');
  hand.innerHTML = '';
  player.hand.forEach((id, i) => {
    const card = cardById(id);
    const el = document.createElement('div');
    const tilt = (i - (player.hand.length - 1) / 2) * 3.2;
    el.className = `card hand-card suit-${card.suit}` +
      (i === state.selected ? ' selected' : '') +
      (card.cost > player.energy || state.phase !== 'play' ? ' unplayable' : '');
    el.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(tilt) * 1.6}px)`;
    el.style.animationDelay = `${i * 70}ms`;
    el.innerHTML = cardHtml(card);
    el.title = `${card.name} — ${card.text} (key ${i + 1})`;
    el.addEventListener('click', () => selectCard(i));
    hand.appendChild(el);
  });
  flushFx();
}

function flushFx() {
  const layer = $('fx-layer');
  for (const fx of state.fx.splice(0)) {
    const el = document.createElement('div');
    el.className = 'float-num' + (fx.kind === 'shield' ? ' shield' : '');
    el.textContent = fx.text;
    const laneX = [38, 50, 62][fx.lane] ?? 50;
    el.style.left = `calc(${laneX}% - 24px)`;
    el.style.top = fx.lane < 0 ? (fx.side === 'enemy' ? '4%' : '80%')
      : (fx.side === 'enemy' ? '17%' : '52%');
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1100);
    const target = document.querySelector(
      `.creature-card[data-side="${fx.side}"][data-lane="${fx.lane}"]`);
    if (target) target.classList.add('shake');
  }
}

function selectCard(i) {
  if (busy || state.phase !== 'play') return;
  const card = cardById(state.player.hand[i]);
  if (!card || card.cost > state.player.energy) { showBanner('NOT ENOUGH ENERGY', 700); return; }
  if (card.kind === 'spell' && (card.target === 'none' || card.target === 'all-enemy')) {
    castSpell(state, state.player, state.enemy, i, null);
    state.selected = -1;
    showBanner(state.banner); state.banner = '';
    afterAction();
    return;
  }
  state.selected = state.selected === i ? -1 : i;
  render();
}

function onLaneClick(isPlayerLane, lane) {
  if (busy || state.phase !== 'play' || state.selected < 0) return;
  const i = state.selected;
  const card = cardById(state.player.hand[i]);
  if (!card) return;
  let ok = false;
  if (card.kind === 'creature' && isPlayerLane) ok = summon(state, state.player, i, lane);
  if (card.kind === 'spell' && card.target !== 'none') {
    ok = castSpell(state, state.player, state.enemy, i,
      { side: isPlayerLane ? 'self' : 'foe', lane });
  }
  if (ok) {
    state.selected = -1;
    if (state.banner) { showBanner(state.banner); state.banner = ''; }
    afterAction();
  }
}

function afterAction() {
  render();
  if (state.winner) endMatch();
}

async function clashPhase(attacker, defender, lungeClass) {
  for (let lane = 0; lane < LANES; lane++) {
    const c = attacker.board[lane];
    if (!c || !c.ready || state.winner) continue;
    const el = document.querySelector(
      `.creature-card[data-side="${attacker === state.player ? 'player' : 'enemy'}"][data-lane="${lane}"]`);
    if (el) el.classList.add(lungeClass);
    await sleep(300);
    attackLane(state, attacker, defender, lane);
    render();
    await sleep(430);
  }
}

async function endTurn() {
  if (busy || state.phase !== 'play') return;
  busy = true; state.selected = -1; state.phase = 'clash';
  clearJustPlayed(state.player);
  showBanner('YOUR LANES STRIKE!', 800);
  render();
  await sleep(420);
  await clashPhase(state.player, state.enemy, 'lunge-up');
  if (state.winner) return endMatch();

  state.phase = 'enemy';
  startTurn(state, state.enemy);
  clearJustPlayed(state.enemy);
  showBanner("THE WARDEN'S TURN", 800);
  render();
  await sleep(650);
  for (let guard = 0; guard < 8; guard++) {
    const action = nextWardenAction(state);
    if (!action || state.winner) break;
    if (action.type === 'summon') summon(state, state.enemy, action.handIndex, action.lane);
    else castSpell(state, state.enemy, state.player, action.handIndex, action.target);
    if (state.banner) { showBanner(state.banner, 850); state.banner = ''; }
    render();
    await sleep(720);
  }
  if (state.winner) return endMatch();
  showBanner('WARDEN LANES STRIKE!', 800);
  await sleep(420);
  await clashPhase(state.enemy, state.player, 'lunge-down');
  if (state.winner) return endMatch();

  state.turn += 1;
  startTurn(state, state.player);
  clearJustPlayed(state.player);
  state.phase = 'play';
  busy = false;
  showBanner(`TURN ${state.turn} — YOUR MOVE`, 850);
  render();
}

function endMatch() {
  busy = false;
  state.phase = 'over';
  render();
  const won = state.winner === 'player';
  const title = $('overlay-title');
  title.textContent = won ? 'VICTORY!' : state.winner === 'draw' ? 'MUTUAL RUIN' : 'DEFEAT';
  title.classList.toggle('defeat', !won);
  $('overlay-text').innerHTML = won
    ? 'The Warden\'s last lantern gutters out. The lanes are yours, duelist.'
    : 'The Warden bows over the fallen lanes. Shuffle up and duel again.';
  $('overlay-text').innerHTML += `<div class="score-line">Final life — You ${Math.max(0, state.player.life)} · ` +
    `Warden ${Math.max(0, state.enemy.life)} &nbsp;|&nbsp; Turns ${state.turn} · Cards played ${state.player.played} · ` +
    `Damage dealt ${state.player.damageDealt}</div>`;
  document.querySelector('.how-row').style.display = 'none';
  $('overlay-button').textContent = '↻  DUEL AGAIN';
  $('overlay').classList.remove('hidden');
  if (won) showBanner('★ VICTORY ★', 1600);
}

function startMatch() {
  state = newMatch((Date.now() % 2147483647) || 7);
  state.phase = 'play';
  busy = false;
  startTurn(state, state.player);
  state.enemy.maxEnergy = 2;
  document.querySelector('.how-row').style.display = '';
  log(state, 'The duel begins. Summon into a lane!');
  $('overlay').classList.add('hidden');
  showBanner('TURN 1 — YOUR MOVE', 900);
  render();
}

// Deterministic staged states for screenshots (?shot=title|match|win|loss):
// real engine states, arranged so every element reads at thumbnail size.
function stageShot(kind) {
  document.body.classList.add('shot');
  state = newMatch(20261218);
  const P = state.player, E = state.enemy;
  const put = (side, id, lane, hp, ready = true) => {
    side.hand = [id]; side.energy = 9;
    summon(state, side, 0, lane);
    const c = side.board[lane];
    if (hp) c.hp = hp;
    c.ready = ready; c.justPlayed = false;
  };
  put(E, 'pyre-knight', 0); put(E, 'reef-serpent', 1, 2); put(E, 'venom-lynx', 2);
  put(P, 'ash-hound', 0); put(P, 'cinder-imp', 1); put(P, 'thorn-golem', 2, 4);
  P.hand = ['magma-brute', 'ember-blast', 'tide-sprite', 'starfall', 'briar-scout'];
  E.hand = ['surge', 'snare', 'star-squire', 'nova-herald'];
  P.energy = 5; P.maxEnergy = 6; E.energy = 2; E.maxEnergy = 6;
  state.turn = 5;
  state.log = ['Cinder Imp clashes with Reef Serpent — element advantage!',
    'RESONANCE: your Ember pair gains +1 ATK.', 'The Warden summons Venom Lynx to lane 3.'];
  if (kind === 'title') { state.phase = 'title'; P.life = 24; E.life = 24; state.turn = 1; state.log = []; P.energy = 3; P.maxEnergy = 3; }
  if (kind === 'match') {
    state.phase = 'play'; P.life = 17; E.life = 13;
    state.selected = 1;
    $('overlay').classList.add('hidden');
    state.fx.push({ lane: 1, side: 'enemy', text: '-5', kind: 'damage' });
    showBanner('RESONANCE +1 ATK!', 60000);
    $('banner').style.opacity = '1';
  }
  if (kind === 'win' || kind === 'loss') {
    P.life = kind === 'win' ? 11 : 0;
    E.life = kind === 'win' ? 0 : 9;
    state.winner = kind === 'win' ? 'player' : 'enemy';
    P.played = 14; P.damageDealt = 24;
    endMatch();
    return;
  }
  render();
}

$('end-turn').addEventListener('click', endTurn);
$('overlay-button').addEventListener('click', startMatch);
$('enemy-hero').addEventListener('click', () => {
  if (busy || state.phase !== 'play' || state.selected < 0) return;
  const card = cardById(state.player.hand[state.selected]);
  if (card?.kind === 'spell' && card.target === 'any') {
    castSpell(state, state.player, state.enemy, state.selected, { hero: 'foe' });
    state.selected = -1; showBanner(state.banner); state.banner = '';
    afterAction();
  }
});
document.addEventListener('keydown', (e) => {
  if (!$('overlay').classList.contains('hidden')) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startMatch(); }
    return;
  }
  if (e.key >= '1' && e.key <= '7') selectCard(Number(e.key) - 1);
  else if ('qwe'.includes(e.key.toLowerCase())) onLaneClick(true, 'qwe'.indexOf(e.key.toLowerCase()));
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endTurn(); }
  else if (e.key === 'Escape') { state.selected = -1; render(); }
});

// Headless self-test (?test=1): plays greedy turns through the real UI flow
// and reports the outcome in the title for automated checks.
async function selfTest() {
  startMatch();
  for (let round = 0; round < 40 && !state.winner; round++) {
    for (let guard = 0; guard < 8; guard++) {
      const i = state.player.hand.findIndex((id) => cardById(id).cost <= state.player.energy);
      if (i < 0) break;
      const card = cardById(state.player.hand[i]);
      if (card.kind === 'creature') {
        const lane = [0, 1, 2].find((l) => !state.player.board[l]);
        if (lane === undefined) break;
        if (!summon(state, state.player, i, lane)) break;
      } else if (!castSpell(state, state.player, state.enemy, i,
        card.target === 'any' ? { hero: 'foe' } : card.target === 'creature' ? { side: 'foe', lane: 0 } : null)) break;
      if (state.winner) break;
    }
    render();
    if (!state.winner) await endTurn();
  }
  document.title = `TESTDONE winner=${state.winner} turn=${state.turn} ` +
    `playerLife=${state.player.life} enemyLife=${state.enemy.life}`;
}

if (shot) stageShot(shot);
else if (params.get('test')) selfTest();
else { stageShot('title'); }
