/* dashboard.js — Chart.js initialization + dashboard interactivity */

document.addEventListener('DOMContentLoaded', function () {

  // ── New User Detection ────────────────────────
  const user = window.Auth ? Auth.getUser() : null;
  const isNewUser = user && localStorage.getItem('vitacare_newuser_' + user.username) === 'true';

  if (isNewUser) {
    // Zero stat values
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('vasiStatVal',      '—');
    setEl('wellbeingStatVal', '—');
    setEl('streakStatVal',    '0');
    setEl('dlqiStatVal',      '—');

    // Hide all change badges / arrows
    ['vasiChange','wellbeingChange','dlqiChange'].forEach(id => {
      const el = document.getElementById(id); if (el) el.style.display = 'none';
    });
    const streakBadge = document.getElementById('streakBadge');
    if (streakBadge) streakBadge.style.display = 'none';

    // Reset streak dots to all inactive
    const dots = document.querySelectorAll('#streakDots .streak-dot');
    dots.forEach(d => d.classList.remove('active'));

    // Welcome nudge text
    const nudgeGreeting = document.getElementById('nudgeGreeting');
    if (nudgeGreeting && user) nudgeGreeting.textContent = `Welcome to VitaCare, ${user.display}! 🌟`;
    const nudgeBody = document.querySelector('.nudge-text');
    if (nudgeBody) nudgeBody.textContent = "You're all set! Start with your first scan or write a journal entry to begin tracking your journey.";
  }

  // ── Date display ─────────────────────────────
  const dateEl = document.getElementById('currentDate');
  if (dateEl) {
    const now = new Date();
    dateEl.innerHTML = `<span class="text-muted">Last updated:</span> Today, ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  }

  // ── Animate progress bars on load ────────────
  if (!isNewUser) {
    setTimeout(() => {
      const vasiProgress = document.getElementById('vasiProgress');
      const wellbeingProgress = document.getElementById('wellbeingProgress');
      const dlqiProgress = document.getElementById('dlqiProgress');
      if (vasiProgress) vasiProgress.style.width = '24%';
      if (wellbeingProgress) wellbeingProgress.style.width = '78%';
      if (dlqiProgress) dlqiProgress.style.width = '27%';
    }, 300);
  }
  // ── Gemini AI Personalized Nudge ─────────────
  if (!isNewUser && window.VitaCareAPI && user) {
    setTimeout(async () => {
      try {
        const res = await VitaCareAPI.getDashboardNudge(
          user.display, 2.4, 78, 21
        );
        const nudge = res.ok && res.data && (res.data.nudge || res.data.text) ? (res.data.nudge || res.data.text) : null;
        if (nudge) {
          const el = document.getElementById('nudgeGreeting');
          if (el) {
            el.style.transition = 'opacity 0.4s';
            el.style.opacity = '0';
            setTimeout(() => {
              el.textContent = nudge;
              el.style.opacity = '1';
            }, 400);
          }
        }
      } catch(e) { /* Silently fail */ }
    }, 1200);
  }


  const chartDatasets = {
    '1m': {
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      vasi: [3.1, 2.9, 2.6, 2.4],
      wellbeing: [62, 68, 73, 78],
      dlqi: [13, 12, 10, 8],
    },
    '3m': {
      labels: ['Jan W1','Jan W3','Feb W1','Feb W3','Mar W1','Mar W3','Apr W1','Apr W3'],
      vasi: [4.2, 3.9, 3.6, 3.3, 3.1, 2.8, 2.5, 2.4],
      wellbeing: [55, 58, 60, 63, 66, 70, 75, 78],
      dlqi: [17, 16, 15, 14, 13, 11, 9, 8],
    },
    '6m': {
      labels: ['Oct','Nov','Dec','Jan','Feb','Mar','Apr'],
      vasi: [5.8, 5.2, 4.7, 4.2, 3.6, 3.0, 2.4],
      wellbeing: [45, 50, 55, 58, 63, 70, 78],
      dlqi: [22, 20, 18, 16, 14, 11, 8],
    },
    '1y': {
      labels: ['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr'],
      vasi: [7.2, 6.8, 6.3, 5.9, 5.5, 5.1, 4.6, 4.2, 3.8, 3.4, 3.0, 2.7, 2.4],
      wellbeing: [38, 40, 44, 47, 50, 54, 57, 60, 64, 68, 72, 75, 78],
      dlqi: [27, 25, 24, 22, 21, 20, 18, 17, 15, 13, 11, 9, 8],
    },
  };

  let currentRange = '1m';
  let fusionChart;

  function getChartColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      gridColor: isDark ? 'rgba(139,132,255,0.08)' : 'rgba(108,99,255,0.08)',
      textColor: isDark ? '#B8B0D8' : '#4B4766',
      primary: '#6C63FF',
      accent: '#4ECDC4',
      warm: '#F5A623',
    };
  }

  function buildChart(range) {
    const data = chartDatasets[range];
    const colors = getChartColors();
    const ctx = document.getElementById('fusionChart');
    if (!ctx) return;
    if (fusionChart) fusionChart.destroy();

    fusionChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.labels,
        datasets: [
          {
            label: 'VASI Score',
            data: data.vasi,
            yAxisID: 'yLeft',
            borderColor: colors.primary,
            backgroundColor: 'rgba(108,99,255,0.10)',
            borderWidth: 2.5,
            pointRadius: 5,
            pointHoverRadius: 7,
            pointBackgroundColor: colors.primary,
            pointBorderColor: 'white',
            pointBorderWidth: 2,
            fill: true,
            tension: 0.4,
          },
          {
            label: 'Wellbeing Score',
            data: data.wellbeing,
            yAxisID: 'yRight',
            borderColor: colors.accent,
            backgroundColor: 'rgba(78,205,196,0.08)',
            borderWidth: 2.5,
            pointRadius: 5,
            pointHoverRadius: 7,
            pointBackgroundColor: colors.accent,
            pointBorderColor: 'white',
            pointBorderWidth: 2,
            fill: true,
            tension: 0.4,
          },
          {
            label: 'DLQI Score',
            data: data.dlqi,
            yAxisID: 'yLeft',
            borderColor: colors.warm,
            backgroundColor: 'rgba(245,166,35,0.06)',
            borderWidth: 2,
            borderDash: [5, 4],
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: colors.warm,
            pointBorderColor: 'white',
            pointBorderWidth: 1.5,
            fill: false,
            tension: 0.4,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(26,24,38,0.92)',
            titleColor: '#F0EEFF',
            bodyColor: '#B8B0D8',
            borderColor: 'rgba(139,132,255,0.25)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            titleFont: { family: 'Inter', size: 12, weight: '700' },
            bodyFont:  { family: 'Inter', size: 12 },
            callbacks: {
              label: (ctx) => {
                const label = ctx.dataset.label;
                const val = ctx.parsed.y;
                if (label === 'VASI Score') return `  ${label}: ${val} (lower = better)`;
                if (label === 'Wellbeing Score') return `  ${label}: ${val}/100`;
                return `  ${label}: ${val}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: colors.gridColor, drawBorder: false },
            ticks: { color: colors.textColor, font: { family: 'Inter', size: 11 } },
          },
          yLeft: {
            type: 'linear',
            position: 'left',
            grid: { color: colors.gridColor, drawBorder: false },
            ticks: {
              color: colors.textColor,
              font: { family: 'Inter', size: 11 },
              callback: v => v.toFixed(1),
            },
            title: {
              display: true,
              text: 'VASI / DLQI',
              color: colors.textColor,
              font: { family: 'Inter', size: 11 },
            }
          },
          yRight: {
            type: 'linear',
            position: 'right',
            grid: { drawOnChartArea: false },
            ticks: {
              color: colors.textColor,
              font: { family: 'Inter', size: 11 },
              callback: v => v + '%',
            },
            title: {
              display: true,
              text: 'Wellbeing (%)',
              color: colors.textColor,
              font: { family: 'Inter', size: 11 },
            },
            min: 0,
            max: 100,
          }
        }
      }
    });
  }

  // Initialize chart
  buildChart(currentRange);

  // Rebuild on theme change
  const observer = new MutationObserver(() => {
    buildChart(currentRange);
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ── Chart Tab Switching ──────────────────────
  document.querySelectorAll('.chart-tab').forEach(btn => {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.chart-tab').forEach(b => {
        b.classList.remove('chart-tab-active');
        b.setAttribute('aria-pressed', 'false');
      });
      this.classList.add('chart-tab-active');
      this.setAttribute('aria-pressed', 'true');
      currentRange = this.dataset.range;
      buildChart(currentRange);
    });
  });

  // ── Adaptive Nudge Logic ─────────────────────
  const wellbeing = 78;
  const nudge = document.getElementById('adaptiveNudge');
  // Get user name from auth (falls back to 'you')
  const authUser = (typeof Auth !== 'undefined' && Auth.getUser()) ? Auth.getUser().display : 'you';
  const hour = new Date().getHours();
  const period = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  // Update the greeting with real name
  const nudgeGreeting = document.getElementById('nudgeGreeting');
  if (nudgeGreeting) nudgeGreeting.textContent = `Good ${period}, ${authUser} ✨`;

  if (nudge) {
    const nudgeTitle = nudge.querySelector('.nudge-title');
    if (wellbeing < 40) {
      nudge.className = 'nudge-banner alert dash-nudge animate-fadeIn';
      if (nudgeTitle) nudgeTitle.textContent = `We hear you, ${authUser} 💙`;
      nudge.querySelector('.nudge-text').textContent =
        "Today sounds tough. Your feelings are valid, and you don't have to face this alone. Consider reaching out to your care team or taking a moment just for yourself.";
    } else if (wellbeing < 65) {
      nudge.className = 'nudge-banner warm dash-nudge animate-fadeIn';
      if (nudgeTitle) nudgeTitle.textContent = `Taking it one day at a time ☀️`;
      nudge.querySelector('.nudge-text').textContent =
        "Your journey has ups and downs — that's completely normal. Your consistency over the last two weeks is something to be proud of. Keep showing up.";
    }
    // Else: stays positive (default), title already set by nudgeGreeting
  }

  // ── Lesion patch tooltip ─────────────────────
  document.querySelectorAll('.lesion-patch').forEach(patch => {
    patch.addEventListener('mouseenter', (e) => {
      const region = patch.getAttribute('data-region');
      patch.setAttribute('title', `${region.replace('-', ' ')} — Click to view VASI history`);
    });
  });

  // ── Export placeholder ───────────────────────
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      alert('Generating PDF report for Dr. Chioma A. — This would trigger a real export in the full app.');
    });
  }

});
