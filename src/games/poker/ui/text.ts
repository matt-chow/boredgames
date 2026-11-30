import type { LogLine, PSeat } from '../rules/types';

export const rankText = (r: string) => (r === 'T' ? '10' : r);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const chips = (n: number) => n.toLocaleString();
const cardsText = (cs: string[]) => cs.map((c) => rankText(c[0]) + { c: '♣', d: '♦', h: '♥', s: '♠' }[c[1]]).join(' ');

export const REACTION_TEXT: Record<string, string> = { nh: 'Nice hand', gg: 'Good game', wow: 'Wow', ouch: 'Ouch', think: 'Thinking…', ty: 'Thanks' };

/** What a seat last did, for its badge. */
export const LAST_TEXT: Record<NonNullable<PSeat['last']>, string> = { fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All in', sb: 'Small blind', bb: 'Big blind' };

const STREET_TEXT = { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River' };

/** One history line. `who` names a seat ('you' for the viewer). */
export function logText(e: LogLine, who: (s: number) => string): string {
  const W = (s: number) => cap(who(s));
  switch (e.t) {
    case 'hand':
      return `Hand ${e.hand}. ${W(e.button)} ${who(e.button) === 'you' ? 'have' : 'has'} the button.`;
    case 'blind':
      return `${W(e.seat)} posted the ${e.big ? 'big' : 'small'} blind, ${chips(e.amount)}.`;
    case 'act': {
      const tail = e.allIn ? ' (all in)' : '';
      if (e.move === 'fold') return `${W(e.seat)} folded.`;
      if (e.move === 'check') return `${W(e.seat)} checked.`;
      if (e.move === 'call') return `${W(e.seat)} called ${chips(e.to)}${tail}.`;
      return `${W(e.seat)} ${e.move === 'bet' ? 'bet' : 'raised to'} ${chips(e.to)}${tail}.`;
    }
    case 'street':
      return `${STREET_TEXT[e.street]}: ${cardsText(e.cards)}.`;
    case 'return':
      return `${chips(e.amount)} uncalled went back to ${who(e.seat)}.`;
    case 'show':
      return `${W(e.seat)} showed ${cardsText(e.cards)}: ${e.hand}.`;
    case 'win':
      return `${W(e.seat)} won ${chips(e.amount)}${e.pot ? ` from side pot ${e.pot}` : ''}${e.hand ? ` with ${e.hand.toLowerCase()}` : ''}.`;
    case 'timeout':
      return `${W(e.seat)} ran out of time and sat out.`;
    case 'rebuy':
      return `${W(e.seat)} bought ${chips(e.amount)} more chips.`;
    case 'sit':
      return `${W(e.seat)} ${e.out ? 'sat out' : 'came back'}.`;
    case 'join':
      return `${W(e.seat)} took a seat.`;
    case 'config':
      return `New stakes: blinds ${chips(e.small)}/${chips(e.big)}, buy-in ${chips(e.buyIn)}.`;
  }
}
