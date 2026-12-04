// Pure Blackjack rules. No DOM, no network: easy to test.

const FACE = { KING: 10, QUEEN: 10, JACK: 10 };

/** Point value of a single card from the Deck of Cards API (ACE counts 11 here). */
export function cardValue(card) {
  if (card.value === 'ACE') return 11;
  if (card.value in FACE) return FACE[card.value];
  return Number.parseInt(card.value, 10);
}

/** Best total for a hand. `soft` is true when an ace is still being counted as 11. */
export function handTotal(cards) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    total += cardValue(card);
    if (card.value === 'ACE') aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (cards) => cards.length === 2 && handTotal(cards).total === 21;
export const isBust = (cards) => handTotal(cards).total > 21;

/** Dealer draws to 16 and stands on all 17s (including soft 17) unless hitSoft17 is set. */
export function dealerShouldHit(cards, hitSoft17 = false) {
  const { total, soft } = handTotal(cards);
  return total < 17 || (hitSoft17 && total === 17 && soft);
}

/** Two cards of equal point value may be split (e.g. K + 10, 8 + 8). */
export function canSplit(cards) {
  return cards.length === 2 && cardValue(cards[0]) === cardValue(cards[1]);
}

/** Text for a total, e.g. "17", "soft 17", "Blackjack". */
export function describeTotal(cards, { natural = true } = {}) {
  if (cards.length === 0) return '';
  if (natural && isBlackjack(cards)) return 'Blackjack';
  const { total, soft } = handTotal(cards);
  if (total > 21) return `${total} · Bust`;
  return soft && total < 21 ? `soft ${total}` : String(total);
}

/**
 * Settle one player hand against the dealer.
 * hand: { cards, bet, fromSplit }. payout is the amount returned to the player,
 * stake included (0 = lost, bet = push, 2*bet = win, 2.5*bet = blackjack 3:2).
 */
export function settleHand(hand, dealerCards) {
  const player = handTotal(hand.cards).total;
  const dealer = handTotal(dealerCards).total;
  const playerBJ = !hand.fromSplit && isBlackjack(hand.cards);
  const dealerBJ = isBlackjack(dealerCards);

  if (player > 21) return { outcome: 'bust', payout: 0 };
  if (playerBJ && dealerBJ) return { outcome: 'push', payout: hand.bet };
  if (playerBJ) return { outcome: 'blackjack', payout: hand.bet * 2.5 };
  if (dealerBJ) return { outcome: 'lose', payout: 0 };
  if (dealer > 21 || player > dealer) return { outcome: 'win', payout: hand.bet * 2 };
  if (player === dealer) return { outcome: 'push', payout: hand.bet };
  return { outcome: 'lose', payout: 0 };
}
