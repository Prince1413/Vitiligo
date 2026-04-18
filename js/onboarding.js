/* onboarding.js — First-time user walkthrough tour */

(function () {
  'use strict';

  const TOUR_KEY_PREFIX = 'vitacare_tour_done_';

  const TOUR_STEPS = [
    {
      target: '.sidebar-nav',
      title: '👋 Welcome to VitaCare AI!',
      body: "This is your <strong>sidebar</strong> — your main navigation hub. Each section helps you track a different part of your journey.",
      position: 'right',
    },
    {
      target: '#main-content',
      title: '📊 Your Health Dashboard',
      body: "This is your <strong>Overview</strong>. Here you'll see your VASI score, mental wellbeing, day streak, and data timeline — all in one place.",
      position: 'center',
    },
    {
      target: '[href="scanner.html"], a[href*="scanner"]',
      title: '📸 AI Skin Scanner',
      body: "Use the <strong>AI Scanner</strong> to capture a photo of your skin. Our on-device AI will measure your VASI score automatically. No images leave your phone.",
      position: 'right',
    },
    {
      target: '[href="journal.html"], a[href*="journal"]',
      title: '📝 Wellness Journal',
      body: "Write daily in your <strong>Journal</strong>. Our NLP engine analyses your entries for mood and mental wellbeing, generating your PHQ-9 score over time.",
      position: 'right',
    },
    {
      target: '[href="clinician.html"], a[href*="clinician"]',
      title: '🩺 Clinician Portal',
      body: "Share your progress securely with your dermatologist or care team through the <strong>Clinician</strong> section. Generate and send detailed reports.",
      position: 'right',
    },
    {
      target: '#nav-user-area, .dash-user-btn',
      title: '⚙️ Your Profile & Settings',
      body: "Click your <strong>avatar</strong> in the top-right to access your Profile, Settings, and to Sign Out. Keep your skin type and diagnosis details up to date!",
      position: 'left',
    },
    {
      target: null,
      title: "🎉 You're all set!",
      body: "That's the full tour! Your data starts at zero — it's time to take your <strong>first scan</strong> and write your first journal entry. Your journey begins now.",
      position: 'center',
    },
  ];


  function shouldShowTour() {
    // 'vitacare_show_tutorial' is set by callback.html after checking DB.hasSeenTutorial()
    // This keeps the check synchronous while DB is the ultimate source of truth
    return localStorage.getItem('vitacare_show_tutorial') === 'true';
  }

  function markTourDone() {
    // 1. Remove localStorage flag immediately so tour never re-fires
    localStorage.removeItem('vitacare_show_tutorial');

    // 2. Persist to Supabase in the background (non-blocking)
    if (window.DB) {
      DB.markTutorialSeen().catch(err =>
        console.warn('[Onboarding] Could not persist tutorial flag to DB:', err)
      );
    }
  }

  /* ── Build overlay DOM ─────────────────────────────── */
  function createTourDOM() {
    // Backdrop
    const backdrop = document.createElement('div');
    backdrop.id = 'tourBackdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.style.cssText = `
      position: fixed; inset: 0; z-index: 9998;
      background: rgba(8,7,18,0.72);
      backdrop-filter: blur(2px);
      transition: opacity 0.3s ease;
      opacity: 0;
    `;

    // Tooltip card
    const tooltip = document.createElement('div');
    tooltip.id = 'tourTooltip';
    tooltip.setAttribute('role', 'dialog');
    tooltip.setAttribute('aria-modal', 'true');
    tooltip.setAttribute('aria-labelledby', 'tourTitle');
    tooltip.style.cssText = `
      position: fixed; z-index: 9999;
      background: var(--surface-card);
      border: 1px solid var(--border-color);
      border-radius: 20px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.4), 0 0 0 1px rgba(108,99,255,0.15);
      padding: 28px;
      width: min(380px, 90vw);
      font-family: var(--font-body);
      transition: all 0.35s cubic-bezier(0.4,0,0.2,1);
      opacity: 0;
      transform: translateY(12px) scale(0.97);
    `;
    tooltip.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div id="tourStepPills" style="display:flex;gap:5px;align-items:center;"></div>
        </div>
        <button id="tourSkipBtn" aria-label="Skip tour" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:13px;font-weight:600;padding:4px 8px;border-radius:8px;transition:all 0.2s;display:flex;align-items:center;gap:4px;">
          Skip tour
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <h3 id="tourTitle" style="font-family:var(--font-display);font-size:1.25rem;font-weight:800;color:var(--text-primary);margin-bottom:8px;letter-spacing:-0.02em;line-height:1.3;"></h3>
      <p id="tourBody" style="font-size:var(--font-size-sm);color:var(--text-secondary);line-height:1.65;margin-bottom:20px;"></p>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <button id="tourPrevBtn" style="background:var(--surface-elevated);border:1px solid var(--border-color);color:var(--text-secondary);cursor:pointer;font-size:14px;font-weight:600;padding:10px 18px;border-radius:12px;transition:all 0.2s;display:flex;align-items:center;gap:6px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Back
        </button>
        <button id="tourNextBtn" style="background:linear-gradient(135deg,#6C63FF,#4ECDC4);border:none;color:white;cursor:pointer;font-size:14px;font-weight:700;padding:10px 22px;border-radius:12px;transition:all 0.2s;display:flex;align-items:center;gap:6px;flex:1;justify-content:center;max-width:200px;">
          Next
          <svg id="tourNextArrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          <svg id="tourFinishIcon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:none"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
      </div>
    `;

    // Highlight ring
    const highlight = document.createElement('div');
    highlight.id = 'tourHighlight';
    highlight.setAttribute('aria-hidden', 'true');
    highlight.style.cssText = `
      position: fixed; z-index: 9997;
      border: 2.5px solid var(--color-primary);
      border-radius: 12px;
      box-shadow: 0 0 0 4px rgba(108,99,255,0.2), 0 0 20px rgba(108,99,255,0.3);
      pointer-events: none;
      transition: all 0.35s cubic-bezier(0.4,0,0.2,1);
      opacity: 0;
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(highlight);
    document.body.appendChild(tooltip);
    return { backdrop, tooltip, highlight };
  }

  /* ── Position tooltip relative to target ─────────────── */
  function positionTooltip(tooltip, targetEl, position) {
    const margin = 18;
    const tw = tooltip.offsetWidth  || 380;
    const th = tooltip.offsetHeight || 240;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let top, left;

    if (!targetEl || position === 'center') {
      top  = (vh - th) / 2;
      left = (vw - tw) / 2;
    } else {
      const rect = targetEl.getBoundingClientRect();
      if (position === 'right') {
        left = rect.right + margin;
        top  = rect.top + (rect.height - th) / 2;
      } else if (position === 'left') {
        left = rect.left - tw - margin;
        top  = rect.top + (rect.height - th) / 2;
      } else { // bottom
        top  = rect.bottom + margin;
        left = rect.left + (rect.width - tw) / 2;
      }
    }

    // Clamp
    left = Math.max(margin, Math.min(left, vw - tw - margin));
    top  = Math.max(margin, Math.min(top,  vh - th - margin));

    tooltip.style.left = left + 'px';
    tooltip.style.top  = top  + 'px';
  }

  /* ── Highlight target element ─────────────────────────── */
  function highlightTarget(highlight, targetEl) {
    if (!targetEl) {
      highlight.style.opacity = '0';
      return;
    }
    const rect = targetEl.getBoundingClientRect();
    const pad = 6;
    highlight.style.top    = (rect.top  - pad) + 'px';
    highlight.style.left   = (rect.left - pad) + 'px';
    highlight.style.width  = (rect.width  + pad * 2) + 'px';
    highlight.style.height = (rect.height + pad * 2) + 'px';
    highlight.style.opacity = '1';
  }

  /* ── Main tour controller ─────────────────────────────── */
  function startTour() {
    let currentStep = 0;
    const { backdrop, tooltip, highlight } = createTourDOM();

    // Fade in
    requestAnimationFrame(() => {
      backdrop.style.opacity = '1';
      tooltip.style.opacity = '1';
      tooltip.style.transform = 'translateY(0) scale(1)';
    });

    function getTargetEl(step) {
      if (!step.target) return null;
      return document.querySelector(step.target) || null;
    }

    function buildStepPills(current) {
      const pills = document.getElementById('tourStepPills');
      pills.innerHTML = '';
      TOUR_STEPS.forEach((_, i) => {
        const pip = document.createElement('div');
        pip.style.cssText = `
          width: ${i === current ? '20px' : '7px'};
          height: 7px;
          border-radius: 999px;
          background: ${i === current ? 'var(--color-primary)' : 'var(--border-strong)'};
          transition: all 0.3s ease;
        `;
        pills.appendChild(pip);
      });
    }

    function renderStep(idx) {
      const step = TOUR_STEPS[idx];
      const targetEl = getTargetEl(step);
      const isFirst = idx === 0;
      const isLast  = idx === TOUR_STEPS.length - 1;

      document.getElementById('tourTitle').textContent = step.title;
      document.getElementById('tourBody').innerHTML = step.body;
      buildStepPills(idx);

      const prevBtn  = document.getElementById('tourPrevBtn');
      const nextBtn  = document.getElementById('tourNextBtn');
      const nextText = nextBtn.querySelector('span') || nextBtn.childNodes[0];
      const nextArrow = document.getElementById('tourNextArrow');
      const finishIcon = document.getElementById('tourFinishIcon');

      prevBtn.style.display = isFirst ? 'none' : '';

      if (isLast) {
        nextBtn.querySelector('#tourNextArrow').style.display = 'none';
        nextBtn.querySelector('#tourFinishIcon').style.display = '';
        nextBtn.childNodes[0].textContent = "Let's go! ";
      } else {
        nextBtn.querySelector('#tourNextArrow').style.display = '';
        nextBtn.querySelector('#tourFinishIcon').style.display = 'none';
        nextBtn.childNodes[0].textContent = 'Next ';
      }

      positionTooltip(tooltip, targetEl, step.position);
      highlightTarget(highlight, targetEl);
    }

    renderStep(0);

    document.getElementById('tourNextBtn').addEventListener('click', () => {
      if (currentStep < TOUR_STEPS.length - 1) {
        currentStep++;
        renderStep(currentStep);
      } else {
        endTour();
      }
    });

    document.getElementById('tourPrevBtn').addEventListener('click', () => {
      if (currentStep > 0) {
        currentStep--;
        renderStep(currentStep);
      }
    });

    document.getElementById('tourSkipBtn').addEventListener('click', endTour);

    // Keyboard nav
    document.addEventListener('keydown', onKey);
    function onKey(e) {
      if (e.key === 'Escape')      endTour();
      if (e.key === 'ArrowRight')  { if (currentStep < TOUR_STEPS.length - 1) { currentStep++; renderStep(currentStep); } else endTour(); }
      if (e.key === 'ArrowLeft')   { if (currentStep > 0) { currentStep--; renderStep(currentStep); } }
    }

    function endTour() {
      document.removeEventListener('keydown', onKey);
      backdrop.style.opacity = '0';
      tooltip.style.opacity = '0';
      tooltip.style.transform = 'translateY(12px) scale(0.97)';
      highlight.style.opacity = '0';
      setTimeout(() => {
        backdrop.remove();
        tooltip.remove();
        highlight.remove();
      }, 350);
      markTourDone();
    }

    // Reposition on resize
    window.addEventListener('resize', () => {
      const step = TOUR_STEPS[currentStep];
      positionTooltip(tooltip, getTargetEl(step), step.position);
      highlightTarget(highlight, getTargetEl(step));
    });
  }

  /* ── Auto-launch on DOMContentLoaded ─────────────────── */
  function init() {
    if (!shouldShowTour()) return;
    // Small delay so dashboard finishes rendering
    setTimeout(startTour, 900);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
