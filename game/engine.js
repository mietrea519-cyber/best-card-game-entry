// engine.js — Emberfall Duels rules: lanes, energy, combat, resonance.
// Pure state transitions; ui.js renders, ai.js decides for the Warden.


const LANES = 3;
const START_LIFE = 24;
const MAX_ENERGY = 8;

let uid = 1;
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function newMatch(seed = Date.now() % 2147483647) {
  const rng = makeRng(seed);
  const side = (name) => ({
    name, life: START_LIFE, energy: 0, maxEnergy: 2,
    deck: buildDeck(rng), hand: [], board: [null, null, null],
    fatigue: 0, played: 0, damageDealt: 0,
  });
  const state = {
    rng, turn: 1, phase: 'title', winner: null, selected: -1,
    player: side('You'), enemy: side('The Warden'),
    log: [], banner: '', fx: [],
  };
  for (let i = 0; i < 4; i++) { drawCard(state, state.player); drawCard(state, state.enemy); }
  return state;
}

function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 5);
}

function drawCard(state, side) {
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    log(state, `${side.name} is out of cards — fatigue ${side.fatigue}!`);
    checkWinner(state);
    return null;
  }
  const id = side.deck.pop();
  if (side.hand.length < 7) side.hand.push(id);
  return id;
}

function startTurn(state, side) {
  side.maxEnergy = Math.min(MAX_ENERGY, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  for (const c of side.board) if (c) c.ready = true;
  drawCard(state, side);
}

// Resonance: two or more creatures sharing a suit each gain +1 attack.
function resonanceSuits(side) {
  const counts = {};
  for (const c of side.board) if (c) counts[c.suit] = (counts[c.suit] || 0) + 1;
  return Object.keys(counts).filter((s) => counts[s] >= 2);
}
function effectiveAtk(side, creature) {
  return creature.atk + (resonanceSuits(side).includes(creature.suit) ? 1 : 0);
}

function canPlay(state, side, handIndex) {
  const card = cardById(side.hand[handIndex]);
  return card && card.cost <= side.energy && state.phase !== 'over';
}

function summon(state, side, handIndex, lane) {
  const card = cardById(side.hand[handIndex]);
  if (!card || card.kind !== 'creature' || side.board[lane] || card.cost > side.energy) return false;
  side.hand.splice(handIndex, 1);
  side.energy -= card.cost;
  side.played += 1;
  const creature = {
    uid: uid++, cardId: card.id, name: card.name, suit: card.suit, art: card.art,
    atk: card.atk, hp: card.hp, maxHp: card.hp, keywords: [...card.keywords],
    shield: card.keywords.includes('shield'),
    ready: card.keywords.includes('swift'), justPlayed: true,
  };
  side.board[lane] = creature;
  log(state, `${side.name} summons ${card.name} to lane ${lane + 1}.`);
  for (const kw of card.keywords) {
    if (kw.startsWith('mend ')) heal(state, side, Number(kw.slice(5)));
    if (kw.startsWith('draw ')) for (let i = 0; i < Number(kw.slice(5)); i++) drawCard(state, side);
  }
  const res = resonanceSuits(side);
  if (res.length) state.banner = `RESONANCE! ${res.map((s) => s.toUpperCase()).join(' + ')} +1 ATK`;
  return true;
}

function heal(state, side, amount) {
  const before = side.life;
  side.life = Math.min(START_LIFE + 6, side.life + amount);
  if (side.life > before) log(state, `${side.name} mends ${side.life - before} life.`);
}

// Damage to a creature; returns true if it died. Shield eats the first hit,
// venom makes any connecting damage lethal.
function damageCreature(state, ownerSide, lane, amount, source = {}) {
  const c = ownerSide.board[lane];
  if (!c || amount <= 0) return false;
  if (c.shield) {
    c.shield = false;
    state.fx.push({ lane, side: ownerSide === state.player ? 'player' : 'enemy', text: 'SHIELD!', kind: 'shield' });
    log(state, `${c.name}'s shield absorbs the hit.`);
    return false;
  }
  const total = amount + (source.suit ? advantageBonus(source.suit, c.suit) : 0);
  c.hp -= source.venom ? 999 : total;
  state.fx.push({ lane, side: ownerSide === state.player ? 'player' : 'enemy', text: `-${total}`, kind: 'damage' });
  if (c.hp <= 0) {
    ownerSide.board[lane] = null;
    log(state, `${c.name} is destroyed.`);
    return true;
  }
  return false;
}

function damageHero(state, side, amount, attackerSide) {
  side.life -= amount;
  if (attackerSide) attackerSide.damageDealt += amount;
  state.fx.push({ lane: -1, side: side === state.player ? 'player' : 'enemy', text: `-${amount}`, kind: 'damage' });
  checkWinner(state);
}

function castSpell(state, side, foe, handIndex, target) {
  const card = cardById(side.hand[handIndex]);
  if (!card || card.kind !== 'spell' || card.cost > side.energy) return false;
  side.hand.splice(handIndex, 1);
  side.energy -= card.cost;
  side.played += 1;
  state.banner = `${card.name.toUpperCase()}!`;
  log(state, `${side.name} casts ${card.name}.`);
  if (card.target === 'all-enemy') {
    for (let lane = 0; lane < LANES; lane++) damageCreature(state, foe, lane, card.damage, { suit: card.suit });
  } else if (target?.hero) {
    damageHero(state, target.hero === 'foe' ? foe : side, card.damage, side);
  } else if (target) {
    damageCreature(state, target.side === 'foe' ? foe : side, target.lane, card.damage, { suit: card.suit });
  }
  if (card.draw) for (let i = 0; i < card.draw; i++) drawCard(state, side);
  if (card.mend) heal(state, side, card.mend);
  checkWinner(state);
  return true;
}

// One lane's attack: the creature strikes across its lane. An empty lane
// means the hero takes it; an occupied lane fights back simultaneously.
function attackLane(state, attacker, defender, lane) {
  const c = attacker.board[lane];
  if (!c || !c.ready) return null;
  c.ready = false;
  const atk = effectiveAtk(attacker, c);
  const foe = defender.board[lane];
  const venom = c.keywords.includes('venom');
  if (!foe) {
    damageHero(state, defender, atk, attacker);
    log(state, `${c.name} hits ${defender.name} for ${atk}.`);
    return { lane, heroHit: atk };
  }
  const bonus = advantageBonus(c.suit, foe.suit);
  log(state, `${c.name} clashes with ${foe.name}${bonus ? ' — element advantage!' : ''}`);
  damageCreature(state, defender, lane, atk, { suit: c.suit, venom });
  if (attacker.board[lane]) {
    damageCreature(state, attacker, lane, effectiveAtk(defender, foe),
      { suit: foe.suit, venom: foe.keywords.includes('venom') });
  }
  return { lane, clash: true };
}

function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.enemy.life <= 0 && state.player.life <= 0) state.winner = 'draw';
  else if (state.enemy.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'enemy';
  if (state.winner) state.phase = 'over';
  return state.winner;
}

function clearJustPlayed(side) {
  for (const c of side.board) if (c) c.justPlayed = false;
}
