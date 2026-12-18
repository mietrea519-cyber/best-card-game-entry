// ai.js — The Warden: a readable, greedy opponent. It removes your biggest
// threat, blocks lanes that would hit its face, chases element advantage and
// resonance, and races when it is ahead. Its intent line tells you the plan.


function wardenIntent(state) {
  const { enemy, player } = state;
  const myPower = enemy.board.reduce((n, c) => n + (c ? effectiveAtk(enemy, c) : 0), 0);
  const yourPower = player.board.reduce((n, c) => n + (c ? effectiveAtk(player, c) : 0), 0);
  if (enemy.life <= 8) return 'The Warden is cornered — it will trade and mend.';
  if (myPower > yourPower + 3) return 'The Warden smells blood — expect a race to your face.';
  if (yourPower > myPower + 3) return 'The Warden will block your lanes and remove threats.';
  return 'The Warden weighs lanes, elements and resonance.';
}

// Score a lane for summoning `card`: blocking face damage and favourable
// trades are good; walking into a bigger creature is bad.
function laneScore(state, card, lane) {
  const { enemy, player } = state;
  const foe = player.board[lane];
  let score = Math.random() * 0.6;
  if (!foe) score += 2;                                   // open lane = face damage next turn
  else {
    score += effectiveAtk(player, foe) * 0.9;             // block incoming face damage
    const myHit = card.atk + advantageBonus(card.suit, foe.suit);
    if (myHit >= foe.hp) score += 3;                      // wins the trade
    if (foe.atk + advantageBonus(foe.suit, card.suit) >= card.hp) score -= 2.5;
    if (card.keywords.includes('venom')) score += 2;
    if (card.keywords.includes('shield')) score += 1;
  }
  const suitsOnBoard = enemy.board.filter(Boolean).map((c) => c.suit);
  if (suitsOnBoard.includes(card.suit)) score += 2.2;     // resonance pair
  if (card.keywords.includes('swift') && !foe) score += 2;
  return score;
}

// Returns the Warden's next action, or null when it is done playing cards.
// ui.js applies actions one at a time so the player can watch.
function nextWardenAction(state) {
  const { enemy, player } = state;
  const playable = enemy.hand
    .map((id, i) => ({ card: cardById(id), i }))
    .filter(({ card }) => card.cost <= enemy.energy)
    .sort((a, b) => b.card.cost - a.card.cost);
  if (!playable.length) return null;

  // 1. Removal: kill the scariest player creature if a spell can do it.
  const threats = player.board
    .map((c, lane) => ({ c, lane }))
    .filter(({ c }) => c)
    .sort((a, b) => effectiveAtk(player, b.c) - effectiveAtk(player, a.c));
  for (const { card, i } of playable) {
    if (card.kind !== 'spell') continue;
    if (card.target === 'all-enemy' && threats.length >= 2) return { type: 'spell', handIndex: i, target: null };
    if (card.damage && threats.length) {
      const t = threats[0];
      const lethal = card.damage + advantageBonus(card.suit, t.c.suit) >= t.c.hp || t.c.shield;
      if (lethal && effectiveAtk(player, t.c) >= 3) return { type: 'spell', handIndex: i, target: { side: 'foe', lane: t.lane } };
    }
    if (card.target === 'any' && player.life <= card.damage) {
      return { type: 'spell', handIndex: i, target: { hero: 'foe' } };
    }
    if (card.draw && enemy.hand.length <= 3) return { type: 'spell', handIndex: i, target: null };
  }

  // 2. Summon the most expensive creature into its best lane.
  for (const { card, i } of playable) {
    if (card.kind !== 'creature') continue;
    const open = [0, 1, 2].filter((lane) => !enemy.board[lane]);
    if (!open.length) break;
    const lane = open.sort((a, b) => laneScore(state, card, b) - laneScore(state, card, a))[0];
    return { type: 'summon', handIndex: i, lane };
  }

  // 3. Otherwise spend leftover energy on any useful spell.
  for (const { card, i } of playable) {
    if (card.kind === 'spell' && card.target === 'none') return { type: 'spell', handIndex: i, target: null };
    if (card.kind === 'spell' && card.target === 'any') return { type: 'spell', handIndex: i, target: { hero: 'foe' } };
  }
  return null;
}

function resonanceHint(state) {
  const suits = resonanceSuits(state.player);
  return suits.length ? `Resonance active: ${suits.join(', ')} creatures +1 ATK` : '';
}
