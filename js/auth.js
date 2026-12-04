// Google sign-in through Supabase Auth.
// The Supabase client is loaded as a classic script (vendor/supabase-js-*.min.js),
// which defines the global `supabase`.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: 'pkce', // Google redirects back with ?code=..., exchanged automatically
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
});

/** Where Google (via Supabase) sends the player back to: this page, without query or hash. */
const returnUrl = () => `${window.location.origin}${window.location.pathname}`;

export async function signInWithGoogle() {
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: returnUrl(),
      queryParams: { prompt: 'select_account' }, // let people pick which Google account
    },
  });
  if (error) throw error;
  // On success the browser navigates away to Google.
}

export async function signOut() {
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

/** Name, first name and picture from the Google profile Supabase stores on the user. */
export function profileOf(user) {
  const meta = user.user_metadata ?? {};
  const name = meta.full_name || meta.name || user.email?.split('@')[0] || 'Player';
  return {
    id: user.id,
    name,
    firstName: meta.given_name || name.split(' ')[0],
    email: user.email ?? '',
    avatarUrl: meta.avatar_url || meta.picture || '',
  };
}

/**
 * Call `callback(user | null)` with the current user now and whenever it changes.
 */
export function watchUser(callback) {
  client.auth.onAuthStateChange((_event, session) => {
    // Defer so the callback can safely call other Supabase methods.
    setTimeout(() => callback(session?.user ?? null), 0);
  });
}

/** An OAuth error passed back in the URL (e.g. the person cancelled), then clean the URL. */
export function takeRedirectError() {
  const params = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const description = params.get('error_description') || hash.get('error_description');
  const code = params.get('error') || hash.get('error');
  if (!code && !description) return null;
  window.history.replaceState(null, '', returnUrl());
  return (description || code).replace(/\+/g, ' ');
}
