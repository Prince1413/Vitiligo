/* nav-common.js — Shared nav dropdown + logout for all inner pages */

document.addEventListener('DOMContentLoaded', function () {
  const Auth = window.Auth;

  // ── Apply user name to nav ────────────────────────────
  const user = Auth ? Auth.getUser() : null;
  const navAvatar = document.getElementById('navUserAvatar');
  const navName   = document.getElementById('navUserName');
  if (user) {
    if (navAvatar) navAvatar.textContent = user.initials;
    if (navName)   navName.textContent   = user.display;
  }

  // ── Profile dropdown toggle ───────────────────────────
  const userBtn    = document.getElementById('userMenuBtn');
  const dropdown   = document.getElementById('userDropdown');

  if (userBtn && dropdown) {
    userBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      const open = dropdown.style.display !== 'none';
      dropdown.style.display = open ? 'none' : 'block';
      userBtn.setAttribute('aria-expanded', !open);
    });

    document.addEventListener('click', function () {
      if (dropdown.style.display !== 'none') {
        dropdown.style.display = 'none';
        userBtn.setAttribute('aria-expanded', 'false');
      }
    });

    dropdown.addEventListener('click', e => e.stopPropagation());
  }

  // ── Logout ────────────────────────────────────────────
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      if (Auth) Auth.logout();
    });
  }
});
