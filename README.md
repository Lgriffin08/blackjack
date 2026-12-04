# Blackjack

A browser Blackjack game. Every card is dealt from a real six-deck shoe hosted by the free [Deck of Cards API](https://deckofcardsapi.com/), and the card images come from the API too.

It's a static site (HTML, CSS and vanilla JavaScript modules) with no build step and no dependencies.

## Features

- Six-deck shoe, reshuffled automatically when 75% has been dealt
- Bets with $5, $25, $100 and $500 chips; your last bet carries into the next round
- Hit, stand, double down and split (up to 4 hands; split aces get one card each)
- Blackjack pays 3:2, the dealer stands on all 17s, and the dealer peeks for blackjack
- Bankroll and win-loss-push record saved in your browser (`localStorage`)
- Keyboard shortcuts: `H` hit, `S` stand, `D` double, `P` split, `Enter` deal
- Works on phones and desktops

## How the API is used

| Moment | Endpoint |
| --- | --- |
| Page load | `GET /api/deck/new/shuffle/?deck_count=6`, which creates the shoe |
| Deal, hit, double, split, dealer draws | `GET /api/deck/<deck_id>/draw/?count=N` |
| Shoe below 25% | `GET /api/deck/<deck_id>/shuffle/`, which returns all cards and reshuffles |
| Face-down dealer card | `https://deckofcardsapi.com/static/img/back.png` |

## Run locally

ES modules don't load from `file://`, so serve the folder:

```bash
npx serve .
```

Or run `python3 -m http.server 8000` and open http://localhost:8000.

## Tests

The game rules (`js/blackjack.js`) have unit tests. They need Node 18 or newer:

```bash
npm test
```

## Deploy to Netlify

1. In Netlify, choose **Add new site → Import an existing project** and pick this repository.
2. Branch: `main`. Leave the build command empty and set the publish directory to `.` (`netlify.toml` already sets both).
3. Deploy.

Or drag and drop the project folder onto https://app.netlify.com/drop.

## Project layout

```
index.html        page markup
css/style.css     table, cards, chips
js/api.js         Deck of Cards API calls
js/blackjack.js   pure rules: totals, soft hands, dealer logic, payouts
js/app.js         game state, UI rendering, controls
tests/            rule tests (node --test)
netlify.toml      Netlify config
```
