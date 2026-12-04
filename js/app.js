import * as api from './api.js';
import {
  handTotal, isBlackjack, isBust, dealerShouldHit, canSplit, settleHand, describeTotal,
} from './blackjack.js';

const DECKS = 6;
const RESHUFFLE_AT = Math.floor(52 * DECKS * 0.25); // reshuffle when 75% of the shoe is used
const START_BANKROLL = 1000;
const MAX_HANDS = 4;
const DEAL_DELAY = 380;
const STORAGE_PREFIX = 'blackjack-save-v1';
let storageKey = STORAGE_PREFIX; // one save per signed-in player

const $ = (id) => document.getElementById(id);
const el = {
  bankroll: $('bankroll'), shoe: $('shoe'), record: $('record'), message: $('message'),
  dealerCards: $('dealer-cards'), dealerTotal: $('dealer-total'), hands: $('player-hands'),
  betting: $('betting'), actions: $('actions'), broke: $('broke'), bet: $('bet'),
  deal: $('deal'), clear: $('clear'), hit: $('hit'), stand: $('stand'),
  double: $('double'), split: $('split'), reset: $('reset'),
  chips: [...document.querySelectorAll('[data-chip]')],
};

const state = {
  deckId: null,
  remaining: 0,
  phase: 'loading', // loading | betting | player | dealer | error
  busy: false,
  bankroll: START_BANKROLL,
  bet: 0,
  dealer: [],
  holeHidden: true,
  hands: [], // { cards, bet, done, doubled, fromSplit, splitAces, result }
  active: 0,
  record: { win: 0, lose: 0, push: 0 },
};

const money = (n) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- persistence ----------

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      state.bankroll = saved.bankroll ?? START_BANKROLL;
      state.record = { ...state.record, ...saved.record };
      state.bet = Math.min(saved.lastBet ?? 0, state.bankroll);
    }
  } catch { /* ignore corrupt saves */ }
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      // A bet waiting on the table still belongs to the bankroll.
      bankroll: state.bankroll + (state.phase === 'betting' ? state.bet : 0),
      record: state.record,
      lastBet: state.bet,
    }));
  } catch { /* storage may be unavailable */ }
}

// ---------- deck ----------

async function ensureShoe() {
  if (!state.deckId) {
    const shoe = await api.newShoe(DECKS);
    state.deckId = shoe.deck_id;
    state.remaining = shoe.remaining;
  } else if (state.remaining < RESHUFFLE_AT) {
    setMessage('Shuffling the shoe…');
    const shoe = await api.reshuffle(state.deckId);
    state.remaining = shoe.remaining;
    await sleep(600);
  }
}

async function drawCards(count) {
  let data = await api.draw(state.deckId, count);
  let cards = data.cards;
  state.remaining = data.remaining;
  if (cards.length < count) {
    // Shoe ran dry mid-round: shuffle the rest back in and finish the draw.
    await api.reshuffle(state.deckId);
    data = await api.draw(state.deckId, count - cards.length);
    cards = cards.concat(data.cards);
    state.remaining = data.remaining;
  }
  return cards;
}

const drawOne = async () => (await drawCards(1))[0];

// ---------- rendering ----------

function setMessage(text, isError = false) {
  el.message.textContent = text;
  el.message.classList.toggle('error', isError);
}

/** Sync a container's <img> cards with `cards`, animating only new or revealed ones. */
function renderCards(container, cards, hideIndex = -1) {
  const imgs = [...container.children];
  if (imgs.length > cards.length) {
    container.replaceChildren();
    imgs.length = 0;
  }
  cards.forEach((card, i) => {
    const hidden = i === hideIndex;
    const src = hidden ? api.CARD_BACK : card.image;
    const alt = hidden ? 'Face-down card' : `${card.value.toLowerCase()} of ${card.suit.toLowerCase()}`;
    let img = imgs[i];
    if (!img) {
      img = document.createElement('img');
      img.className = 'card deal-in';
      img.src = src;
      img.alt = alt;
      img.draggable = false;
      container.append(img);
    } else if (img.getAttribute('src') !== src) {
      img.src = src;
      img.alt = alt;
      img.classList.remove('deal-in', 'flip');
      void img.offsetWidth; // restart animation
      img.classList.add('flip');
    }
  });
}

function renderHands() {
  const boxes = [...el.hands.children];
  if (boxes.length !== state.hands.length) {
    el.hands.replaceChildren();
    boxes.length = 0;
  }
  state.hands.forEach((hand, i) => {
    let box = boxes[i];
    if (!box) {
      box = document.createElement('div');
      box.className = 'hand';
      box.innerHTML = `
        <div class="area-head">
          <h2></h2><span class="total"></span><span class="bet-tag"></span>
        </div>
        <div class="cards"></div>
        <div class="result" hidden></div>`;
      el.hands.append(box);
    }
    box.querySelector('h2').textContent = state.hands.length > 1 ? `Hand ${i + 1}` : 'You';
    box.querySelector('.total').textContent = describeTotal(hand.cards, { natural: !hand.fromSplit });
    box.querySelector('.bet-tag').textContent = `${money(hand.bet)}${hand.doubled ? ' (doubled)' : ''}`;
    box.classList.toggle('active', state.phase === 'player' && i === state.active && state.hands.length > 1);
    renderCards(box.querySelector('.cards'), hand.cards);
    const result = box.querySelector('.result');
    result.hidden = !hand.result;
    if (hand.result) {
      result.className = `result ${hand.result.outcome}`;
      result.textContent = resultLabel(hand);
    }
  });
}

function resultLabel(hand) {
  const { outcome, payout } = hand.result;
  const net = payout - hand.bet;
  switch (outcome) {
    case 'blackjack': return `Blackjack! +${money(net)}`;
    case 'win': return `Win +${money(net)}`;
    case 'push': return 'Push';
    case 'bust': return `Bust −${money(hand.bet)}`;
    default: return `Lose −${money(hand.bet)}`;
  }
}

function render() {
  el.bankroll.textContent = money(state.bankroll);
  el.shoe.textContent = state.deckId ? `${state.remaining} cards` : '—';
  el.record.textContent = `${state.record.win}-${state.record.lose}-${state.record.push}`;
  el.bet.textContent = money(state.bet);

  const hide = state.holeHidden && state.dealer.length >= 2 ? 1 : -1;
  renderCards(el.dealerCards, state.dealer, hide);
  el.dealerTotal.textContent = hide === 1
    ? describeTotal(state.dealer.slice(0, 1))
    : describeTotal(state.dealer);
  renderHands();

  const betting = state.phase === 'betting';
  const broke = betting && state.bankroll + state.bet < 5;
  el.betting.hidden = !betting || broke;
  el.broke.hidden = !broke;
  el.actions.hidden = state.phase !== 'player' && state.phase !== 'dealer';

  el.chips.forEach((chip) => {
    chip.disabled = state.busy || Number(chip.dataset.chip) > state.bankroll;
  });
  el.clear.disabled = state.busy || state.bet === 0;
  el.deal.disabled = state.busy || state.bet === 0;

  const hand = state.hands[state.active];
  const canAct = state.phase === 'player' && !state.busy && hand && !hand.done;
  el.hit.disabled = !canAct;
  el.stand.disabled = !canAct;
  el.double.disabled = !canAct || hand.cards.length !== 2 || state.bankroll < hand.bet;
  el.split.disabled = !canAct || !canSplit(hand.cards) || state.bankroll < hand.bet
    || state.hands.length >= MAX_HANDS;
}

// ---------- game flow ----------

/** Run an async step with input locked and errors reported. */
async function run(step) {
  if (state.busy) return;
  state.busy = true;
  render();
  try {
    await step();
  } catch (err) {
    console.error(err);
    setMessage(err.message || 'Something went wrong.', true);
    if (state.phase !== 'betting') recoverRound();
  } finally {
    state.busy = false;
    if (state.phase !== 'loading' && state.phase !== 'error') save();
    render();
  }
}

/** If the API fails mid-round, refund the round's bets so no money is lost. */
function recoverRound() {
  const stakes = state.hands.reduce((sum, h) => sum + (h.result ? 0 : h.bet), 0);
  state.bankroll += stakes;
  state.bet = Math.min(state.bet, state.bankroll);
  state.bankroll -= state.bet;
  state.phase = 'betting';
  setMessage(`${el.message.textContent} Your bet was returned.`, true);
}

function addChip(value) {
  if (state.phase !== 'betting' || state.busy || value > state.bankroll) return;
  state.bankroll -= value;
  state.bet += value;
  save();
  render();
}

function clearBet() {
  if (state.phase !== 'betting' || state.busy) return;
  state.bankroll += state.bet;
  state.bet = 0;
  save();
  render();
}

async function deal() {
  if (state.phase !== 'betting' || state.bet === 0) return;
  await run(async () => {
    await ensureShoe();
    state.phase = 'player';
    state.dealer = [];
    state.holeHidden = true;
    state.hands = [{ cards: [], bet: state.bet, done: false, doubled: false, fromSplit: false, result: null }];
    state.active = 0;
    setMessage('');
    save(); // the bet is now committed to this round
    render();

    const [p1, d1, p2, d2] = await drawCards(4);
    const hand = state.hands[0];
    for (const [target, card] of [[hand.cards, p1], [state.dealer, d1], [hand.cards, p2], [state.dealer, d2]]) {
      target.push(card);
      render();
      await sleep(DEAL_DELAY);
    }

    // Dealer peeks for blackjack; either natural ends the round immediately.
    if (isBlackjack(hand.cards) || isBlackjack(state.dealer)) {
      hand.done = true;
      await finishRound();
      return;
    }
    promptPlayer();
  });
}

function promptPlayer() {
  const hand = state.hands[state.active];
  const label = state.hands.length > 1 ? `Hand ${state.active + 1}: ` : '';
  setMessage(`${label}${describeTotal(hand.cards, { natural: false })}. Hit or stand?`);
}

/** Move to the next unfinished hand, or let the dealer play. */
async function advance() {
  const next = state.hands.findIndex((h) => !h.done);
  if (next === -1) {
    await finishRound();
    return;
  }
  if (next !== state.active) {
    state.active = next;
    const hand = state.hands[next];
    if (hand.cards.length === 1) {
      // A split hand gets its second card when it becomes active.
      hand.cards.push(await drawOne());
      render();
      await sleep(DEAL_DELAY);
      if (hand.splitAces || handTotal(hand.cards).total === 21) {
        hand.done = true;
        await advance();
        return;
      }
    }
  }
  promptPlayer();
}

const hit = () => run(async () => {
  const hand = state.hands[state.active];
  hand.cards.push(await drawOne());
  render();
  await sleep(DEAL_DELAY / 2);
  const { total } = handTotal(hand.cards);
  if (total >= 21) {
    hand.done = true;
    if (total > 21) setMessage('Bust!');
    await sleep(DEAL_DELAY);
    await advance();
  } else {
    promptPlayer();
  }
});

const stand = () => run(async () => {
  state.hands[state.active].done = true;
  await advance();
});

const doubleDown = () => run(async () => {
  const hand = state.hands[state.active];
  state.bankroll -= hand.bet;
  hand.bet *= 2;
  hand.doubled = true;
  hand.cards.push(await drawOne());
  hand.done = true;
  render();
  await sleep(DEAL_DELAY);
  await advance();
});

const split = () => run(async () => {
  const hand = state.hands[state.active];
  state.bankroll -= hand.bet;
  const aces = hand.cards[0].value === 'ACE';
  const second = {
    cards: [hand.cards.pop()], bet: hand.bet, done: false, doubled: false,
    fromSplit: true, splitAces: aces, result: null,
  };
  hand.fromSplit = true;
  hand.splitAces = aces;
  state.hands.splice(state.active + 1, 0, second);
  render();
  await sleep(DEAL_DELAY / 2);

  hand.cards.push(await drawOne());
  render();
  await sleep(DEAL_DELAY);
  if (aces || handTotal(hand.cards).total === 21) hand.done = true;
  await advance();
});

async function finishRound() {
  state.phase = 'dealer';
  state.holeHidden = false;
  render();
  await sleep(DEAL_DELAY);

  const live = state.hands.some((h) => !isBust(h.cards));
  const naturalOnly = state.hands.length === 1 && isBlackjack(state.hands[0].cards);
  if (live && !naturalOnly && !isBlackjack(state.dealer)) {
    setMessage('Dealer plays…');
    while (dealerShouldHit(state.dealer)) {
      await sleep(DEAL_DELAY);
      state.dealer.push(await drawOne());
      render();
    }
    await sleep(DEAL_DELAY);
  }

  let returned = 0;
  let staked = 0;
  for (const hand of state.hands) {
    hand.result = settleHand(hand, state.dealer);
    returned += hand.result.payout;
    staked += hand.bet;
    const { outcome } = hand.result;
    if (outcome === 'win' || outcome === 'blackjack') state.record.win += 1;
    else if (outcome === 'push') state.record.push += 1;
    else state.record.lose += 1;
  }
  state.bankroll += returned;

  const net = returned - staked;
  const dealerText = isBlackjack(state.dealer) ? 'Dealer has blackjack. ' : isBust(state.dealer) ? 'Dealer busts! ' : '';
  if (net > 0) setMessage(`${dealerText}You win ${money(net)}!`);
  else if (net < 0) setMessage(`${dealerText}You lose ${money(-net)}.`);
  else setMessage(`${dealerText}Push. Your bet is returned.`);

  // Carry the same bet into the next round if it's affordable.
  const lastBet = state.hands[0].doubled ? state.hands[0].bet / 2 : state.hands[0].bet;
  state.bet = Math.min(lastBet, state.bankroll);
  state.bankroll -= state.bet;
  state.phase = 'betting';
  save();
}

function resetBankroll() {
  state.bankroll = START_BANKROLL;
  state.bet = 0;
  state.record = { win: 0, lose: 0, push: 0 };
  save();
  setMessage('Fresh stack of chips. Place your bet.');
  render();
}

// ---------- wiring ----------

el.chips.forEach((chip) => chip.addEventListener('click', () => addChip(Number(chip.dataset.chip))));
el.clear.addEventListener('click', clearBet);
el.deal.addEventListener('click', deal);
el.hit.addEventListener('click', hit);
el.stand.addEventListener('click', stand);
el.double.addEventListener('click', doubleDown);
el.split.addEventListener('click', split);
el.reset.addEventListener('click', resetBankroll);

const keys = { h: el.hit, s: el.stand, d: el.double, p: el.split, enter: el.deal };
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const btn = keys[e.key.toLowerCase()];
  if (!btn || btn.disabled || btn.closest('[hidden]')) return;
  e.preventDefault();
  btn.click();
});

let started = false;

/**
 * Start the table for a signed-in player.
 * player: { id, firstName } — the bankroll is saved separately for each player id.
 */
export async function startGame(player) {
  if (started) return;
  started = true;
  storageKey = `${STORAGE_PREFIX}:${player.id}`;
  load();
  // Saved lastBet is placed back on the table.
  state.bankroll -= state.bet;
  render();
  try {
    await ensureShoe();
    state.phase = 'betting';
    const hello = player.firstName ? `Welcome, ${player.firstName}! ` : 'Welcome! ';
    setMessage(`${hello}${state.bet ? 'Deal when ready, or change your bet.' : 'Place your bet to begin.'}`);
  } catch (err) {
    state.phase = 'error';
    setMessage(`${err.message} Refresh to try again.`, true);
  }
  render();
}
