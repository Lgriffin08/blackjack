import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cardValue, handTotal, isBlackjack, dealerShouldHit, canSplit, settleHand, describeTotal,
} from '../js/blackjack.js';

const c = (value) => ({ value, code: value[0], suit: 'SPADES' });
const A = c('ACE'), K = c('KING'), Q = c('QUEEN'), T = c('10');
const n = (v) => c(String(v));

test('card values', () => {
  assert.equal(cardValue(A), 11);
  assert.equal(cardValue(K), 10);
  assert.equal(cardValue(T), 10);
  assert.equal(cardValue(n(7)), 7);
});

test('aces adjust from 11 to 1', () => {
  assert.deepEqual(handTotal([A, n(6)]), { total: 17, soft: true });
  assert.deepEqual(handTotal([A, n(6), n(9)]), { total: 16, soft: false });
  assert.deepEqual(handTotal([A, A]), { total: 12, soft: true });
  assert.deepEqual(handTotal([A, A, A, n(8)]), { total: 21, soft: true });
  assert.deepEqual(handTotal([K, Q, n(2)]), { total: 22, soft: false });
});

test('blackjack only on two cards', () => {
  assert.ok(isBlackjack([A, K]));
  assert.ok(!isBlackjack([n(7), n(7), n(7)]));
});

test('dealer stands on soft 17 by default', () => {
  assert.ok(dealerShouldHit([n(10), n(6)]));
  assert.ok(!dealerShouldHit([A, n(6)]));
  assert.ok(dealerShouldHit([A, n(6)], true));
  assert.ok(!dealerShouldHit([K, n(7)]));
});

test('split on equal value', () => {
  assert.ok(canSplit([n(8), n(8)]));
  assert.ok(canSplit([K, T]));
  assert.ok(!canSplit([n(8), n(9)]));
});

test('settlement', () => {
  const bet = 10;
  assert.deepEqual(settleHand({ cards: [A, K], bet }, [K, n(9)]), { outcome: 'blackjack', payout: 25 });
  assert.deepEqual(settleHand({ cards: [A, K], bet }, [A, Q]), { outcome: 'push', payout: 10 });
  assert.deepEqual(settleHand({ cards: [A, K], bet, fromSplit: true }, [K, n(9)]), { outcome: 'win', payout: 20 });
  assert.deepEqual(settleHand({ cards: [K, n(9)], bet }, [A, Q]), { outcome: 'lose', payout: 0 });
  assert.deepEqual(settleHand({ cards: [K, Q, n(5)], bet }, [K, Q, n(5)]), { outcome: 'bust', payout: 0 });
  assert.deepEqual(settleHand({ cards: [K, n(7)], bet }, [K, n(6), n(9)]), { outcome: 'win', payout: 20 });
  assert.deepEqual(settleHand({ cards: [K, n(7)], bet }, [K, n(7)]), { outcome: 'push', payout: 10 });
  assert.deepEqual(settleHand({ cards: [K, n(7)], bet }, [K, n(8)]), { outcome: 'lose', payout: 0 });
});

test('describe totals', () => {
  assert.equal(describeTotal([A, K]), 'Blackjack');
  assert.equal(describeTotal([A, n(5)]), 'soft 16');
  assert.equal(describeTotal([K, Q, n(3)]), '23 · Bust');
});
