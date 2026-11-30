/** A 52-card deck and best-five-of-seven evaluation (PK-RANK*). Cards are two characters: rank then suit, e.g. 'As', 'Td'. */

export const RANKS = '23456789TJQKA';
export const SUITS = 'cdhs';
export type Card = string;

export const fullDeck = (): Card[] => [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
/** 2 = 2 … 14 = Ace. */
export const rankOf = (c: Card) => RANKS.indexOf(c[0]) + 2;
export const suitOf = (c: Card) => c[1];

export const CATEGORIES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'] as const;

export interface Hand {
  /** Comparable: higher wins, equal splits. */
  score: number;
  /** Index into CATEGORIES. */
  category: number;
  /** The five cards that make the hand, most significant first. */
  cards: Card[];
  name: string;
}

const NAMES = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
const PLURAL = ['', '', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];

/** PK-RANK1: a five-card hand's category, then its ranks in order of importance. */
export function evaluate5(cards: Card[]): Hand {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(rankOf(c), (counts.get(rankOf(c)) ?? 0) + 1);
  // Ranks grouped by how many of each, bigger groups first, then higher ranks.
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flush = cards.every((c) => suitOf(c) === suitOf(cards[0]));
  const distinct = groups.map((g) => g[0]);
  let straightHigh = 0;
  if (distinct.length === 5) {
    if (distinct[0] - distinct[4] === 4) straightHigh = distinct[0];
    // PK-RANK2: A-2-3-4-5 is a straight, the lowest one, with the Ace counting low.
    else if (distinct[0] === 14 && distinct[1] === 5) straightHigh = 5;
  }
  let category: number;
  let order: number[];
  if (straightHigh && flush) [category, order] = [8, [straightHigh]];
  else if (groups[0][1] === 4) [category, order] = [7, distinct];
  else if (groups[0][1] === 3 && groups[1][1] === 2) [category, order] = [6, distinct];
  else if (flush) [category, order] = [5, distinct];
  else if (straightHigh) [category, order] = [4, [straightHigh]];
  else if (groups[0][1] === 3) [category, order] = [3, distinct];
  else if (groups[0][1] === 2 && groups[1][1] === 2) [category, order] = [2, distinct];
  else if (groups[0][1] === 2) [category, order] = [1, distinct];
  else [category, order] = [0, distinct];
  let score = category;
  for (let i = 0; i < 5; i++) score = score * 15 + (order[i] ?? 0);
  // Display order: by group, then rank; a wheel shows its Ace last.
  const sorted = [...cards].sort((a, b) => {
    const ga = counts.get(rankOf(a))!;
    const gb = counts.get(rankOf(b))!;
    const ra = straightHigh === 5 && rankOf(a) === 14 ? 1 : rankOf(a);
    const rb = straightHigh === 5 && rankOf(b) === 14 ? 1 : rankOf(b);
    return gb - ga || rb - ra || SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b));
  });
  return { score, category, cards: sorted, name: describe(category, order) };
}

function describe(category: number, o: number[]): string {
  switch (category) {
    case 8:
      return o[0] === 14 ? 'Royal flush' : `Straight flush, ${NAMES[o[0]]} high`;
    case 7:
      return `Four ${PLURAL[o[0]]}`;
    case 6:
      return `${PLURAL[o[0]]} full of ${PLURAL[o[1]]}`;
    case 5:
      return `Flush, ${NAMES[o[0]]} high`;
    case 4:
      return `Straight, ${NAMES[o[0]]} high`;
    case 3:
      return `Three ${PLURAL[o[0]]}`;
    case 2:
      return `Two pair, ${PLURAL[o[0]]} and ${PLURAL[o[1]]}`;
    case 1:
      return `Pair of ${PLURAL[o[0]]}`;
    default:
      return `${NAMES[o[0]]} high`;
  }
}

/** PK-RANK3: the best five of any five to seven cards (two hole cards plus the board). */
export function best(cards: Card[]): Hand {
  let top: Hand | null = null;
  const n = cards.length;
  const pick = (from: number, chosen: Card[]) => {
    if (chosen.length === 5) {
      const h = evaluate5(chosen);
      if (!top || h.score > top.score) top = h;
      return;
    }
    for (let i = from; i <= n - (5 - chosen.length); i++) pick(i + 1, [...chosen, cards[i]]);
  };
  pick(0, []);
  return top!;
}
