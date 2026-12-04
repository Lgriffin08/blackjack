// Entry point: show the Google sign-in screen until a player is signed in, then the table.
import { startGame } from './app.js';
import {
  signInWithGoogle, signOut, profileOf, watchUser, takeRedirectError,
} from './auth.js';

const $ = (id) => document.getElementById(id);
const ui = {
  login: $('login'), game: $('game'), stats: $('stats'), user: $('user'),
  googleBtn: $('google-sign-in'), googleLabel: $('google-label'), loginError: $('login-error'),
  avatar: $('user-avatar'), initial: $('user-initial'), name: $('user-name'), signOut: $('sign-out'),
};

function showLoginError(text) {
  ui.loginError.textContent = text;
  ui.loginError.hidden = !text;
}

function showLogin() {
  ui.login.hidden = false;
  ui.game.hidden = true;
  ui.stats.hidden = true;
  ui.user.hidden = true;
  ui.googleBtn.disabled = false;
  ui.googleLabel.textContent = 'Continue with Google';
}

function showInitial(profile) {
  ui.avatar.hidden = true;
  ui.initial.hidden = false;
  ui.initial.textContent = profile.firstName.charAt(0).toUpperCase();
}

function showPlayer(profile) {
  ui.login.hidden = true;
  ui.game.hidden = false;
  ui.stats.hidden = false;
  ui.user.hidden = false;
  ui.name.textContent = profile.firstName;
  ui.user.title = `${profile.name}${profile.email ? ` · ${profile.email}` : ''}`;

  if (profile.avatarUrl) {
    ui.avatar.onerror = () => showInitial(profile);
    ui.avatar.src = profile.avatarUrl;
    ui.avatar.alt = profile.name;
    ui.avatar.hidden = false;
    ui.initial.hidden = true;
  } else {
    showInitial(profile);
  }
  startGame({ id: profile.id, firstName: profile.firstName });
}

ui.googleBtn.addEventListener('click', async () => {
  ui.googleBtn.disabled = true;
  ui.googleLabel.textContent = 'Redirecting to Google…';
  showLoginError('');
  try {
    await signInWithGoogle();
  } catch (err) {
    console.error(err);
    showLoginError(`Couldn't start Google sign-in: ${err.message}`);
    ui.googleBtn.disabled = false;
    ui.googleLabel.textContent = 'Continue with Google';
  }
});

ui.signOut.addEventListener('click', async () => {
  ui.signOut.disabled = true;
  try {
    await signOut();
  } catch (err) {
    console.error(err);
  }
  // Start clean so the next player gets their own table.
  window.location.reload();
});

const redirectError = takeRedirectError();
watchUser((user) => {
  if (user) {
    showPlayer(profileOf(user));
  } else {
    showLogin();
    if (redirectError) showLoginError(`Sign-in didn't finish: ${redirectError}`);
  }
});
