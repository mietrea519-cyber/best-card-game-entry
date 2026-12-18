// cards.js — the Emberfall card pool: four suits, each with its own colour,
// shape and temperament. Ember burns Thorn, Thorn chokes Tide, Tide douses
// Ember; Star cards are wild spells that answer anything.

const SUITS = {
  ember: { name: 'Ember', glyph: '▲', beats: 'thorn', hue: '#ff5a3c', deep: '#7a1d10' },
  tide:  { name: 'Tide',  glyph: '●', beats: 'ember', hue: '#2fb7e8', deep: '#0d3d63' },
  thorn: { name: 'Thorn', glyph: '◆', beats: 'tide',  hue: '#4fce62', deep: '#14532a' },
  star:  { name: 'Star',  glyph: '★', beats: null,    hue: '#ffc94d', deep: '#6b4a08' },
};

// kind: 'creature' fights in a lane; 'spell' resolves at once.
// keywords: swift (attacks the turn it lands), shield (first hit negated),
// venom (any damage it deals is lethal), mend N (heal your hero on play),
// draw N (draw on play).
const CARDS = [
  { id: 'cinder-imp',    name: 'Cinder Imp',    suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, keywords: ['swift'],        text: 'Swift. Attacks at once.', art: '♞' },
  { id: 'ash-hound',     name: 'Ash Hound',     suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, keywords: [],               text: 'It smells fear first.', art: '♟' },
  { id: 'pyre-knight',   name: 'Pyre Knight',   suit: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 4, keywords: ['shield'],       text: 'Shield. First hit negated.', art: '♜' },
  { id: 'magma-brute',   name: 'Magma Brute',   suit: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 5, keywords: [],               text: 'The lane ends where it stands.', art: '♛' },
  { id: 'ember-blast',   name: 'Ember Blast',   suit: 'ember', kind: 'spell',    cost: 2, target: 'any', damage: 3,        text: 'Deal 3 damage to anything.', art: '✹' },
  { id: 'tide-sprite',   name: 'Tide Sprite',   suit: 'tide',  kind: 'creature', cost: 1, atk: 1, hp: 3, keywords: ['draw 1'],       text: 'On play: draw a card.', art: '♝' },
  { id: 'reef-serpent',  name: 'Reef Serpent',  suit: 'tide',  kind: 'creature', cost: 3, atk: 4, hp: 3, keywords: [],               text: 'It coils around the current.', art: '♞' },
  { id: 'pearl-warden',  name: 'Pearl Warden',  suit: 'tide',  kind: 'creature', cost: 4, atk: 3, hp: 6, keywords: ['shield', 'mend 2'], text: 'Shield. On play: mend 2.', art: '♜' },
  { id: 'abyss-leviathan', name: 'Abyss Leviathan', suit: 'tide', kind: 'creature', cost: 6, atk: 7, hp: 7, keywords: [],         text: 'The deep sends its regards.', art: '♚' },
  { id: 'surge',         name: 'Surge',         suit: 'tide',  kind: 'spell',    cost: 2, target: 'none', draw: 2, mend: 2,  text: 'Draw 2 cards. Mend 2.', art: '≋' },
  { id: 'briar-scout',   name: 'Briar Scout',   suit: 'thorn', kind: 'creature', cost: 1, atk: 2, hp: 2, keywords: [],               text: 'Small. Sharp. Everywhere.', art: '♟' },
  { id: 'venom-lynx',    name: 'Venom Lynx',    suit: 'thorn', kind: 'creature', cost: 2, atk: 2, hp: 2, keywords: ['venom'],        text: 'Venom. Its bite is lethal.', art: '♞' },
  { id: 'thorn-golem',   name: 'Thorn Golem',   suit: 'thorn', kind: 'creature', cost: 4, atk: 4, hp: 6, keywords: [],               text: 'Grown, not built.', art: '♜' },
  { id: 'elder-treant',  name: 'Elder Treant',  suit: 'thorn', kind: 'creature', cost: 6, atk: 6, hp: 9, keywords: ['mend 4'],       text: 'On play: mend 4.', art: '♚' },
  { id: 'snare',         name: 'Snare',         suit: 'thorn', kind: 'spell',    cost: 1, target: 'creature', damage: 2,     text: 'Deal 2 damage to a creature.', art: '✦' },
  { id: 'star-squire',   name: 'Star Squire',   suit: 'star',  kind: 'creature', cost: 2, atk: 2, hp: 3, keywords: ['swift'],        text: 'Swift. Attacks at once.', art: '♝' },
  { id: 'nova-herald',   name: 'Nova Herald',   suit: 'star',  kind: 'creature', cost: 5, atk: 5, hp: 5, keywords: ['shield'],       text: 'Shield. First hit negated.', art: '♛' },
  { id: 'starfall',      name: 'Starfall',      suit: 'star',  kind: 'spell',    cost: 4, target: 'all-enemy', damage: 2,  text: 'Deal 2 damage to every enemy creature.', art: '✷' },
];

const cardById = (id) => CARDS.find((c) => c.id === id);

// A 34-card deck: two copies of most cards, one of each giant.
function buildDeck(rng) {
  const deck = [];
  for (const card of CARDS) {
    const copies = card.cost >= 6 ? 1 : 2;
    for (let i = 0; i < copies; i++) deck.push(card.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Element advantage: +2 damage when the attacker's suit beats the defender's.
function advantageBonus(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit]?.beats === defenderSuit ? 2 : 0;
}
