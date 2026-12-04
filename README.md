# Blackjack

A browser Blackjack game. Every card is dealt from a real six-deck shoe hosted by the free [Deck of Cards API](https://deckofcardsapi.com/), and the card images come from the API too.

Players sign in with Google through [Supabase Auth](https://supabase.com/docs/guides/auth/social-login/auth-google). Once signed in, they get a greeting with their name and Google profile picture.

It's a static site (HTML, CSS and vanilla JavaScript modules) with no build step. The Supabase client library is included in `vendor/`.

## Features

- Google sign-in (Supabase), a greeting with your name and profile picture, and sign out
- Six-deck shoe, reshuffled automatically when 75% has been dealt
- Bets with $5, $25, $100 and $500 chips; your last bet carries into the next round
- Hit, stand, double down and split (up to 4 hands; split aces get one card each)
- Blackjack pays 3:2, the dealer stands on all 17s, and the dealer peeks for blackjack
- Bankroll and win-loss-push record saved in your browser (`localStorage`), separately for each signed-in player
- Keyboard shortcuts: `H` hit, `S` stand, `D` double, `P` split, `Enter` deal
- Works on phones and desktops

## How the API is used

| Moment | Endpoint |
| --- | --- |
| Page load | `GET /api/deck/new/shuffle/?deck_count=6`, which creates the shoe |
| Deal, hit, double, split, dealer draws | `GET /api/deck/<deck_id>/draw/?count=N` |
| Shoe below 25% | `GET /api/deck/<deck_id>/shuffle/`, which returns all cards and reshuffles |
| Face-down dealer card | `https://deckofcardsapi.com/static/img/back.png` |

## Google sign-in setup

The app talks to the Supabase project in `js/config.js`. The publishable key there is meant to be public. These settings live in Supabase and Google, not in this code:

1. **Supabase → Authentication → Sign In / Providers → Google**: enabled, with the Google OAuth client ID and secret.
2. **Google Cloud Console → Credentials → your OAuth client → Authorized redirect URIs** includes
   `https://dlisbchzjxxkiawbholx.supabase.co/auth/v1/callback`.
3. **Supabase → Authentication → URL Configuration**:
   - **Site URL**: your Netlify URL, e.g. `https://your-site.netlify.app`
   - **Redirect URLs**: add `https://your-site.netlify.app/**` and, for local testing, `http://localhost:3000/**` (or whichever port you use).

   After Google sign-in, players return to the page they started on. If that address isn't in the list, Supabase sends them to the Site URL instead.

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
index.html        page markup (sign-in screen + table)
css/style.css     table, cards, chips
js/main.js        entry point: shows sign-in or the table
js/auth.js        Google sign-in via Supabase, profile name and picture
js/config.js      Supabase project URL and publishable key
js/api.js         Deck of Cards API calls
js/blackjack.js   pure rules: totals, soft hands, dealer logic, payouts
js/app.js         game state, UI rendering, controls
vendor/           Supabase JS client v2.120.0 (MIT)
tests/            rule tests (node --test)
netlify.toml      Netlify config
```
