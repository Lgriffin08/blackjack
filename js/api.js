// Thin wrapper around https://deckofcardsapi.com/
const BASE = 'https://deckofcardsapi.com/api/deck';

export const CARD_BACK = 'https://deckofcardsapi.com/static/img/back.png';

async function request(path) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`);
  } catch {
    throw new Error('Could not reach the Deck of Cards API. Check your connection.');
  }
  if (!res.ok) throw new Error(`Deck of Cards API error (${res.status}).`);
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Deck of Cards API returned an error.');
  return data;
}

/** A freshly shuffled shoe of `deckCount` decks. */
export const newShoe = (deckCount) => request(`/new/shuffle/?deck_count=${deckCount}`);

/** Draw `count` cards from the top of the shoe. */
export const draw = (deckId, count = 1) => request(`/${deckId}/draw/?count=${count}`);

/** Put every drawn card back and shuffle the whole shoe. */
export const reshuffle = (deckId) => request(`/${deckId}/shuffle/`);
