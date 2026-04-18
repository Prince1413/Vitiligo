/* auth.js — Supabase-backed authentication for VitaCare AI
 *
 * Strategy:
 *   – A lightweight JSON cache in localStorage ('vitacare_session') gives
 *     synchronous reads so Auth.isLoggedIn() / Auth.getUser() are instant.
 *   – Supabase manages the real OAuth tokens and refresh internally.
 *   – Auth.initAsync() verifies and syncs the cache on every page load.
 *   – Auth.requireAuth() does a fast sync check then async verification.
 */

const SESSION_KEY = 'vitacare_session';

/* ── Helpers ──────────────────────────────────────────── */
function getInitials(name) {
  return (name || '?').trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

/** Convert a Supabase auth.User object into our slim session format */
function buildUserFromSupabase(supabaseUser) {
  if (!supabaseUser) return null;
  const meta = supabaseUser.user_metadata || {};
  return {
    id:       supabaseUser.id,
    username: supabaseUser.email,
    email:    supabaseUser.email,
    display:  meta.full_name || meta.name || supabaseUser.email.split('@')[0],
    initials: getInitials(meta.full_name || meta.name || supabaseUser.email),
    avatar:   meta.avatar_url || meta.picture || null,
    loginTime: Date.now(),
  };
}
window.buildUserFromSupabase = buildUserFromSupabase; // exposed for callback.html

/* ── Auth Object ──────────────────────────────────────── */
const Auth = {

  /* ── Synchronous cache reads (safe to call before await) ── */

  isLoggedIn() {
    try { return !!JSON.parse(localStorage.getItem(SESSION_KEY)); }
    catch { return false; }
  },

  getUser() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; }
    catch { return null; }
  },

  _setCache(user) {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else      localStorage.removeItem(SESSION_KEY);
  },

  /* ── Async Supabase session verification ───────────────── */

  async initAsync() {
    if (!window.SupabaseClient) return false;

    const { data: { session } } = await SupabaseClient.auth.getSession();
    if (!session) {
      this._setCache(null);
      this.applyNavState();
      return false;
    }
    const user = buildUserFromSupabase(session.user);
    this._setCache(user);
    this.applyNavState();
    return true;
  },

  /* ── Handles the OAuth redirect on callback.html ─────── */

  async handleCallback() {
    if (!window.SupabaseClient) return { ok: false, error: 'Supabase not loaded' };

    // SDK auto-processes the URL hash (#access_token=…) when detectSessionInUrl is true
    const { data: { session }, error } = await SupabaseClient.auth.getSession();
    if (error || !session) return { ok: false, error: error?.message || 'No session' };

    // Build and cache our slim user object
    const user = buildUserFromSupabase(session.user);
    this._setCache(user);

    // Persist user profile in DB (trigger also does this, but explicit is safer)
    if (window.DB) {
      await DB.upsertUser(session.user);

      // Check tutorial flag for this user
      const hasSeen = await DB.hasSeenTutorial();
      if (!hasSeen) {
        localStorage.setItem('vitacare_show_tutorial', 'true');
      } else {
        localStorage.removeItem('vitacare_show_tutorial');
      }
    }

    return { ok: true, user };
  },

  /* ── Google OAuth Login ─────────────────────────────────── */

  async loginWithGoogle() {
    if (!window.SupabaseClient) {
      console.error('[Auth] SupabaseClient not initialised');
      return { error: 'Supabase not ready' };
    }

    // Determine redirect URL — works for both localhost and production
    const redirectTo = window.location.origin +
      (window.location.pathname.includes('/vitacare/') ? '/vitacare/' : '/') +
      'callback.html';

    const { error } = await SupabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt:      'select_account', // Always show Google account picker
        },
      },
    });

    if (error) {
      console.error('[Auth] OAuth error:', error.message);
      return { error };
    }
    // Browser will navigate away — no further action needed here
  },

  /* ── Sign Out ───────────────────────────────────────────── */

  async logout() {
    this._setCache(null);
    localStorage.removeItem('vitacare_show_tutorial');
    if (window.SupabaseClient) await SupabaseClient.auth.signOut();
    window.location.href = 'index.html';
  },

  /* ── Route Guard ────────────────────────────────────────── */

  requireAuth() {
    if (!this.isLoggedIn()) {
      const page = window.location.pathname.split('/').pop() || 'dashboard.html';
      window.location.href = 'login.html?redirect=' + encodeURIComponent(page);
      return;
    }
    // Background async verification — kicks out if Supabase session expired
    this.initAsync().then(valid => {
      if (!valid) {
        const page = window.location.pathname.split('/').pop() || 'dashboard.html';
        window.location.href = 'login.html?redirect=' + encodeURIComponent(page);
      }
    });
  },

  /* ── Populate Nav UI ────────────────────────────────────── */

  applyNavState() {
    const user = this.getUser();

    // Landing page nav buttons
    const signInBtn     = document.getElementById('nav-signin-btn');
    const signUpBtn     = document.getElementById('nav-signup-btn');
    const getStartedBtn = document.getElementById('nav-getstarted-btn');
    const navUserArea   = document.getElementById('nav-user-area');

    if (user) {
      if (signInBtn)     signInBtn.style.display     = 'none';
      if (signUpBtn)     signUpBtn.style.display     = 'none';
      if (getStartedBtn) getStartedBtn.style.display = 'none';
      if (navUserArea) {
        navUserArea.style.display = 'flex';
        const ini = navUserArea.querySelector('.nav-user-initials');
        const nm  = navUserArea.querySelector('.nav-user-name');
        if (ini) {
          ini.textContent = user.initials;
          if (user.avatar) {
            ini.style.backgroundImage = `url(${user.avatar})`;
            ini.style.backgroundSize  = 'cover';
            ini.style.color           = 'transparent';
          }
        }
        if (nm) nm.textContent = user.display;
      }
    } else {
      if (signInBtn)     signInBtn.style.display     = '';
      if (signUpBtn)     signUpBtn.style.display     = '';
      if (getStartedBtn) getStartedBtn.style.display = '';
      if (navUserArea)   navUserArea.style.display   = 'none';
    }

    // Dashboard nav bar avatar + name
    const dashName   = document.querySelector('.dash-user-name');
    const dashAvatar = document.querySelector('.dash-user-avatar');
    const navUserNameEl = document.getElementById('navUserName');
    const navUserAvatarEl = document.getElementById('navUserAvatar');

    if (user) {
      if (dashName)        dashName.textContent        = user.display;
      if (navUserNameEl)   navUserNameEl.textContent   = user.display;
      if (dashAvatar || navUserAvatarEl) {
        const el = dashAvatar || navUserAvatarEl;
        if (user.avatar) {
          el.style.backgroundImage = `url(${user.avatar})`;
          el.style.backgroundSize  = 'cover';
          el.style.color           = 'transparent';
          el.textContent           = '';
        } else {
          el.textContent = user.initials;
        }
      }
    }

    // Nudge greeting
    const nudgeGreeting = document.getElementById('nudgeGreeting');
    if (user && nudgeGreeting) {
      const hour   = new Date().getHours();
      const period = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
      nudgeGreeting.textContent = `Good ${period}, ${user.display} ✨`;
    }
  },
};

// Apply nav state as soon as DOM is ready
document.addEventListener('DOMContentLoaded', () => Auth.applyNavState());

window.Auth = Auth;
