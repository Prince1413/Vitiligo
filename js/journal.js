/* journal.js — Mood selector, word count, NLP sentiment sim, PHQ-9 scoring, accordion */

document.addEventListener('DOMContentLoaded', function () {

  // ── Date Display ─────────────────────────────────────
  const dateEl = document.getElementById('journalDateDisplay');
  if (dateEl) {
    const now = new Date();
    const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateEl.textContent = now.toLocaleDateString('en-GB', opts);
  }

  const timeEl = document.getElementById('journalTime');
  if (timeEl) {
    const updateTime = () => {
      const now = new Date();
      timeEl.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };
    updateTime();
    setInterval(updateTime, 60000);
  }

  // ── Mood Ring Animation ──────────────────────────────
  const moodRingFill = document.getElementById('moodRingFill');
  setTimeout(() => {
    if (moodRingFill) {
      // 78% = 301.6 * (1 - 0.78) = ~66 offset (lower = more filled)
      const val = 78;
      const circumference = 301.6;
      const offset = circumference * (1 - val / 100);
      moodRingFill.style.transition = 'stroke-dashoffset 1.2s ease';
      moodRingFill.style.strokeDashoffset = offset;
    }
  }, 400);

  // ── Mood Button Selection ────────────────────────────
  const moodBtns = document.querySelectorAll('.mood-btn');
  moodBtns.forEach(btn => {
    btn.addEventListener('click', function () {
      moodBtns.forEach(b => {
        b.classList.remove('selected');
        b.setAttribute('aria-pressed', 'false');
      });
      this.classList.add('selected');
      this.setAttribute('aria-pressed', 'true');
      updateMoodRing(this.dataset.mood);
    });
  });

  function updateMoodRing(mood) {
    const mood2val = { great: 90, okay: 70, low: 35, anxious: 50 };
    const val = mood2val[mood] || 70;
    const circumference = 301.6;
    const offset = circumference * (1 - val / 100);
    if (moodRingFill) {
      moodRingFill.style.strokeDashoffset = offset;
    }
    const valEl = document.getElementById('moodRingVal');
    if (valEl) {
      valEl.textContent = val;
      // Animate
      valEl.style.transform = 'scale(1.3)';
      setTimeout(() => { valEl.style.transform = 'scale(1)'; }, 200);
    }
  }

  // ── Word Count ───────────────────────────────────────
  const textarea = document.getElementById('journalBody');
  const wordCountEl = document.getElementById('wordCount');

  function countWords(text) {
    return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  }

  if (textarea && wordCountEl) {
    wordCountEl.textContent = countWords(textarea.value) + ' words';

    textarea.addEventListener('input', function () {
      const count = countWords(this.value);
      wordCountEl.textContent = count + ' words';
      updateSentiment(this.value);
    });
  }

  // ── NLP Sentiment Simulation ─────────────────────────
  const POSITIVE_WORDS = ['good','great','positive','hopeful','happy','excited','progress','better','improved','healing','proud','smile','joy','grateful','optimistic','love','amazing'];
  const NEGATIVE_WORDS  = ['hard','difficult','low','sad','anxiety','anxious','depressed','struggle','hurt','pain','cry','hopeless','alone','scared','exhausted','tired','angry'];

  let sentimentTimeout = null;

  function updateSentiment(text) {
    clearTimeout(sentimentTimeout);
    sentimentTimeout = setTimeout(() => {
      const words = text.toLowerCase().split(/\W+/);
      let pos = 0, neg = 0;
      words.forEach(w => {
        if (POSITIVE_WORDS.includes(w)) pos++;
        if (NEGATIVE_WORDS.includes(w)) neg++;
      });

      const dot  = document.getElementById('sentimentDot');
      const text2 = document.getElementById('sentimentText');
      if (!dot || !text2) return;

      dot.className = 'sentiment-dot';

      if (pos > neg * 1.5) {
        dot.classList.add('sentiment-positive-dot');
        text2.textContent = 'Positive sentiment detected';
      } else if (neg > pos * 1.5) {
        dot.classList.add('sentiment-negative-dot');
        text2.textContent = 'Some difficulty detected — you\'re heard 💙';
      } else {
        dot.classList.add('sentiment-neutral-dot');
        text2.textContent = 'Mixed sentiment';
      }
    }, 800);
  }

  // Run on page load
  if (textarea) updateSentiment(textarea.value);

  // ── Writing Prompts ──────────────────────────────────
  const prompts = [
    "What's been on your mind today?",
    "How did your skin feel today, physically and emotionally?",
    "What's one small thing you're proud of this week?",
    "How did you treat yourself kindly today?",
    "What's one thing that surprised you today?",
    "Who made you feel supported recently?",
    "What would you tell yourself this time last year?",
  ];

  let promptIdx = 0;
  const promptEl = document.getElementById('promptText');
  const promptRefreshBtn = document.getElementById('promptRefreshBtn');

  if (promptRefreshBtn && promptEl) {
    promptRefreshBtn.addEventListener('click', async () => {
      promptEl.style.opacity = '0';
      try {
        if (window.VitaCareAPI) {
          const text = document.getElementById('journalBody')?.value || '';
          // Send to n8n for AI prompt generation
          const res = await VitaCareAPI.analyseJournal(
            '[PROMPT_REQUEST] Generate ONE thoughtful journaling question for someone with vitiligo. Max 15 words.' +
            (text.length > 50 ? ' Context: ' + text.slice(0,150) : ''),
            ''
          );
          const aiPrompt = (res.data && res.data.prompt) || (res.data && res.data.text) || null;
          if (aiPrompt) {
            promptEl.textContent = aiPrompt.trim().replace(/^"|"$/g,'');
            promptEl.style.opacity = '1';
            return;
          }
        }
      } catch(e) { console.warn('Prompt refresh error', e); }
      promptIdx = (promptIdx + 1) % prompts.length;
      promptEl.textContent = prompts[promptIdx];
      promptEl.style.opacity = '1';
    });
    promptEl.style.transition = 'opacity 0.2s';
  }

  // ── Save Entry + n8n AI Analysis ─────────────────────
  const saveEntryBtn   = document.getElementById('saveEntryBtn');
  const submitEntryBtn = document.getElementById('submitEntryBtn');

  async function runAIAnalysis() {
    const text = document.getElementById('journalBody')?.value || '';
    const moodEl = document.querySelector('.mood-btn[aria-pressed="true"]');
    const mood = moodEl ? moodEl.dataset.mood : '';
    if (text.trim().length < 20) return;

    const panel   = document.getElementById('aiResponsePanel');
    const loading = document.getElementById('aiResponseLoading');
    const content = document.getElementById('aiResponseContent');
    if (!panel) return;

    // Loading state
    panel.style.display = 'block';
    if (loading) loading.style.display = 'flex';
    if (content) content.style.display = 'none';
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    const res = await VitaCareAPI.analyseJournal(text, mood);

    if (!res.ok) {
      // Error state
      if (loading) loading.style.display = 'none';
      if (content) {
        content.style.display = 'block';
        content.innerHTML = `<p style="color:var(--color-warning);font-size:0.9rem;padding:8px 0;">AI analysis is temporarily unavailable. Your entry has been saved locally.</p>`;
      }
      return;
    }

    // Success state
    const result = res.data || {};
    const dot   = document.getElementById('sentimentDot');
    const strip = document.getElementById('sentimentText');
    const colorMap = { positive: 'sentiment-positive-dot', negative: 'sentiment-negative-dot', mixed: 'sentiment-neutral-dot', neutral: 'sentiment-neutral-dot' };
    if (dot)   dot.className   = 'sentiment-dot ' + (colorMap[result.sentiment] || 'sentiment-neutral-dot');
    if (strip) strip.textContent = (result.sentiment === 'positive' ? 'Positive' : result.sentiment === 'negative' ? 'Low mood detected 💙' : 'Mixed') + ' · AI Insight';

    const eid = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    eid('aiEmpathyText',    result.empathyResponse || 'Your entry has been received. Keep writing!');
    eid('aiWellbeingScore', result.wellbeingScore  != null ? result.wellbeingScore + ' / 100' : '—');
    eid('aiSentimentBadge', result.sentiment ? result.sentiment[0].toUpperCase() + result.sentiment.slice(1) : 'Submitted');
    eid('aiEmotions',       (result.emotions || []).join(', ') || '—');
    eid('aiFollowUpPrompt', result.writingPrompt || '');

    if (moodRingFill && result.wellbeingScore) {
      moodRingFill.style.strokeDashoffset = 301.6 * (1 - result.wellbeingScore / 100);
      const valEl = document.getElementById('moodRingVal');
      if (valEl) valEl.textContent = result.wellbeingScore;
    }

    if (loading) loading.style.display = 'none';
    if (content) content.style.display = 'block';
  }

  [saveEntryBtn, submitEntryBtn].forEach(btn => {
    if (btn) {
      btn.addEventListener('click', () => {
        const original = btn.innerHTML;
        btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Saved!';
        setTimeout(() => { btn.innerHTML = original; }, 2000);
        if (window.VitaCareAPI) runAIAnalysis();
      });
    }
  });


  // ── PHQ-9 Scoring ────────────────────────────────────
  function calcPhq9Score() {
    let score = 0;
    for (let i = 1; i <= 9; i++) {
      const checked = document.querySelector(`input[name="phq${i}"]:checked`);
      if (checked) score += parseInt(checked.value);
    }
    return score;
  }

  function getScoreCategory(score) {
    if (score <= 4) return { label: 'Minimal', badge: 'badge-success' };
    if (score <= 9) return { label: 'Mild', badge: 'badge-warning' };
    if (score <= 14) return { label: 'Moderate', badge: 'badge-warning' };
    if (score <= 19) return { label: 'Mod. Severe', badge: 'badge-danger' };
    return { label: 'Severe', badge: 'badge-danger' };
  }

  function updatePhqScore() {
    const score = calcPhq9Score();
    const cat   = getScoreCategory(score);

    const valEl   = document.getElementById('phqScoreVal');
    const badgeEl = document.getElementById('phqScoreBadge');
    if (valEl)   valEl.textContent = `${score} / 27`;
    if (badgeEl) { badgeEl.textContent = cat.label; badgeEl.className = `badge ${cat.badge}`; }

    // Check Q9 (suicidal ideation)
    const q9 = document.querySelector('input[name="phq9"]:checked');
    const supportNote = document.getElementById('phq9SupportNote');
    if (supportNote) {
      supportNote.style.display = q9 && parseInt(q9.value) > 0 ? 'flex' : 'none';
    }
  }

  // Listen for PHQ radio changes
  document.querySelectorAll('.phq-options input[type="radio"]').forEach(radio => {
    radio.addEventListener('change', function () {
      // Visual: update siblings
      const group = this.closest('.phq-options');
      group.querySelectorAll('.phq-radio').forEach(r => r.classList.remove('phq-radio-checked'));
      this.nextElementSibling.classList.add('phq-radio-checked');
      updatePhqScore();
    });
  });

  // Initialize score
  updatePhqScore();

  // ── PHQ-9 Submit ─────────────────────────────────────
  const submitPhq9Btn = document.getElementById('submitPhq9Btn');
  if (submitPhq9Btn) {
    submitPhq9Btn.addEventListener('click', () => {
      const score = calcPhq9Score();
      const cat = getScoreCategory(score);
      submitPhq9Btn.textContent = `✓ Submitted (${cat.label})`;
      submitPhq9Btn.style.background = 'var(--color-success)';
      setTimeout(() => {
        submitPhq9Btn.textContent = 'Submit PHQ-9';
        submitPhq9Btn.style.background = '';
      }, 3000);
    });
  }

  // ── Accordion Toggle ─────────────────────────────────
  const phq9Toggle = document.getElementById('phq9Toggle');
  const phq9Body   = document.getElementById('phq9Body');
  if (phq9Toggle && phq9Body) {
    phq9Toggle.addEventListener('click', () => {
      const expanded = phq9Toggle.getAttribute('aria-expanded') === 'true';
      phq9Toggle.setAttribute('aria-expanded', !expanded);
      phq9Body.style.display = expanded ? 'none' : 'flex';
    });
    phq9Toggle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); phq9Toggle.click(); }
    });
  }

  // ── Past Entry Navigation ─────────────────────────────
  document.querySelectorAll('.past-entry').forEach(entry => {
    entry.addEventListener('click', function () {
      document.querySelectorAll('.past-entry').forEach(e => e.classList.remove('past-entry-active'));
      this.classList.add('past-entry-active');
    });
  });

});
