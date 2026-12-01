import type { GuideDoc } from '../../../hub/guide';

export const guide: GuideDoc = {
  title: 'Hold’em',
  levels: [
    {
      id: 'quick',
      title: 'Quick',
      sections: [
        {
          id: 'goal',
          title: 'How to win',
          body: [
            'Make the best five-card hand from your **two private cards** and the **five shared cards** in the middle, or make everyone else give up. Each hand you win takes the chips bet in it. The chips are only for play: nothing is bought, paid or cashed out.',
          ],
        },
        {
          id: 'hand',
          title: 'A hand',
          body: [
            { ol: ['Two players post the **blinds**, forced bets that start the pot. Everyone is dealt two cards face down.', 'A round of betting. Then three shared cards (the **flop**), betting, one more (the **turn**), betting, a last one (the **river**) and a final round of betting.', 'Whoever is left shows their cards. The best hand wins the pot.'] },
          ],
        },
        {
          id: 'moves',
          title: 'Your move',
          body: [
            { ul: ['**Fold**: give up the hand and what you’ve put in.', '**Check**: pass, when there’s nothing to call.', '**Call**: match the bet.', '**Bet** or **Raise to**: set the bet you want everyone to match. The amount is your total for this round, not the chips you add.', '**All in**: put in every chip you have.'] },
          ],
        },
        {
          id: 'ranks',
          title: 'Hands, best first',
          body: [
            { ol: ['Straight flush: five in a row, one suit (A K Q J 10 is a royal flush).', 'Four of a kind.', 'Full house: three of a kind and a pair.', 'Flush: five of one suit.', 'Straight: five in a row. A 2 3 4 5 counts, as the lowest.', 'Three of a kind.', 'Two pair.', 'One pair.', 'High card.'] },
          ],
        },
      ],
    },
    {
      id: 'full',
      title: 'Full rules',
      sections: [
        {
          id: 'f-button',
          title: 'Button and blinds',
          body: [
            'The **dealer button** moves one seat left every hand, skipping anyone not dealt in. The two seats after it post the small and big blind. With two players the button posts the small blind, acts first before the flop and last after it.',
            'Before the flop the seat after the big blind acts first; afterwards the first seat still in, left of the button. The big blind may still raise when everyone only called.',
          ],
        },
        {
          id: 'f-raise',
          title: 'How much you may raise',
          body: [
            'A bet must be at least the big blind. A raise must add at least as much as the last full bet or raise in that round. You can always go all in for less.',
            'An all-in that adds less than a full raise doesn’t let players who already acted raise again: they may only call or fold, unless several short all-ins together add up to a full raise.',
          ],
        },
        {
          id: 'f-pots',
          title: 'All in and side pots',
          body: [
            'If you’re all in, you can only win from each other player as much as you put in. The rest goes into a **side pot** for those who covered it. Each pot goes to the best hand among the players in it.',
            'A bet nobody called goes back to its owner. Tied hands split a pot; an odd chip goes to the first winner left of the button.',
            'When nobody (or only one player) can still bet, the remaining shared cards are dealt straight away.',
          ],
        },
        {
          id: 'f-table',
          title: 'The table',
          body: [
            'The table keeps going hand after hand. You may **sit out** at any time; it starts with the next hand and you keep your seat and chips. With **rebuys** on, a player below the buy-in may top back up between hands. Your result is the chips you have minus everything you bought.',
            'The host can change the blinds, buy-in, rebuys and the timer at any time. Changes start with the next hand. Friends can take a free seat while the game runs and are dealt in from the next hand.',
          ],
        },
        {
          id: 'f-away',
          title: 'Timer and disconnects',
          body: [
            'With the turn timer on, a player who runs out of time checks if they can, folds if not, and sits out.',
            'If your connection drops, your seat waits 30 seconds. After that a bot sits you out and checks or folds for you. It never bets your chips. Come back and the seat is yours again.',
            'Practice bots play simple, honest poker: they see only their own cards.',
          ],
        },
      ],
    },
    {
      id: 'rules',
      title: 'Rule details',
      sections: [
        {
          id: 'r-show',
          title: 'Showdown',
          body: [
            'At the showdown every hand still in is turned face up, starting left of the button. A hand won because everyone else folded is never shown. Folded cards are never shown.',
            'Only the best five cards count, and they may use both, one or none of your own cards. Suits never break a tie.',
          ],
        },
        {
          id: 'r-blinds',
          title: 'Short blinds and missed blinds',
          body: [
            'A blind with too few chips posts what it has and is all in, but the others must still call the full big blind.',
            'There are no missed-blind payments: a player who sits out and returns is dealt in without posting extra.',
          ],
        },
        {
          id: 'r-private',
          title: 'What stays private',
          body: [
            'The server shuffles and deals. Your cards are sent only to you, and other players’ cards only once they’re shown. The deck order never leaves the server.',
          ],
        },
      ],
    },
  ],
};
